/** Layout of the dot-matrix chart: a fixed dot grid where every bar owns whole dot columns. */

export interface DotGrid {
  columns: number
  rows: number
  pitchX: number
  pitchY: number
  /** First dot column of each bar, plus the column count at the end. */
  starts: number[]
}

export function dotGrid(width: number, height: number, pitch: number, bars: number): DotGrid {
  const columns = Math.max(bars * 2, Math.floor(width / pitch))
  const rows = Math.max(1, Math.floor(height / pitch))
  const starts = Array.from({ length: bars + 1 }, (_, index) =>
    Math.floor((index * columns) / Math.max(1, bars))
  )
  return { columns, rows, pitchX: width / columns, pitchY: height / rows, starts }
}

/**
 * First day of each bar, plus the day count at the end. Each day is a bar while they fit one dot
 * column each; beyond that, bars are whole weeks counted back from the last day, two columns each.
 */
export function dayGroups(days: number, columns: number): number[] {
  const size = days <= columns ? 1 : 7 * Math.ceil(days / 7 / Math.max(1, Math.floor(columns / 2)))
  const starts = [0]
  for (let start = days % size || size; start < days; start += size) starts.push(start)
  starts.push(days)
  return starts
}

const round = (value: number): number => Math.round(value * 100) / 100

const dot = (grid: DotGrid, column: number, row: number): string =>
  `M${round((column + 0.5) * grid.pitchX)} ${round((grid.rows - row - 0.5) * grid.pitchY)}h0`

/** Every dot of the grid, drawn as zero-length segments with a round cap. */
export function backgroundPath(grid: DotGrid): string {
  const parts: string[] = []
  for (let column = 0; column < grid.columns; column += 1) {
    for (let row = 0; row < grid.rows; row += 1) parts.push(dot(grid, column, row))
  }
  return parts.join('')
}

/** Rows a value fills, at least one when it is above zero. */
export function rowsFor(value: number, max: number, rows: number): number {
  if (!(value > 0) || !(max > 0)) return 0
  return Math.min(rows, Math.max(1, Math.round((value / max) * rows)))
}

/** Columns a bar fills: all of its own but the last, kept as a gap when the bar is 3 or wider. */
export function barColumns(grid: DotGrid, bar: number): [number, number] {
  const start = grid.starts[bar] ?? 0
  const next = grid.starts[bar + 1] ?? start
  const wide = grid.columns / Math.max(1, grid.starts.length - 1) >= 3
  return [start, Math.max(start + 1, wide ? next - 1 : next)]
}

/** The dots of one bar. */
export function barPath(grid: DotGrid, bar: number, height: number): string {
  const [start, end] = barColumns(grid, bar)
  const parts: string[] = []
  for (let column = start; column < end; column += 1) {
    for (let row = 0; row < height; row += 1) parts.push(dot(grid, column, row))
  }
  return parts.join('')
}

/**
 * The previous period as a stepped line: flat over each bar, slanting across the gap to the next.
 */
export function stepPoints(grid: DotGrid, heights: readonly number[]): string {
  const points: string[] = []
  heights.forEach((height, bar) => {
    const [start, end] = barColumns(grid, bar)
    const y = round((grid.rows - height) * grid.pitchY)
    points.push(`${round(start * grid.pitchX)},${y}`, `${round(end * grid.pitchX)},${y}`)
  })
  return points.join(' ')
}
