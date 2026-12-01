/** Geometry of the exploded pie: sectors of one circle, split by parallel gaps, with rounded corners. */

export interface SliceShape {
  /** SVG path in a frame whose origin is the pie center. */
  path: string
  /** Middle angle in radians, clockwise from 12 o'clock. */
  mid: number
  /** Unit vector pointing out of the center along the middle angle. */
  direction: { x: number; y: number }
  /** Distance from the center to the slice's percent label. */
  labelRadius: number
}

export interface PieGeometryInput {
  values: readonly number[]
  radius: number
  gap: number
  cornerRadius: number
  /** Radius of the inner tip of slices under 180°. */
  tipRadius: number
  /** Degrees clockwise from 12 o'clock where the first slice starts. */
  startAngle: number
  /** Space between the label and the inner tip of a thin slice. */
  labelInset: number
}

interface Point {
  x: number
  y: number
}

const point = (angle: number, distance: number): Point => ({
  x: Math.sin(angle) * distance,
  y: -Math.cos(angle) * distance
})

const format = (value: number): string => String(Math.round(value * 100) / 100)

const at = ({ x, y }: Point): string => `${format(x)} ${format(y)}`

/** Shrinks the corner until the fillets of a thin slice stop overlapping. */
function fitCorner(wanted: number, sweep: number, half: number, radius: number): number {
  let corner = wanted
  while (corner > 0.5) {
    const offset = half + corner
    const along = Math.sqrt(Math.max(0, (radius - corner) ** 2 - offset ** 2))
    const outerFits = 2 * Math.atan2(offset, along) < sweep
    const tipFits = sweep >= Math.PI || offset / Math.tan(sweep / 2) < along
    if (outerFits && tipFits) return corner
    corner *= 0.9
  }
  return 0
}

/**
 * Builds one slice. In a frame turned so the slice's first edge lies along the angle `a0`, every
 * corner is filleted: the two outer corners against the circle and, for slices under 180°, the
 * inner tip where both gap lines meet.
 */
function sliceShape(a0: number, a1: number, input: PieGeometryInput): SliceShape {
  const { radius, gap, labelInset } = input
  const half = gap / 2
  const sweep = a1 - a0
  const mid = a0 + sweep / 2
  const sinHalf = Math.sin(sweep / 2)
  const tipDistance = half / sinHalf
  const corner = fitCorner(Math.min(input.cornerRadius, radius / 2), sweep, half, radius)
  // Outer fillets: a circle tangent to the gap line and inside the pie circle.
  const offset = half + corner
  const along = Math.sqrt(Math.max(0, (radius - corner) ** 2 - offset ** 2))
  const outerTurn = Math.atan2(offset, along)
  const lineAt = (edge: number, side: 1 | -1, distance: number): Point => ({
    x: Math.sin(edge) * distance + Math.cos(edge) * half * side,
    y: -Math.cos(edge) * distance + Math.sin(edge) * half * side
  })
  const start = lineAt(a0, 1, along)
  const startArc = point(a0 + outerTurn, radius)
  const endArc = point(a1 - outerTurn, radius)
  const end = lineAt(a1, -1, along)
  const large = sweep - 2 * outerTurn > Math.PI ? 1 : 0
  const outer = [
    `L${at(start)}`,
    `A${format(corner)} ${format(corner)} 0 0 1 ${at(startArc)}`,
    `A${format(radius)} ${format(radius)} 0 ${large} 1 ${at(endArc)}`,
    `A${format(corner)} ${format(corner)} 0 0 1 ${at(end)}`
  ].join('')
  if (sweep >= Math.PI) {
    // The tip is a reflex corner: it stays sharp.
    const tip = point(mid, tipDistance)
    return {
      path: `M${at(tip)}${outer}Z`,
      mid,
      direction: point(mid, 1),
      labelRadius: radius / 2
    }
  }
  // The tip fillet may be larger than the outer ones, as long as it ends before they start.
  const tipFrom = tipDistance * Math.cos(sweep / 2)
  const tip = Math.min(input.tipRadius, Math.max(corner, (along - tipFrom) * Math.tan(sweep / 2)))
  const tangent = tip / Math.tan(sweep / 2)
  const tipStart = lineAt(a0, 1, tipFrom + tangent)
  const tipEnd = lineAt(a1, -1, tipFrom + tangent)
  const inner = tipDistance + tip / sinHalf - tip
  return {
    path: `M${at(tipStart)}${outer}L${at(tipEnd)}A${format(tip)} ${format(tip)} 0 0 1 ${at(tipStart)}Z`,
    mid,
    direction: point(mid, 1),
    labelRadius: Math.min(radius - labelInset, Math.max(radius * 0.64, inner + labelInset))
  }
}

export function pieGeometry(input: PieGeometryInput): SliceShape[] {
  const total = input.values.reduce((sum, value) => sum + Math.max(0, value), 0)
  if (total <= 0) return []
  let angle = (input.startAngle * Math.PI) / 180
  return input.values.map((value) => {
    const sweep = (Math.max(0, value) / total) * Math.PI * 2
    const shape = sliceShape(angle, angle + sweep, input)
    angle += sweep
    return shape
  })
}
