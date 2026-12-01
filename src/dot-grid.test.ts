import { describe, expect, it } from 'vitest'

import { barPath, dayGroups, dotGrid, rowsFor, stepPoints } from './dot-grid'

describe('dotGrid', () => {
  it('fits whole dots and gives every bar whole columns', () => {
    const grid = dotGrid(951, 184, 5, 30)
    expect(grid.columns).toBe(190)
    expect(grid.rows).toBe(36)
    expect(grid.starts[0]).toBe(0)
    expect(grid.starts[30]).toBe(190)
    expect(grid.pitchX * grid.columns).toBeCloseTo(951)
  })

  it('leaves the last column of each bar as a gap', () => {
    const grid = dotGrid(100, 20, 5, 2)
    // 20 columns, 10 per bar: 9 dot columns of 2 rows each.
    expect(barPath(grid, 0, 2).match(/M/g)).toHaveLength(18)
  })

  it('drops the gap when bars are narrower than three columns', () => {
    const grid = dotGrid(100, 20, 5, 10)
    // 20 columns for 10 bars: each bar keeps both of its columns.
    expect(barPath(grid, 0, 1).match(/M/g)).toHaveLength(2)
  })

  it('shows any value above zero with at least one row', () => {
    expect(rowsFor(0.1, 100, 36)).toBe(1)
    expect(rowsFor(0, 100, 36)).toBe(0)
    expect(rowsFor(150, 100, 36)).toBe(36)
  })

  it('steps the previous line across each bar', () => {
    const grid = dotGrid(100, 20, 5, 2)
    expect(stepPoints(grid, [1, 2])).toBe('0,15 45,15 50,10 95,10')
  })
})

describe('dayGroups', () => {
  it('keeps one day per bar while the days fit the columns', () => {
    expect(dayGroups(30, 60)).toHaveLength(31)
  })

  it('groups a long range into whole weeks, counted back from the last day', () => {
    const starts = dayGroups(365, 177)
    // 53 bars: one day first, then 52 full weeks ending on the last day.
    expect(starts.slice(0, 3)).toEqual([0, 1, 8])
    expect(starts.at(-1)).toBe(365)
    expect(starts).toHaveLength(54)
  })

  it('makes the weeks longer until every bar has two columns', () => {
    expect(dayGroups(365, 53)[1]).toBe(365 % 21)
  })
})
