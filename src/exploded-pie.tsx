'use client'

import type { CSSProperties, ReactNode } from 'react'

import { useId, useMemo, useState } from 'react'

import { baseCss, Style } from './base-style'
import { pieGeometry } from './pie-geometry'

export interface ExplodedPieSlice {
  key: string
  label: string
  value: number
}

export interface ExplodedPieProps {
  title?: string
  /** Slices in drawing order, clockwise. Their gray follows their rank by value. */
  slices: readonly ExplodedPieSlice[]
  formatShare?: (share: number) => string
  /** Degrees clockwise from 12 o'clock where the first slice starts. */
  startAngle?: number
  radius?: number
  /** Width of the straight gap between slices. */
  gap?: number
  cornerRadius?: number
  /** Radius of the inner tip of each slice under half the pie. */
  tipRadius?: number
  /** How far the highlighted slice moves out. */
  lift?: number
  className?: string
  style?: CSSProperties
}

const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 })

const defaultFormatShare = (share: number): string => percent.format(share)

/** Darkest to lightest, mixed in oklab like the reference ramp. */
const shade = (rank: number, count: number): string =>
  `color-mix(in oklab,var(--pc-pie-dark,#1a1a1a),var(--pc-pie-light,#b7b7b7) ${count > 1 ? Math.round((rank / (count - 1)) * 100) : 0}%)`

export function ExplodedPie(props: ExplodedPieProps): ReactNode {
  const {
    title,
    slices,
    formatShare = defaultFormatShare,
    startAngle = 0,
    radius = 121,
    gap = 7.5,
    cornerRadius = 12,
    tipRadius = 14,
    lift = 7.5,
    className,
    style
  } = props
  const [active, setActive] = useState<string | null>(null)
  const titleId = useId()
  const total = slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0)
  const shapes = useMemo(
    () =>
      pieGeometry({
        values: slices.map(({ value }) => value),
        radius,
        gap,
        cornerRadius,
        tipRadius,
        startAngle,
        labelInset: 13.5
      }),
    [slices, radius, gap, cornerRadius, tipRadius, startAngle]
  )
  const ranks = useMemo(() => {
    const order = slices
      .map((slice, index) => ({ index, value: slice.value }))
      .toSorted((a, b) => b.value - a.value)
    const byIndex = new Map(order.map((item, rank) => [item.index, rank]))
    return slices.map((_, index) => byIndex.get(index) ?? 0)
  }, [slices])
  const size = (radius + lift + 2) * 2
  const center = size / 2

  return (
    <section
      className={['pc-pie', className].filter(Boolean).join(' ')}
      style={style}
      aria-labelledby={title ? titleId : undefined}
      data-hover={active !== null || undefined}
    >
      <Style id='base' css={baseCss} />
      <Style id='exploded-pie' css={css} />
      {title ? (
        <h3 id={titleId} className='pc-pie-title'>
          {title}
        </h3>
      ) : null}
      <div className='pc-pie-body'>
        <svg
          className='pc-pie-svg'
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden='true'
        >
          {slices.map((slice, index) => {
            const shape = shapes[index]
            if (!shape) return null
            const rank = ranks[index] ?? 0
            const on = slice.key === active
            const dark = rank < Math.max(1, slices.length - 1)
            const offset = on ? lift : 0
            return (
              <g
                key={slice.key}
                className='pc-pie-slice'
                data-active={on || undefined}
                style={{
                  transform: `translate(${center + shape.direction.x * offset}px,${center + shape.direction.y * offset}px)`
                }}
                onPointerEnter={() => setActive(slice.key)}
                onPointerLeave={() => setActive(null)}
              >
                <path d={shape.path} style={{ fill: shade(rank, slices.length) }} />
                <text
                  className={dark ? 'pc-pie-share pc-pie-share-light' : 'pc-pie-share'}
                  x={shape.direction.x * shape.labelRadius}
                  y={shape.direction.y * shape.labelRadius}
                >
                  {formatShare(total > 0 ? slice.value / total : 0)}
                </text>
              </g>
            )
          })}
        </svg>
        <ul className='pc-pie-legend'>
          {slices.map((slice, index) => (
            <li
              key={slice.key}
              className='pc-pie-row'
              tabIndex={0}
              data-active={slice.key === active || undefined}
              onPointerEnter={() => setActive(slice.key)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(slice.key)}
              onBlur={() => setActive(null)}
            >
              <span
                className='pc-pie-swatch'
                style={{ background: shade(ranks[index] ?? 0, slices.length) }}
              />
              <span className='pc-pie-name'>{slice.label}</span>
              <span className='pc-pie-value'>
                {formatShare(total > 0 ? slice.value / total : 0)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

const ease = '220ms cubic-bezier(.2,.7,.5,1)'

const css = `
.pc-pie{--_ink:var(--pc-ink,#0a0a0a);font-family:var(--pc-font-sans,inherit);color:var(--_ink);background:var(--pc-card,#fdfdfd);border:1px solid var(--pc-line,#ececec);border-radius:12px;padding:33px 32px 32px 31px;box-sizing:border-box;container-type:inline-size}
.pc-pie-title{margin:0;font-size:15px;font-weight:500;letter-spacing:-.01em}
.pc-pie-body{display:flex;align-items:center;gap:40.5px;margin-top:23px}
.pc-pie-svg{flex:none;display:block;overflow:visible}
.pc-pie-slice{transition:transform ${ease},opacity ${ease};cursor:default}
.pc-pie-slice path{transition:fill ${ease}}
.pc-pie[data-hover] .pc-pie-slice:not([data-active]){opacity:var(--pc-pie-dim,.57)}
.pc-pie-share{font-size:11px;font-weight:600;text-anchor:middle;dominant-baseline:central;fill:var(--_ink);pointer-events:none}
.pc-pie-share-light{fill:var(--pc-pie-label-light,#fff)}
.pc-pie-legend{flex:1;margin-top:7.5px!important;max-width:319px;margin:0;padding:0;list-style:none}
.pc-pie-row{display:flex;align-items:center;gap:10px;height:33px;margin:0 0 7px;padding:0 8px 0 9px;border-radius:7px;font-size:13px;outline:none;transition:background-color ${ease}}
.pc-pie-row[data-active]{background:var(--pc-hover,#f2f2f2)}
.pc-pie-row:focus-visible{box-shadow:0 0 0 2px var(--pc-focus,#0a0a0a)}
.pc-pie-swatch{flex:none;width:10px;height:10px;border-radius:3px}
.pc-pie-name{flex:1}
.pc-pie-value{font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}
@container (max-width:480px){
.pc-pie-body{flex-direction:column;align-items:stretch;gap:20px}
.pc-pie-svg{align-self:center;width:100%;max-width:fit-content;height:auto}
.pc-pie-legend{max-width:none}
}
`
