'use client'

import type { CellGrid } from './cell-grid'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'

import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { baseCss, Style } from './base-style'
import { cellGrid, cellPaths } from './cell-grid'
import { useWidth } from './use-width'

export interface CellBarSeries {
  key: string
  label: string
}

export interface CellBarPeriod {
  /** Short label under the axis, such as "JAN" or "W6". */
  label: string
  /** Tooltip heading, such as "Nov 2025". */
  title: string
  /** Period values shown in the tooltip, in the order of `series`. */
  values: readonly number[]
  /**
   * Values drawn as columns of cells, one array per column in the order of `series`. A period can
   * span several columns; without it, the period is one column with `values`.
   */
  columns?: readonly (readonly number[])[]
}

export interface CellBarView {
  id: string
  /** Toggle label, such as "Monthly". */
  label: string
  periods: readonly CellBarPeriod[]
}

export interface CellBarAction {
  label: string
  onSelect: () => void
}

/** Screen-reader texts, in English by default. */
export interface CellBarLabels {
  /** Name of the view toggle, such as "Sales trend period". */
  views: (title: string) => string
  keysHint: string
  /** Header of the first column of the hidden table. */
  period: string
  moreActions: string
}

export const cellBarLabels: CellBarLabels = {
  views: (title) => `${title} period`,
  keysHint: 'Use the arrow keys to read each period.',
  period: 'Period',
  moreActions: 'More actions'
}

export interface CellBarChartProps {
  title: string
  /** Shown when hovering or focusing the info icon. */
  info?: string
  /** Headline figure, such as `{ label: 'Total Revenue', value: '$20,320' }`. */
  total?: { label: string; value: string }
  /** Series from the top of the stack down; the last one sits at the bottom. */
  series: readonly CellBarSeries[]
  views: readonly CellBarView[]
  /** Controlled view id. */
  view?: string
  defaultView?: string
  onViewChange?: (view: string) => void
  /** Value at the top of the axis. */
  max: number
  /** Value of one cell; `max / step` is the number of rows. */
  step: number
  /** Distance between axis ticks. Defaults to a sixth of `max`. */
  tickStep?: number
  formatValue?: (value: number) => string
  formatTick?: (value: number) => string
  /** Items of the "⋯" menu. Without them, the button is hidden. */
  actions?: readonly CellBarAction[]
  /** Height of the grid in pixels. */
  height?: number
  labels?: CellBarLabels
  className?: string
  style?: CSSProperties
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

const defaultFormatValue = (value: number): string => compact.format(value).toLowerCase()

const defaultFormatTick = (value: number): string =>
  value === 0 ? '0k' : defaultFormatValue(value)

const periodColumns = (period: CellBarPeriod): readonly (readonly number[])[] =>
  period.columns ?? [period.values]

const GAP = 2
const RADIUS = 0.75
const TOOLTIP_GAP = 11

interface Layer {
  key: number
  view: CellBarView
  grid: CellGrid
}

export function CellBarChart(props: CellBarChartProps): ReactNode {
  const {
    title,
    info,
    total,
    series,
    views,
    max,
    step,
    tickStep = max / 6,
    formatValue = defaultFormatValue,
    formatTick = defaultFormatTick,
    actions,
    height = 349,
    labels = cellBarLabels,
    className,
    style
  } = props
  const [ownView, setOwnView] = useState(props.defaultView ?? views[0]?.id ?? '')
  const viewId = props.view ?? ownView
  const view = views.find(({ id }) => id === viewId) ?? views[0]
  const rows = Math.max(1, Math.round(max / step))
  const [plotRef, width] = useWidth<HTMLDivElement>()
  // Like the recording, the last period under the pointer stays read out after the pointer
  // leaves, and across a view change it follows the pointer's spot on the new grid.
  const [pointerX, setPointerX] = useState<number | null>(null)
  const [keyed, setKeyed] = useState<number | null>(null)
  // The tooltip keeps its side while it fits, and flips only at an edge.
  const [side, setSide] = useState<'left' | 'right'>('right')
  const tooltipRef = useRef<HTMLDivElement>(null)
  const tableId = useId()

  // The previous view stays under the new one while it fades in, so every cell blends its color.
  const layers = useLayers(view, rows, step)
  const current = layers[layers.length - 1]
  const grid = current?.grid
  const periods = view?.periods ?? []
  const pitchX = grid && grid.columns.length > 0 ? width / grid.columns.length : 0
  const periodAt = (x: number): number | undefined =>
    grid?.columns[Math.min(grid.columns.length - 1, Math.max(0, Math.floor(x / pitchX)))]?.period
  const active = keyed ?? (pointerX === null || pitchX === 0 ? null : (periodAt(pointerX) ?? null))
  const shownLabels = grid ? fittingLabels(periods, grid.periodStarts, pitchX) : []

  const selectView = (id: string): void => {
    if (props.view === undefined) setOwnView(id)
    props.onViewChange?.(id)
  }

  const flipSide = (index: number): void => {
    const x = grid
      ? (markerFor(grid, index, pitchX, periods[index]?.values[0] ?? 0, max, height)?.x ?? 0)
      : 0
    const room = (tooltipRef.current?.offsetWidth ?? 150) + TOOLTIP_GAP
    if (side === 'right' && x + room > width) setSide('left')
    if (side === 'left' && x - room < 0) setSide('right')
  }

  const show = (index: number): void => {
    flipSide(index)
    setKeyed(index)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!grid || pitchX === 0) return
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    const period = periodAt(x)
    if (period === undefined || period === active) return
    flipSide(period)
    setKeyed(null)
    setPointerX(x)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const last = periods.length - 1
    const keys: Record<string, number> = {
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      Home: 0,
      End: last
    }
    const next = keys[event.key]
    if (next === undefined) {
      if (event.key === 'Escape') {
        setKeyed(null)
        setPointerX(null)
      }
      return
    }
    event.preventDefault()
    show(next)
  }

  const activePeriod = active === null ? undefined : periods[active]
  const marker =
    grid && active !== null
      ? markerFor(grid, active, pitchX, periods[active]?.values[0] ?? 0, max, height)
      : null
  const tooltipLeft = side === 'left'

  return (
    <section className={['pc-cbc', className].filter(Boolean).join(' ')} style={style}>
      <Style id='base' css={baseCss} />
      <Style id='cell-bar-chart' css={css} />
      <header className='pc-cbc-frame-head'>
        <h3 className='pc-cbc-title'>
          {title}
          {info ? (
            <span className='pc-cbc-info' title={info} role='img' aria-label={info}>
              i
            </span>
          ) : null}
        </h3>
        {actions && actions.length > 0 ? (
          <Menu actions={actions} label={labels.moreActions} />
        ) : null}
      </header>
      <div className='pc-cbc-card'>
        <div className='pc-cbc-head'>
          {total ? (
            <p className='pc-cbc-total'>
              <span className='pc-cbc-total-label'>{total.label} :</span>
              <span className='pc-cbc-total-value'>{total.value}</span>
            </p>
          ) : null}
          <ul className='pc-cbc-legend'>
            {series.map((item, index) => (
              <li key={item.key} className='pc-cbc-legend-item'>
                <span className={`pc-cbc-key pc-cbc-key-${index}`} aria-hidden='true' />
                {item.label}
              </li>
            ))}
          </ul>
          {views.length > 1 ? (
            <div className='pc-cbc-toggle' role='group' aria-label={labels.views(title)}>
              {views.map((item) => (
                <button
                  key={item.id}
                  type='button'
                  className='pc-cbc-toggle-option'
                  aria-pressed={item.id === view?.id}
                  onClick={() => selectView(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className='pc-cbc-body'>
          <ol className='pc-cbc-ticks' aria-hidden='true' style={{ height }}>
            {Array.from(
              { length: Math.floor(max / tickStep) + 1 },
              (_, index) => index * tickStep
            ).map((tick) => (
              <li key={tick} style={{ top: `${100 - (tick / max) * 100}%` }}>
                {formatTick(tick)}
              </li>
            ))}
          </ol>
          <div
            ref={plotRef}
            className='pc-cbc-plot'
            style={{ height }}
            tabIndex={0}
            role='group'
            aria-label={`${title}, ${view?.label ?? ''}. ${labels.keysHint}`}
            aria-describedby={tableId}
            onPointerMove={onPointerMove}
            onFocus={() => show(active ?? Math.max(0, periods.length - 1))}
            onBlur={() => setKeyed(null)}
            onKeyDown={onKeyDown}
          >
            {width > 0 ? (
              <svg className='pc-cbc-svg' width={width} height={height} aria-hidden='true'>
                {layers.map((layer, index) => (
                  <CellLayer
                    key={layer.key}
                    grid={layer.grid}
                    columns={grid?.columns.length ?? 0}
                    width={width}
                    height={height}
                    rows={rows}
                    series={series.length}
                    old={index < layers.length - 1}
                  />
                ))}
              </svg>
            ) : null}
            {marker ? (
              <div className='pc-cbc-hover'>
                <span
                  className='pc-cbc-crosshair'
                  style={{ transform: `translateX(${marker.x - 0.5}px)` }}
                />
                <span
                  className='pc-cbc-dot'
                  style={{ transform: `translate(${marker.x}px,${marker.y}px)` }}
                />
                {activePeriod ? (
                  <div
                    ref={tooltipRef}
                    className='pc-cbc-tooltip'
                    aria-hidden='true'
                    style={{
                      transform: `translate(calc(${marker.x}px ${tooltipLeft ? `- 100% - ${TOOLTIP_GAP}` : `+ ${TOOLTIP_GAP}`}px),clamp(0px,calc(${marker.y}px - 50%),calc(${height}px - 100%)))`
                    }}
                  >
                    <p className='pc-cbc-tooltip-title'>{activePeriod.title}</p>
                    {series.map((item, index) => (
                      <p key={item.key} className='pc-cbc-tooltip-row'>
                        <span className={`pc-cbc-key pc-cbc-key-${index}`} />
                        <span className='pc-cbc-tooltip-label'>{item.label}</span>
                        <span className='pc-cbc-tooltip-value'>
                          {formatValue(activePeriod.values[index] ?? 0)}
                        </span>
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            <p className='pc-sr-only' aria-live='polite'>
              {activePeriod
                ? `${activePeriod.title}: ${series
                    .map(
                      (item, index) =>
                        `${item.label} ${formatValue(activePeriod.values[index] ?? 0)}`
                    )
                    .join(', ')}`
                : ''}
            </p>
          </div>
          <ol className='pc-cbc-labels' aria-hidden='true'>
            {grid && pitchX > 0
              ? periods.map((period, index) => {
                  const start = grid.periodStarts[index] ?? 0
                  const end = grid.periodStarts[index + 1] ?? start
                  if (!shownLabels[index]) return null
                  return (
                    <li
                      key={period.title}
                      className='pc-cbc-label'
                      data-active={index === active || undefined}
                      style={{ left: ((start + end) / 2) * pitchX }}
                    >
                      {period.label}
                      {index > 0 && (end - start) * pitchX >= labelWidth(period.label) + 8 ? (
                        <span
                          className='pc-cbc-bullet'
                          style={{ left: (start - (start + end) / 2) * pitchX }}
                        >
                          ·
                        </span>
                      ) : null}
                    </li>
                  )
                })
              : null}
          </ol>
        </div>
        {/* Tables ignore a 1 px height: the wrapper keeps it from adding scroll. */}
        <div className='pc-sr-only'>
          <table id={tableId}>
            <caption>
              {title}, {view?.label}
            </caption>
            <thead>
              <tr>
                <th scope='col'>{labels.period}</th>
                {series.map((item) => (
                  <th key={item.key} scope='col'>
                    {item.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period.title}>
                  <th scope='row'>{period.title}</th>
                  {series.map((item, column) => (
                    <td key={item.key}>{formatValue(period.values[column] ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

/** The crosshair sits mid-period; its dot marks the first series' value, as in the recording. */
// Estimated width of an axis label: 9px mono letters with .06em of spacing.
const labelWidth = (label: string): number => label.length * 6

/**
 * Which axis labels fit. From the last period back, a label shows when it clears the last one
 * shown by a few pixels, so narrow plots and short periods skip labels instead of overlapping.
 */
function fittingLabels(
  periods: readonly CellBarPeriod[],
  starts: readonly number[],
  pitchX: number
): boolean[] {
  const shown = periods.map(() => false)
  let previous: { center: number; half: number } | null = null
  for (let index = periods.length - 1; index >= 0; index -= 1) {
    const center = (((starts[index] ?? 0) + (starts[index + 1] ?? 0)) / 2) * pitchX
    const half = labelWidth(periods[index]?.label ?? '') / 2
    if (!previous || previous.center - center >= previous.half + half + 6) {
      shown[index] = true
      previous = { center, half }
    }
  }
  return shown
}

function markerFor(
  grid: CellGrid,
  period: number,
  pitchX: number,
  value: number,
  max: number,
  height: number
): { x: number; y: number } | null {
  const start = grid.periodStarts[period]
  const end = grid.periodStarts[period + 1]
  if (start === undefined || end === undefined || end <= start) return null
  const share = Math.min(1, Math.max(0, value / max))
  return { x: ((start + end) / 2) * pitchX, y: height * (1 - share) }
}

function useLayers(view: CellBarView | undefined, rows: number, step: number): Layer[] {
  const grid = useMemo(
    () =>
      cellGrid(
        (view?.periods ?? []).map((period) => ({
          columns: periodColumns(period).map((values) => values.toReversed())
        })),
        step,
        rows
      ),
    [view, rows, step]
  )
  const [layers, setLayers] = useState<Layer[]>([])
  const last = layers[layers.length - 1]
  if (view && (!last || last.grid !== grid)) {
    const next: Layer = { key: (last?.key ?? 0) + 1, view, grid }
    // A first render or a data refresh of the same view draws in place; a new view fades in.
    setLayers(last && last.view.id !== view.id ? [last, next] : [next])
  }
  return layers
}

function CellLayer({
  grid,
  columns,
  width,
  height,
  rows,
  series,
  old
}: {
  grid: CellGrid
  /** Columns of the current view: like the recording, the old view is redrawn on its grid, column
   * by column, so every cell blends in place instead of two grids showing through each other. */
  columns: number
  width: number
  height: number
  rows: number
  series: number
  old: boolean
}): ReactNode {
  const paths = useMemo(
    () =>
      cellPaths(
        {
          columns: Array.from(
            { length: columns },
            (_, x) => grid.columns[x] ?? { period: -1, cells: [], top: 0 }
          ),
          periodStarts: grid.periodStarts
        },
        { pitchX: width / Math.max(1, columns), pitchY: height / rows, gap: GAP, rows },
        RADIUS,
        series
      ),
    [grid, columns, width, height, rows, series]
  )
  return (
    <g className={old ? 'pc-cbc-layer pc-cbc-layer-old' : 'pc-cbc-layer'}>
      {paths.map((path, index) => (
        <path
          key={index === series ? 'empty' : series - 1 - index}
          d={path}
          className={
            index === series
              ? 'pc-cbc-cells-empty'
              : `pc-cbc-cells pc-cbc-cells-${series - 1 - index}`
          }
        />
      ))}
    </g>
  )
}

function Menu({ actions, label }: { actions: readonly CellBarAction[]; label: string }): ReactNode {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event): void => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !root.current?.contains(event.target instanceof Node ? event.target : null)
      )
        setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className='pc-cbc-menu' ref={root}>
      <button
        type='button'
        className='pc-cbc-menu-button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen(!open)}
      >
        <svg width='12' height='4' viewBox='0 0 12 4' aria-hidden='true'>
          <circle cx='2' cy='2' r='1.25' />
          <circle cx='6' cy='2' r='1.25' />
          <circle cx='10' cy='2' r='1.25' />
        </svg>
      </button>
      {open ? (
        <ul className='pc-cbc-menu-list' role='menu'>
          {actions.map((action) => (
            <li key={action.label} role='none'>
              <button
                type='button'
                role='menuitem'
                className='pc-cbc-menu-item'
                onClick={() => {
                  setOpen(false)
                  action.onSelect()
                }}
              >
                {action.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

const ease = 'cubic-bezier(.05,.4,.4,1)'

const css = `
.pc-cbc{--_ink:var(--pc-ink,#0a0a0a);--_muted:var(--pc-muted,#6f6f6f);--_line:var(--pc-line,#e8e8e8);--_card:var(--pc-card,#fdfdfd);
  font-family:var(--pc-font-sans,inherit);color:var(--_ink);background:var(--pc-cbc-frame,#f2f2f2);border-radius:var(--pc-cbc-frame-radius,14px);padding:0 7px 7px;box-sizing:border-box}
.pc-cbc *,.pc-cbc *::before,.pc-cbc *::after{box-sizing:border-box}
.pc-cbc-frame-head{display:flex;align-items:center;justify-content:space-between;height:49.3px;padding:7px 9px 0 10px}
.pc-cbc-title{display:flex;align-items:center;gap:7px;margin:0;font:500 11px/1 var(--pc-font-mono,ui-monospace,monospace);letter-spacing:.24em;text-transform:uppercase;color:var(--pc-cbc-title,#555)}
.pc-cbc-info{display:inline-grid;place-items:center;width:11px;height:11px;border:1px solid currentColor;border-radius:50%;font:inherit;font-size:7px;font-weight:600;line-height:1;letter-spacing:0;color:#9a9a9a;cursor:help;text-transform:none}
.pc-cbc-menu{position:relative}
.pc-cbc-menu-button{display:grid;place-items:center;width:27px;height:27px;border:1px solid var(--_line);border-radius:50%;background:var(--_card);color:var(--_ink);cursor:pointer;padding:0}
.pc-cbc-menu-button svg{fill:currentColor}
.pc-cbc-menu-list{position:absolute;right:0;top:calc(100% + 6px);z-index:3;min-width:104px;white-space:nowrap;margin:0;padding:4px;list-style:none;background:var(--_card);border:1px solid var(--_line);border-radius:8px;box-shadow:0 6px 20px rgb(0 0 0/.08)}
.pc-cbc-menu-item{display:block;width:100%;padding:4px 6px;border:0;border-radius:5px;background:none;font:inherit;font-size:11.5px;color:var(--_ink);text-align:left;cursor:pointer}
.pc-cbc-menu-item:hover,.pc-cbc-menu-item:focus-visible{background:var(--pc-hover,#f2f2f2);outline:none}
.pc-cbc-card{position:relative;container-type:inline-size;background:var(--_card);border:1px solid var(--_line);border-radius:12px;box-shadow:0 1px 2px rgb(0 0 0/.04);padding:20px 18px 18px 20px}
.pc-cbc-head{display:flex;align-items:center;gap:20px;height:35px}
@container (width < 644px){.pc-cbc-head{flex-wrap:wrap;height:auto;row-gap:12px}}
.pc-cbc-total{display:flex;align-items:baseline;gap:7px;margin:0 auto 0 0;white-space:nowrap}
.pc-cbc-total-label{font-size:11.5px;color:var(--_muted)}
.pc-cbc-total-value{font:700 19.5px/1 var(--pc-font-mono,ui-monospace,monospace);letter-spacing:-.01em}
.pc-cbc-legend{display:flex;gap:17px;margin:0;padding:0;list-style:none;font:400 10px/1 var(--pc-font-mono,ui-monospace,monospace);letter-spacing:.17em;text-transform:uppercase;color:var(--_muted)}
.pc-cbc-legend-item{display:flex;align-items:center;gap:6px}
.pc-cbc-legend-item:first-child{color:var(--_ink)}
.pc-cbc-key{display:inline-block;flex:none;width:6px;height:6px;border-radius:50%;background:var(--pc-cbc-key-0,#aeaeae)}
.pc-cbc-key-1{background:var(--pc-cbc-key-1,var(--_ink))}
.pc-cbc-toggle{display:flex;padding:3px;border-radius:999px;background:var(--pc-cbc-toggle,#f2f2f2)}
.pc-cbc-toggle-option{height:29.5px;padding:0 17.5px;border:0;border-radius:999px;background:transparent;font:inherit;font-size:11.5px;font-weight:500;line-height:1;color:var(--_muted);cursor:pointer;transition:background-color 80ms,box-shadow 80ms,color 80ms}
.pc-cbc-toggle-option:hover,.pc-cbc-toggle-option[aria-pressed="true"]{color:var(--_ink);font-weight:600}
.pc-cbc-toggle-option[aria-pressed="true"]{background:var(--pc-cbc-toggle-active,#fff);box-shadow:0 1px 3px rgb(0 0 0/.1)}
.pc-cbc-toggle-option:focus-visible,.pc-cbc-plot:focus-visible{outline:2px solid var(--pc-focus,#0a0a0a);outline-offset:3px}
.pc-cbc-body{display:grid;grid-template-columns:45px minmax(0,1fr);margin-top:19.7px}
.pc-cbc-ticks{position:relative;margin:0;padding:0;list-style:none;font:400 9px/1 var(--pc-font-mono,ui-monospace,monospace);color:var(--_muted)}
.pc-cbc-ticks li{position:absolute;right:18px;transform:translateY(calc(2px - 50%));white-space:nowrap}
.pc-cbc-ticks li::after{content:"";position:absolute;left:calc(100% + 3px);top:50%;width:5px;border-top:1px dotted #b5b5b5}
.pc-cbc-plot{position:relative;outline:none;touch-action:pan-y}
.pc-cbc-svg{display:block;overflow:visible}
.pc-cbc-cells-empty{fill:var(--pc-cbc-empty,#efefef);stroke:var(--pc-cbc-empty,#efefef)}
.pc-cbc-cells{stroke-width:${RADIUS * 2}px;stroke-linejoin:round}
.pc-cbc-cells-empty{stroke-width:${RADIUS * 2}px;stroke-linejoin:round}
.pc-cbc-cells-0{fill:var(--pc-cbc-cell-0,#d3d3d3);stroke:var(--pc-cbc-cell-0,#d3d3d3)}
.pc-cbc-cells-1{fill:var(--pc-cbc-cell-1,var(--_ink));stroke:var(--pc-cbc-cell-1,var(--_ink))}
.pc-cbc-layer{animation:pc-cbc-in var(--pc-cbc-fade,120ms) cubic-bezier(.4,.2,.1,1) both}
.pc-cbc-layer-old{animation:pc-cbc-out 0s linear var(--pc-cbc-fade,120ms) both}
@keyframes pc-cbc-in{from{opacity:0}}
@keyframes pc-cbc-out{to{visibility:hidden}}
@media (prefers-reduced-motion:reduce){.pc-cbc-layer{animation:none}.pc-cbc-layer-old{display:none}.pc-cbc-crosshair,.pc-cbc-dot,.pc-cbc-tooltip{transition:none}}
.pc-cbc-hover{position:absolute;inset:0;pointer-events:none}
.pc-cbc-crosshair,.pc-cbc-dot,.pc-cbc-tooltip{position:absolute;left:0;top:0;transition:transform 300ms ${ease}}
.pc-cbc-crosshair{height:100%;border-left:1px dashed var(--pc-cbc-crosshair,#8a8a8a)}
.pc-cbc-dot{width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:var(--_ink);box-shadow:0 0 0 1.5px var(--_card)}
.pc-cbc-tooltip{z-index:2;min-width:143px;padding:11.5px 12px 10.5px;background:var(--_card);border:1px solid var(--_line);border-radius:9px;box-shadow:0 4px 14px rgb(0 0 0/.07);font-size:11.5px;white-space:nowrap}
.pc-cbc-tooltip-title{margin:0 0 6px;font-size:12px;font-weight:600}
.pc-cbc-tooltip-row{display:flex;align-items:center;gap:6px;margin:7px 0 0;color:var(--_muted)}
.pc-cbc-tooltip-label{flex:1;margin-right:14px}
.pc-cbc-tooltip-value{font-weight:600;color:var(--_ink);font-variant-numeric:tabular-nums}
.pc-cbc-labels{grid-column:2;position:relative;height:28px;margin:0;padding:0;list-style:none;font:400 9px/1 var(--pc-font-mono,ui-monospace,monospace);text-transform:uppercase;color:var(--_muted)}
.pc-cbc-label{position:absolute;top:11.3px;width:0;display:flex;justify-content:center;white-space:nowrap;letter-spacing:.06em;transition:color 150ms}
.pc-cbc-label[data-active]{color:var(--_ink);font-weight:700}
.pc-cbc-bullet{position:absolute;top:0;width:0;display:flex;justify-content:center;color:#9a9a9a;font-weight:400}
`
