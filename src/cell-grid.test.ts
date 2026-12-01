import { describe, expect, it } from 'vitest'

import { cellGrid, cellPaths } from './cell-grid'

describe('cellGrid', () => {
  it('stacks whole cells from the rounded running total', () => {
    const grid = cellGrid([{ columns: [[3000, 2900]] }], 2000, 30)
    // 3000 rounds to 2 cells (1.5 → 2) and 5900 to 3: the top series gets the 1 left.
    expect(grid.columns[0]?.cells).toEqual([2, 1])
    expect(grid.columns[0]?.top).toBe(5900)
  })

  it('caps the stack at the number of rows', () => {
    const grid = cellGrid([{ columns: [[50_000, 40_000]] }], 2000, 30)
    expect(grid.columns[0]?.cells).toEqual([25, 5])
  })

  it('records where every period starts', () => {
    const grid = cellGrid([{ columns: [[1], [1]] }, { columns: [[1]] }], 1, 4)
    expect(grid.periodStarts).toEqual([0, 2, 3])
    expect(grid.columns.map(({ period }) => period)).toEqual([0, 0, 1])
  })
})

describe('cellPaths', () => {
  it('draws one rectangle per cell and fills the rest with empty cells', () => {
    const grid = cellGrid([{ columns: [[2, 1]] }], 1, 4)
    const [bottom, top, empty] = cellPaths(grid, { pitchX: 10, pitchY: 10, gap: 2, rows: 4 }, 1, 2)
    expect(bottom?.match(/M/g)).toHaveLength(2)
    expect(top?.match(/M/g)).toHaveLength(1)
    expect(empty?.match(/M/g)).toHaveLength(1)
    // The bottom row starts one gap half plus the corner radius inside its slot.
    expect(bottom?.startsWith('M2 32h6v6h-6z')).toBe(true)
  })
})
