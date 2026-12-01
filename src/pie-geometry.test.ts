import { describe, expect, it } from 'vitest'

import { pieGeometry } from './pie-geometry'

const input = {
  radius: 160,
  gap: 10,
  cornerRadius: 16,
  tipRadius: 19,
  startAngle: 0,
  labelInset: 13
}

describe('pieGeometry', () => {
  it('splits the circle by value, clockwise from the start angle', () => {
    const slices = pieGeometry({ ...input, values: [50, 25, 25] })
    expect(slices.map(({ mid }) => (mid * 180) / Math.PI)).toEqual([90, 225, 315])
  })

  it('keeps the tip of a slice over 180° sharp and rounds the others', () => {
    const [big, small] = pieGeometry({ ...input, values: [60, 40] })
    expect(big?.path.match(/A/g)).toHaveLength(3)
    expect(small?.path.match(/A/g)).toHaveLength(4)
  })

  it('puts the label of a thin slice past its rounded tip', () => {
    const slices = pieGeometry({ ...input, values: [56, 24, 13, 6] })
    const thin = slices[3]
    expect(thin?.labelRadius).toBeGreaterThan(input.radius * 0.64)
    expect(thin?.labelRadius).toBeLessThanOrEqual(input.radius - input.labelInset)
  })

  it('draws nothing without positive values', () => {
    expect(pieGeometry({ ...input, values: [0, 0] })).toEqual([])
  })
})
