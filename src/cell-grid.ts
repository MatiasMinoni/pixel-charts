/** Layout of the cell bar chart: which cells each series fills, and their SVG paths. */

export interface CellColumn {
  period: number
  /** Cells per series, bottom series first. */
  cells: number[]
  /** Value at the top of the stack. */
  top: number
}

export interface CellGrid {
  columns: CellColumn[]
  /** First column of each period, plus the total at the end. */
  periodStarts: number[]
}

/**
 * Turns stacked values into whole cells. Each series' cell count comes from the rounded running
 * total, so the stack height always matches the sum and no cell is lost to rounding.
 */
export function cellGrid(
  periods: readonly { columns: readonly (readonly number[])[] }[],
  step: number,
  rows: number
): CellGrid {
  const columns: CellColumn[] = []
  const periodStarts: number[] = []
  periods.forEach((period, index) => {
    periodStarts.push(columns.length)
    for (const values of period.columns) {
      let total = 0
      let filled = 0
      const cells = values.map((value) => {
        total += value
        const reach = Math.min(rows, Math.round(total / step))
        const count = Math.max(0, reach - filled)
        filled += count
        return count
      })
      columns.push({ period: index, cells, top: total })
    }
  })
  periodStarts.push(columns.length)
  return { columns, periodStarts }
}

export interface CellBox {
  pitchX: number
  pitchY: number
  gap: number
  rows: number
}

const round = (value: number): number => Math.round(value * 100) / 100

/**
 * One path per series, plus the empty cells, as rectangles inset by half the corner radius: a round
 * stroke of the same color then draws the rounded corners. It keeps thousands of cells in a handful
 * of short paths.
 */
export function cellPaths(grid: CellGrid, box: CellBox, radius: number, series: number): string[] {
  const width = Math.max(0, box.pitchX - box.gap - radius * 2)
  const height = Math.max(0, box.pitchY - box.gap - radius * 2)
  const paths: string[][] = Array.from({ length: series + 1 }, () => [])
  grid.columns.forEach((column, x) => {
    let row = 0
    const fill = (target: string[], count: number): void => {
      for (let index = 0; index < count; index += 1) {
        const left = round(x * box.pitchX + box.gap / 2 + radius)
        const top = round((box.rows - row - 1) * box.pitchY + box.gap / 2 + radius)
        target.push(`M${left} ${top}h${round(width)}v${round(height)}h${round(-width)}z`)
        row += 1
      }
    }
    // Bottom series first; the paths are listed in the same order as the series.
    column.cells.forEach((count, index) => fill(paths[index] ?? [], count))
    fill(paths[series] ?? [], box.rows - row)
  })
  return paths.map((parts) => parts.join(''))
}
