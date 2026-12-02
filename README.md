# pixel-charts

Componentes de gráficos para React: barras apiladas en celdas, barras de puntos con período anterior, ranking con barras de puntos y torta con porciones separadas.

Demo: https://matiasminoni.github.io/pixel-charts/

## Instalación

Cada versión se publica como un tarball en las releases de GitHub (no en npm):

```sh
pnpm add https://github.com/MatiasMinoni/pixel-charts/releases/download/v0.1.6/pixel-charts.tgz
```

Pide React 19. No trae dependencias ni CSS para importar: cada componente agrega su hoja de estilos con `<style precedence>` de React 19, que se deduplica y sale en el HTML del servidor.

## Uso

Un archivo por componente, sin barrel:

```tsx
'use client'

import { CellBarChart } from '@matiasminoni/pixel-charts/cell-bar-chart'
import { DotMatrixChart } from '@matiasminoni/pixel-charts/dot-matrix-chart'
import { ExplodedPie } from '@matiasminoni/pixel-charts/exploded-pie'
import { RankedDotTable } from '@matiasminoni/pixel-charts/ranked-dot-table'
import { StatCard } from '@matiasminoni/pixel-charts/stat-card'
```

Son componentes de cliente (`'use client'`). En el App Router de Next se pueden renderizar desde un Server Component si las props son datos; las que son funciones (formatos, `score`, `onSelect`) obligan a usarlos dentro de un componente de cliente propio.

### CellBarChart

```tsx
<CellBarChart
  title='Sales trend'
  total={{ label: 'Total Revenue', value: '$20,320' }}
  series={[
    { key: 'new', label: 'New User' },
    { key: 'existing', label: 'Existing User' }
  ]}
  views={[
    {
      id: 'monthly',
      label: 'Monthly',
      periods: [{ label: 'JAN', title: 'Jan 2025', values: [8000, 4000] }]
    }
  ]}
  max={60_000}
  step={2_000}
  actions={[{ label: 'Export CSV', onSelect: exportCsv }]}
/>
```

- `series` va de arriba hacia abajo de la pila; la última queda en la base.
- Cada período puede ocupar varias columnas (`columns`, una por día por ejemplo); el tooltip muestra `values`.
- `max / step` es la cantidad de filas de celdas. `view` y `onViewChange` lo hacen controlado.
- Al cambiar de vista, la anterior se redibuja sobre la grilla nueva, columna por columna, y cada celda pasa a su color nuevo en 120 ms (`--pc-cbc-fade`; el video usa `360ms`). Con `prefers-reduced-motion` el cambio es instantáneo.
- En contenedores de menos de unos 680 px, el total, la leyenda y el selector de vistas pasan a varias líneas.
- Las etiquetas del eje que no entran se saltean, contando desde el último período.
- `labels` traduce los textos para lectores de pantalla: `labels={{ ...cellBarLabels, period: 'Período' }}`.

### DotMatrixChart y RankedDotTable

```tsx
<DotMatrixChart
  breadcrumb={['Marketing', 'Overview']}
  comparison='Jun 7 – Jul 6'
  range={{ options: [{ id: '7d', label: '7D' }, { id: '30d', label: '30D' }], value: range, onChange: setRange }}
  dates={['2025-07-07' /* … un día por barra */]}
  metrics={[
    { id: 'leads', label: 'Leads', unit: 'leads', total: 1188, previousTotal: 1054, values, previousValues },
    { id: 'cost', label: 'Cost per lead', unit: 'cost per lead', total: 21.82, previousTotal: 22.46, values: costs, previousValues: previousCosts, format: usd, lowerIsBetter: true }
  ]}
  annotations={[{ date: '2025-07-14', label: 'Summer sale' }]}
/>

<RankedDotTable
  title='Channels'
  rows={channels}
  rowKey={(row) => row.name}
  rowName={(row) => row.name}
  columns={[{ id: 'leads', label: 'Leads', value: (row) => String(row.leads) }]}
  rankings={[{ id: 'leads', label: 'Leads', column: 'leads', score: (row) => row.leads }]}
/>
```

- `values` y `previousValues` van alineados día por día con `dates` (`YYYY-MM-DD`).
- `previousTotal` y `previousValues` son opcionales: sin ellos no se muestra la línea del período anterior, ni la variación, ni "from", "prev" o la leyenda "previous".
- `labels` reemplaza todos los textos fijos (titular, "N days", "vs", "from", "prev" y los de lectores de pantalla). Para traducir algunos, partir de los de fábrica: `labels={{ ...dotMatrixLabels, from: 'desde', days: (n) => n + ' días' }}`.
- Las pestañas de métricas se desplazan en horizontal cuando no entran (4 a 8 KPIs en 390 px).
- Cuando hay más días que columnas de puntos (un año en un teléfono, por ejemplo), cada barra pasa a ser una o más semanas contadas hacia atrás desde el último día, y muestra el promedio diario.
- `lowerIsBetter` en una métrica pinta de verde las bajas (costo, posición promedio); también existe en el `change` de StatCard.
- Los porcentajes usan el formato de `locale`, igual que los números.
- El titular va en dos renglones (valor y cambio, y abajo el período) y achica la letra en contenedores angostos, para seguir en dos renglones hasta unos 320 px.
- En contenedores angostos, RankedDotTable corta los nombres con elipsis (el nombre completo queda en `title`) y achica la columna de puntos hasta ocultarla; ExplodedPie pone la leyenda debajo de la torta. Las dos cosas usan container queries, no el ancho de la ventana.
- En una ranking, el puntaje más alto va primero y la barra es proporcional a él. Para un costo, `score: (row) => 1 / row.cost`.

### ExplodedPie

```tsx
<ExplodedPie title='Traffic sources' slices={[{ key: 'direct', label: 'Direct', value: 56 }]} />
```

El gris de cada porción sigue su ranking por valor. `startAngle` gira la torta (grados, en sentido horario desde las 12).

### StatCard

```tsx
<StatCard
  label='Total orders'
  value='10,320'
  unit='Orders'
  trend={[17, 22, 19, 41, 22, 17, 16, 13, 11]}
  change={{ value: '+0,94', label: 'last year', direction: 'up' }}
/>
```

Tarjeta de KPI con mini barras: la más alta va en negro. El rótulo pasa a dos líneas y la unidad se corta con elipsis cuando la tarjeta es angosta. No usa hooks, así que también se puede renderizar como Server Component. La grilla de tarjetas la arma la app. El texto del cambio también se corta con elipsis, y `labels` traduce las palabras para lectores de pantalla: `labels={{ up: 'Sube', down: 'Baja' }}`.

## Tema

Todo se ajusta con variables CSS, sobre el componente o cualquier ancestro (también con clases de Tailwind como `[--pc-ink:var(--color-gray-50)]`). Los valores por defecto reproducen las grabaciones.

| Variable                                                                                                     | Uso                                                                                             |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `--pc-font-sans`, `--pc-font-mono`                                                                           | Familias de letra (por defecto, la heredada y `ui-monospace`)                                   |
| `--pc-ink`, `--pc-muted`, `--pc-line`, `--pc-card`, `--pc-hover`, `--pc-focus`, `--pc-on-ink`                | Texto, texto secundario, bordes, fondo de tarjeta, resaltado, foco y texto sobre tinta          |
| `--pc-good`, `--pc-bad`                                                                                      | Variaciones a favor y en contra                                                                 |
| `--pc-cbc-frame`, `--pc-cbc-empty`, `--pc-cbc-cell-0`, `--pc-cbc-cell-1`, `--pc-cbc-key-0`, `--pc-cbc-key-1` | Marco, celdas vacías, celdas y marcadores de cada serie                                         |
| `--pc-cbc-fade`                                                                                              | Duración del fundido al cambiar de vista (120 ms)                                               |
| `--pc-dmc-page`, `--pc-dmc-empty`, `--pc-dmc-dot`, `--pc-dmc-dot-dim`, `--pc-dmc-previous`, `--pc-dmc-note`  | Fondo, puntos vacíos, barras, barras atenuadas, período anterior y anotaciones                  |
| `--pc-dmc-dot-size`                                                                                          | Diámetro de cada punto (2.6px)                                                                  |
| `--pc-rdt-dot`, `--pc-rdt-rest`                                                                              | Puntos llenos y vacíos del ranking                                                              |
| `--pc-pie-dark`, `--pc-pie-light`, `--pc-pie-dim`, `--pc-pie-label-light`                                    | Extremos de la escala de grises, opacidad de lo no resaltado y etiqueta sobre porciones oscuras |
| `--pc-stat-frame`, `--pc-stat-bar`, `--pc-stat-unit`, `--pc-stat-arrow`, `--pc-stat-arrow-bg`                | Marco de la tarjeta, barras claras, unidad y flecha del pie                                     |

Modo oscuro, por ejemplo:

```css
.dark {
  --pc-ink: #f4f4f5;
  --pc-muted: #a1a1aa;
  --pc-line: #27272a;
  --pc-card: #18181b;
  --pc-on-ink: #09090b;
  --pc-cbc-frame: #111113;
  --pc-cbc-empty: #232326;
  --pc-cbc-cell-0: #52525b;
  --pc-dmc-page: #09090b;
  --pc-dmc-empty: #27272a;
  --pc-pie-dark: #f4f4f5;
  --pc-pie-light: #52525b;
  --pc-pie-label-light: #09090b;
}
```

## Accesibilidad

- Con el foco en un gráfico, las flechas recorren columnas o días y muestran el mismo tooltip o lectura; las filas de la leyenda de la torta reciben el foco.
- Cada gráfico tiene `aria-label`, una región `aria-live` y una tabla de datos oculta.
- Con `prefers-reduced-motion` no hay animaciones.

## Desarrollo

```sh
pnpm install
pnpm demo      # demo en http://localhost:5173
pnpm build     # dist/ con ESM y tipos
```

Para publicar una versión, con `version` ya subida en `package.json`:

```sh
pnpm build && pnpm pack --out pixel-charts.tgz
gh release create vX.Y.Z pixel-charts.tgz --generate-notes
```

La demo se publica en GitHub Pages desde la rama `gh-pages`:

```sh
pnpm demo:build
git -C demo/dist init -q && git -C demo/dist add -A && git -C demo/dist commit -qm demo
git -C demo/dist push -f https://github.com/MatiasMinoni/pixel-charts.git HEAD:gh-pages
```
