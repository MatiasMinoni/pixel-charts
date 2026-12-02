import type { CSSProperties, ReactNode } from 'react'

import { baseCss, Style } from './base-style'

export interface StatCardChange {
  /** Already formatted, such as "+0,94". */
  value: string
  /** Text after the value, such as "last year". */
  label?: string
  direction: 'up' | 'down'
  /** A drop is good news, as with a cost or an average position: it shows in green. */
  lowerIsBetter?: boolean
}

/** Screen-reader words before the change, in English by default. */
export interface StatCardLabels {
  up: string
  down: string
}

export const statCardLabels: StatCardLabels = { up: 'Up', down: 'Down' }

export interface StatCardProps {
  label: string
  /** Already formatted, such as "$20,320". */
  value: string
  /** Small text after the value, such as "Orders". It is cut with an ellipsis when it does not fit. */
  unit?: string
  /** Bars of the small chart, oldest first. The highest one is drawn dark. */
  trend?: readonly number[]
  change?: StatCardChange
  labels?: StatCardLabels
  className?: string
  style?: CSSProperties
}

const BAR = 2
const PITCH = 4.5
const SPARK_HEIGHT = 27

/** Rounded bars as one path: each is a vertical stroke with round caps. */
function barsPath(trend: readonly number[], top: number, keep: (index: number) => boolean): string {
  const radius = BAR / 2
  return trend
    .map((bar, index) => {
      if (!keep(index)) return ''
      const height = top > 0 ? Math.max(BAR, (Math.max(0, bar) / top) * SPARK_HEIGHT) : BAR
      const x = index * PITCH + radius
      return `M${x} ${SPARK_HEIGHT - height + radius}V${SPARK_HEIGHT - radius}`
    })
    .join('')
}

export function StatCard(props: StatCardProps): ReactNode {
  const {
    label,
    value,
    unit,
    trend = [],
    change,
    labels = statCardLabels,
    className,
    style
  } = props
  const top = Math.max(0, ...trend)
  const peak = trend.indexOf(top)
  const sparkWidth = trend.length > 0 ? (trend.length - 1) * PITCH + BAR : 0

  return (
    <section className={['pc-stat', className].filter(Boolean).join(' ')} style={style}>
      <Style id='base' css={baseCss} />
      <Style id='stat-card' css={css} />
      <div className='pc-stat-card'>
        <h3 className='pc-stat-label'>{label}</h3>
        {trend.length > 0 ? (
          <svg
            className='pc-stat-spark'
            width={sparkWidth}
            height={SPARK_HEIGHT}
            viewBox={`0 0 ${sparkWidth} ${SPARK_HEIGHT}`}
            aria-hidden='true'
          >
            <path d={barsPath(trend, top, (index) => index !== peak)} />
            <path className='pc-stat-peak' d={barsPath(trend, top, (index) => index === peak)} />
          </svg>
        ) : null}
        <p className='pc-stat-value'>
          <span className='pc-stat-number'>{value}</span>
          {unit ? (
            <span className='pc-stat-unit' title={unit}>
              {unit}
            </span>
          ) : null}
        </p>
      </div>
      {change ? (
        <p
          className='pc-stat-foot'
          data-direction={change.direction}
          data-bad={(change.direction === 'down') !== Boolean(change.lowerIsBetter) || undefined}
        >
          <span className='pc-stat-arrow' aria-hidden='true'>
            <svg width='8' height='8' viewBox='0 0 8 8'>
              <path d='M4 7.25V.75M1 3.75l3-3 3 3' />
            </svg>
          </span>
          <span>
            <span className='pc-sr-only'>{`${change.direction === 'up' ? labels.up : labels.down} `}</span>
            <span className='pc-stat-change'>{change.value}</span>
            {change.label ? ` ${change.label}` : null}
          </span>
        </p>
      ) : null}
    </section>
  )
}

const css = `
.pc-stat{--_ink:var(--pc-ink,#0a0a0a);--_muted:var(--pc-muted,#737373);min-width:0;padding:3px 3px 0;border-radius:13px;background:var(--pc-stat-frame,#f7f7f7);box-sizing:border-box;font-family:var(--pc-font-sans,inherit);color:var(--_ink)}
.pc-stat-card{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:8px;align-items:start;padding:12.5px 13.5px 16px 13.5px;border:1px solid var(--pc-line,#ececec);border-radius:10px;background:var(--pc-card,#fff);box-shadow:0 1.5px 2px rgb(0 0 0/.04)}
.pc-stat-label{margin:0;font:500 9.5px/13.7px var(--pc-font-mono,ui-monospace,monospace);letter-spacing:.09em;text-transform:uppercase;color:var(--_muted)}
.pc-stat-spark{grid-column:2;grid-row:1/3;display:block}
.pc-stat-spark path{fill:none;stroke:var(--pc-stat-bar,#dcdcdc);stroke-width:2px;stroke-linecap:round}
.pc-stat-spark .pc-stat-peak{stroke:var(--_ink)}
.pc-stat-value{grid-column:1;display:flex;align-items:baseline;gap:5px;min-width:0;margin:10.3px 0 0;white-space:nowrap}
.pc-stat-number{font:700 16px/1 var(--pc-font-mono,ui-monospace,monospace);letter-spacing:.03em}
.pc-stat-unit{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:9px;color:var(--pc-stat-unit,#7d7d7d)}
.pc-stat-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;height:27.3px;margin:0;padding:1.7px 7px 0 6.5px;box-sizing:border-box;font-size:9.75px;color:var(--_muted);white-space:nowrap}
.pc-stat-arrow{flex:none;display:grid;place-items:center;width:15px;height:15px;border:1px solid var(--pc-line,#ececec);border-radius:50%;background:var(--pc-stat-arrow-bg,#f9f9fa);box-sizing:border-box}
.pc-stat-arrow path{fill:none;stroke:var(--pc-stat-arrow,#7a7a7a);stroke-width:1;stroke-linecap:round;stroke-linejoin:round}
.pc-stat-foot[data-direction="down"] .pc-stat-arrow svg{transform:rotate(180deg)}
.pc-stat-foot>span+span{min-width:0;margin-top:2px;overflow:hidden;text-overflow:ellipsis}
.pc-stat-change{font-weight:600;color:var(--pc-good,#3d7b44)}
.pc-stat-foot[data-bad] .pc-stat-change{color:var(--pc-bad,#b42318)}
`
