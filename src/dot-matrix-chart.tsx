'use client'

import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'

import { useId, useMemo, useState } from 'react'

import { baseCss, Style } from './base-style'
import { backgroundPath, barPath, dotGrid, rowsFor, stepPoints } from './dot-grid'
import { useWidth } from './use-width'

export interface DotMatrixMetric {
  id: string
  /** Tab label, such as "Leads". */
  label: string
  /** Word after a value in the headline and the readout, such as "leads". */
  unit: string
  /** Total of the current period, shown in the tab and the headline. */
  total: number
  /** Total of the previous period. */
  previousTotal: number
  /** One value per day of `dates`. */
  values: readonly number[]
  /** The previous period, aligned day by day with `values`. */
  previousValues: readonly number[]
  format?: (value: number) => string
  /** A drop is good news, as with a cost: it shows in green. */
  lowerIsBetter?: boolean
}

export interface DotMatrixAnnotation {
  /** Day of the annotation, as `YYYY-MM-DD`. */
  date: string
  label: string
}

export interface DotMatrixRange {
  options: readonly { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
}

export interface DotMatrixChartProps {
  metrics: readonly DotMatrixMetric[]
  /** Days of the current period, as `YYYY-MM-DD`. */
  dates: readonly string[]
  /** Controlled metric id. */
  metric?: string
  defaultMetric?: string
  onMetricChange?: (metric: string) => void
  annotations?: readonly DotMatrixAnnotation[]
  /** Breadcrumb trail; the last item is the current page. */
  breadcrumb?: readonly string[]
  /** Compared period, such as "Jun 7 – Jul 6". */
  comparison?: string
  /** Range pills, such as 7D, 30D and 90D. */
  range?: DotMatrixRange
  /** Extra controls at the right of the header, such as export or alerts buttons. */
  toolbar?: ReactNode
  /** Legend labels. */
  legend?: { current: string; previous: string }
  locale?: string
  /** Height of the dot grid in pixels. */
  height?: number
  /** Distance between dots in pixels. */
  pitch?: number
  className?: string
  style?: CSSProperties
}

const DAY = 86_400_000

const parseDay = (day: string): Date => new Date(`${day}T00:00:00Z`)

const percent = (value: number, base: number): number => (base === 0 ? 0 : (value - base) / base)

function change(
  value: number,
  base: number,
  lowerIsBetter = false
): { text: string; good: boolean } {
  const ratio = percent(value, base)
  const sign = ratio > 0 ? '+' : ratio < 0 ? '-' : ''
  return {
    text: `${sign}${Math.abs(ratio * 100).toFixed(1)}%`,
    good: lowerIsBetter ? ratio <= 0 : ratio >= 0
  }
}

/** Five axis labels spread over the period, the first and last against the edges. */
const axisDays = (count: number): number[] => [
  ...new Set([0, 1, 2, 3, 4].map((step) => Math.round((step * (count - 1)) / 4)))
]

export function DotMatrixChart(props: DotMatrixChartProps): ReactNode {
  const {
    metrics,
    dates,
    annotations = [],
    breadcrumb,
    comparison,
    range,
    toolbar,
    legend = { current: 'This period', previous: 'Previous' },
    locale = 'en-US',
    height = 185,
    pitch = 5,
    className,
    style
  } = props
  const [ownMetric, setOwnMetric] = useState(props.defaultMetric ?? metrics[0]?.id ?? '')
  const metricId = props.metric ?? ownMetric
  const metric = metrics.find(({ id }) => id === metricId) ?? metrics[0]
  const [plotRef, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const tableId = useId()

  const formats = useMemo(() => {
    const number = new Intl.NumberFormat(locale)
    const day = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })
    const weekday = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC'
    })
    return {
      number: (value: number) => number.format(value),
      day: (date: string) => day.format(parseDay(date)),
      weekday: (date: string) => weekday.format(parseDay(date))
    }
  }, [locale])
  const format = metric?.format ?? formats.number

  const bars = dates.length
  const grid = useMemo(
    () => (width > 0 && bars > 0 ? dotGrid(width, height, pitch, bars) : null),
    [width, height, pitch, bars]
  )
  const background = useMemo(() => (grid ? backgroundPath(grid) : ''), [grid])
  const max = useMemo(
    () => Math.max(0, ...(metric?.values ?? []), ...(metric?.previousValues ?? [])) * 1.1,
    [metric]
  )
  const shapes = useMemo(() => {
    if (!grid || !metric) return null
    return {
      bars: metric.values.map((value, bar) => barPath(grid, bar, rowsFor(value, max, grid.rows))),
      previous: stepPoints(
        grid,
        metric.previousValues.map((value) => rowsFor(value, max, grid.rows))
      )
    }
  }, [grid, metric, max])

  const selectMetric = (id: string): void => {
    if (props.metric === undefined) setOwnMetric(id)
    props.onMetricChange?.(id)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!grid) return
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    const column = Math.floor(x / grid.pitchX)
    const bar = grid.starts.findIndex(
      (start, index) => column < (grid.starts[index + 1] ?? 0) && column >= start
    )
    if (bar >= 0 && bar < bars && bar !== active) setActive(bar)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const last = bars - 1
    const keys: Record<string, number> = {
      ArrowRight: Math.min(last, (active ?? last) + 1),
      ArrowLeft: Math.max(0, (active ?? last) - 1),
      Home: 0,
      End: last
    }
    const next = keys[event.key]
    if (next === undefined) {
      if (event.key === 'Escape') setActive(null)
      return
    }
    event.preventDefault()
    setActive(next)
  }

  const shown = active ?? bars - 1
  const shownDate = dates[shown]
  const shownValue = metric?.values[shown] ?? 0
  const shownPrevious = metric?.previousValues[shown] ?? 0
  const dayChange = change(shownValue, shownPrevious, metric?.lowerIsBetter)
  const total = metric ? change(metric.total, metric.previousTotal, metric.lowerIsBetter) : null
  const first = dates[0]
  const last = dates[bars - 1]
  const activeIndex = metrics.findIndex(({ id }) => id === metric?.id)

  return (
    <section className={['pc-dmc', className].filter(Boolean).join(' ')} style={style}>
      <Style id='base' css={baseCss} />
      <Style id='dot-matrix-chart' css={css} />
      {breadcrumb || range || toolbar ? (
        <header className='pc-dmc-bar'>
          <p className='pc-dmc-crumbs'>
            {breadcrumb?.map((crumb, index) => (
              <span
                key={crumb}
                className='pc-dmc-crumb'
                aria-current={index === breadcrumb.length - 1 ? 'page' : undefined}
              >
                {crumb}
              </span>
            ))}
            {comparison ? <span className='pc-dmc-versus'>vs {comparison}</span> : null}
          </p>
          {range ? (
            <div className='pc-dmc-pills' role='group' aria-label='Range'>
              {range.options.map((option) => (
                <button
                  key={option.id}
                  type='button'
                  className='pc-dmc-pill'
                  aria-pressed={option.id === range.value}
                  onClick={() => range.onChange(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
          {toolbar}
        </header>
      ) : null}
      <div className='pc-dmc-content'>
        {first && last ? (
          <p className='pc-dmc-period'>
            {formats.day(first)} – {formats.day(last)} ·{' '}
            {Math.round((parseDay(last).getTime() - parseDay(first).getTime()) / DAY) + 1} days
          </p>
        ) : null}
        {metric && total ? (
          <h2 className='pc-dmc-headline'>
            {format(metric.total)} {metric.unit},{' '}
            <span className={total.good ? 'pc-dmc-good' : 'pc-dmc-bad'}>
              {percent(metric.total, metric.previousTotal) >= 0 ? 'up' : 'down'}{' '}
              {total.text.replace(/^[+-]/, '')}
            </span>{' '}
            <span className='pc-dmc-soft'>{`on the previous ${bars} days.`}</span>
          </h2>
        ) : null}
        <div className='pc-dmc-tabs' role='tablist' aria-label='Metric'>
          {metrics.map((item) => {
            const delta = change(item.total, item.previousTotal, item.lowerIsBetter)
            const itemFormat = item.format ?? formats.number
            return (
              <button
                key={item.id}
                type='button'
                role='tab'
                className='pc-dmc-tab'
                aria-selected={item.id === metric?.id}
                onClick={() => selectMetric(item.id)}
              >
                <span className='pc-dmc-tab-label'>{item.label}</span>
                <span className='pc-dmc-tab-value'>{itemFormat(item.total)}</span>
                <span className='pc-dmc-tab-delta'>
                  <span className={delta.good ? 'pc-dmc-good' : 'pc-dmc-bad'}>{delta.text}</span>{' '}
                  from {itemFormat(item.previousTotal)}
                </span>
              </button>
            )
          })}
          <span
            className='pc-dmc-indicator'
            aria-hidden='true'
            style={{
              width: `${100 / Math.max(1, metrics.length)}%`,
              transform: `translateX(${Math.max(0, activeIndex) * 100}%)`
            }}
          />
        </div>
        <div className='pc-dmc-readout'>
          <p className='pc-dmc-reading' aria-live='polite'>
            {shownDate ? <span className='pc-dmc-ink'>{formats.weekday(shownDate)}</span> : null}
            <span>
              <span className='pc-dmc-ink'>{format(shownValue)}</span> {metric?.unit}
            </span>
            <span>prev {format(shownPrevious)}</span>
            <span className={dayChange.good ? 'pc-dmc-good' : 'pc-dmc-bad'}>{dayChange.text}</span>
          </p>
          <ul className='pc-dmc-legend' aria-hidden='true'>
            <li className='pc-dmc-legend-current'>{legend.current}</li>
            <li className='pc-dmc-legend-previous'>{legend.previous}</li>
          </ul>
        </div>
        <div
          ref={plotRef}
          className='pc-dmc-plot'
          style={{ height }}
          tabIndex={0}
          role='group'
          aria-label={`${metric?.label ?? ''} by day. Use the arrow keys to read each day.`}
          aria-describedby={tableId}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {grid && shapes ? (
            <svg
              className='pc-dmc-svg'
              width={width}
              height={height}
              aria-hidden='true'
              data-hover={active !== null || undefined}
            >
              <path className='pc-dmc-empty' d={background} />
              {shapes.bars.map((path, bar) => (
                <path
                  key={dates[bar] ?? bar}
                  className='pc-dmc-bar-dots'
                  data-active={bar === active || undefined}
                  d={path}
                />
              ))}
              <polyline className='pc-dmc-previous' points={shapes.previous} />
            </svg>
          ) : null}
          {grid
            ? annotations.map((annotation) => {
                const bar = dates.indexOf(annotation.date)
                if (bar < 0) return null
                const start = grid.starts[bar] ?? 0
                const end = (grid.starts[bar + 1] ?? start) - 1
                return (
                  <span
                    key={annotation.date}
                    className='pc-dmc-note'
                    style={{
                      transform: `translateX(${Math.round(((start + end) / 2) * grid.pitchX)}px)`
                    }}
                  >
                    {annotation.label}
                  </span>
                )
              })
            : null}
        </div>
        <ol className='pc-dmc-axis' aria-hidden='true'>
          {grid
            ? axisDays(bars).map((bar, index, list) => {
                const date = dates[bar]
                const start = grid.starts[bar] ?? 0
                const end = (grid.starts[bar + 1] ?? start) - 1
                const edge = index === 0 ? 'start' : index === list.length - 1 ? 'end' : undefined
                return date ? (
                  <li
                    key={date}
                    data-edge={edge}
                    style={edge ? undefined : { left: ((start + end) / 2) * grid.pitchX }}
                  >
                    {formats.day(date)}
                  </li>
                ) : null
              })
            : null}
        </ol>
        <table id={tableId} className='pc-sr-only'>
          <caption>{metric?.label} by day</caption>
          <thead>
            <tr>
              <th scope='col'>Day</th>
              <th scope='col'>{legend.current}</th>
              <th scope='col'>{legend.previous}</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((date, bar) => (
              <tr key={date}>
                <th scope='row'>{formats.weekday(date)}</th>
                <td>{format(metric?.values[bar] ?? 0)}</td>
                <td>{format(metric?.previousValues[bar] ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const css = `
.pc-dmc{--_ink:var(--pc-ink,#0a0a0a);--_muted:var(--pc-muted,#656565);--_line:var(--pc-line,#ebebed);--_mono:var(--pc-font-mono,ui-monospace,monospace);
  font-family:var(--pc-font-sans,inherit);color:var(--_ink);background:var(--pc-dmc-page,#f7f7f7);box-sizing:border-box}
.pc-dmc *,.pc-dmc *::before,.pc-dmc *::after{box-sizing:border-box}
.pc-dmc-bar{display:flex;align-items:center;gap:13px;height:59px;padding:0 22px;border-bottom:1px solid var(--_line)}
.pc-dmc-crumbs{display:flex;align-items:center;margin:0 auto 0 0;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted);white-space:nowrap}
.pc-dmc-crumb+.pc-dmc-crumb::before{content:"/";margin:0 .6em}
.pc-dmc-crumb[aria-current="page"]{color:var(--_ink)}
.pc-dmc-versus::before{content:"·";margin:0 .6em}
.pc-dmc-pills{display:flex;gap:2px}
.pc-dmc-pill{height:22px;padding:0 6px;border:0;border-radius:5px;background:transparent;font:400 9px/1 var(--_mono);letter-spacing:.06em;color:var(--_muted);cursor:pointer;transition:background-color 120ms,color 120ms}
.pc-dmc-pill:hover{color:var(--_ink)}
.pc-dmc-pill[aria-pressed="true"]{background:var(--_ink);color:var(--pc-on-ink,#fff)}
.pc-dmc-content{padding:18px 22px 0}
.pc-dmc-period{margin:0;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-headline{max-width:270px;margin:13px 0 0;font-size:26px;font-weight:500;line-height:30px;letter-spacing:-.02em}
.pc-dmc-soft{color:var(--pc-dmc-soft,#5a5a5b)}
.pc-dmc-good{color:var(--pc-good,#15803d)}
.pc-dmc-bad{color:var(--pc-bad,#dc2626)}
.pc-dmc-tabs{position:relative;display:grid;grid-auto-columns:1fr;grid-auto-flow:column;margin-top:20px;border-top:1px solid var(--_line)}
.pc-dmc-tab{display:grid;gap:0;justify-items:start;padding:14px 17px 16px;border:0;border-left:1px solid var(--_line);background:none;font:inherit;color:var(--_muted);text-align:left;cursor:pointer}
.pc-dmc-tab:first-child{padding-left:0;border-left:0}
.pc-dmc-tab[aria-selected="true"]{color:var(--_ink)}
.pc-dmc-tab:focus-visible,.pc-dmc-pill:focus-visible,.pc-dmc-plot:focus-visible{outline:2px solid var(--pc-focus,#0a0a0a);outline-offset:2px}
.pc-dmc-tab-label{font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase}
.pc-dmc-tab-value{margin-top:6px;font-size:21px;line-height:26px;letter-spacing:-.02em;transition:color 160ms}
.pc-dmc-tab-delta{margin-top:7px;font:400 9px/1 var(--_mono);letter-spacing:.03em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-indicator{position:absolute;left:0;top:-1px;height:2px;background:var(--_ink);transition:transform 160ms cubic-bezier(.25,.9,.4,1);pointer-events:none}
.pc-dmc-readout{display:flex;align-items:center;justify-content:space-between;margin-top:19.7px;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-reading{display:flex;gap:12px;margin:0;white-space:nowrap}
.pc-dmc-ink{color:var(--_ink)}
.pc-dmc-legend{display:flex;gap:10px;margin:0;padding:0;list-style:none}
.pc-dmc-legend li{display:flex;align-items:center;gap:5px}
.pc-dmc-legend-current::before{content:"";width:3px;height:3px;border-radius:50%;background:var(--_ink)}
.pc-dmc-legend-previous::before{content:"";width:8px;border-top:1px dashed var(--pc-dmc-previous,#8f8f8f);transform:translateY(-3px)}
.pc-dmc-plot{position:relative;margin-top:12.3px;cursor:crosshair;outline:none;touch-action:pan-y}
.pc-dmc-svg{display:block;overflow:visible}
.pc-dmc-empty{fill:none;stroke:var(--pc-dmc-empty,#d9d9dc);stroke-width:2.6px;stroke-linecap:round}
.pc-dmc-bar-dots{fill:none;stroke:var(--pc-dmc-dot,var(--_ink));stroke-width:2.6px;stroke-linecap:round;transition:stroke 150ms cubic-bezier(.4,.9,.3,1)}
.pc-dmc-svg[data-hover] .pc-dmc-bar-dots{stroke:var(--pc-dmc-dot-dim,#999)}
.pc-dmc-svg[data-hover] .pc-dmc-bar-dots[data-active]{stroke:var(--pc-dmc-dot,var(--_ink));stroke-width:3px;transition:none}
.pc-dmc-previous{fill:none;stroke:var(--pc-dmc-previous,#8f8f8f);stroke-width:1px;stroke-dasharray:2.5 2;vector-effect:non-scaling-stroke}
.pc-dmc-note{position:absolute;left:0;top:0;height:100%;border-left:1px dashed var(--pc-dmc-note,#6a6a6a);padding-left:4px;font:400 8.5px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;pointer-events:none}
.pc-dmc-axis{position:relative;height:30px;margin:0;padding:0;list-style:none;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-axis li{position:absolute;top:10px;width:0;display:flex;justify-content:center;white-space:nowrap}
.pc-dmc-axis li[data-edge="start"]{left:0;width:auto}
.pc-dmc-axis li[data-edge="end"]{right:0;width:auto}
`
