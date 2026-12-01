import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: [
    'src/cell-bar-chart.tsx',
    'src/dot-matrix-chart.tsx',
    'src/exploded-pie.tsx',
    'src/ranked-dot-table.tsx',
    'src/stat-card.tsx'
  ],
  format: 'esm',
  platform: 'neutral',
  dts: true,
  minify: true,
  sourcemap: false
})
