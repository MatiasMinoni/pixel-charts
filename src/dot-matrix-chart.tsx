'use client'

import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'

import { useId, useMemo, useState } from 'react'

import { baseCss, Style } from './base-style'
import {
  backgroundPath,
  barColumns,
  barPath,
  dayGroups,
  dotGrid,
  rowsFor,
  stepPoints
} from './dot-grid'
import { useWidth } from './use-width'

export interface DotMatrixMetric {
  id: string
  /** Tab label, such as "Leads". */
  label: string
  /** Word after a value in the headline and the readout, such as "leads". */
  unit: string
  /** Total of the current period, shown in the tab and the headline. */
  total: number
  /** Total of the previous period. Without it, the tab and the headline show no change. */
  previousTotal?: number
  /** One value per day of `dates`. */
  values: readonly number[]
  /** The previous period, aligned day by day with `values`. Without it, the chart shows no comparison. */
  previousValues?: readonly number[]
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

/** Every fixed string of the chart, to translate it. */
export interface DotMatrixLabels {
  /** Headline change, such as "up 12.7%". */
  change: (direction: 'up' | 'down', percent: string) => string
  /** End of the headline, such as "on the previous 30 days.". */
  previousDays: (days: number) => string
  /** Length of the period, such as "30 days". */
  days: (days: number) => string
  /** Before the compared period in the header, such as "vs". */
  versus: string
  /** Before the previous total in a tab, such as "from". */
  from: string
  /** Before the previous value in the readout, such as "prev". */
  prev: string
  /** Screen-reader name of the plot and caption of its table, such as "Leads by day". */
  byDay: (metric: string) => string
  /** Screen-reader hint after the plot's name. */
  keysHint: string
  /** Screen-reader names of the table's first column and of the range and metric groups. */
  day: string
  range: string
  metric: string
}

export const dotMatrixLabels: DotMatrixLabels = {
  change: (direction, percent) => `${direction} ${percent}`,
  previousDays: (days) => `on the previous ${days} days.`,
  days: (days) => `${days} days`,
  versus: 'vs',
  from: 'from',
  prev: 'prev',
  byDay: (metric) => `${metric} by day`,
  keysHint: 'Use the arrow keys to read each day.',
  day: 'Day',
  range: 'Range',
  metric: 'Metric'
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
  labels?: DotMatrixLabels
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
  formatChange: (ratio: number) => string,
  lowerIsBetter = false
): { text: string; good: boolean } {
  const ratio = percent(value, base)
  return { text: formatChange(ratio), good: lowerIsBetter ? ratio <= 0 : ratio >= 0 }
}

/** Mean of the days of one bar, so a bar of a week reads like a day. */
function average(series: readonly number[], start: number, end: number): number {
  let sum = 0
  for (let day = start; day < end; day += 1) sum += series[day] ?? 0
  return end > start ? sum / (end - start) : 0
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
    labels = dotMatrixLabels,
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
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
    const percentOptions: Intl.NumberFormatOptions = {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    }
    const signed = new Intl.NumberFormat(locale, { ...percentOptions, signDisplay: 'exceptZero' })
    const unsigned = new Intl.NumberFormat(locale, percentOptions)
    const day = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })
    const weekday = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC'
    })
    return {
      number: (value: number) => number.format(value),
      change: (ratio: number) => signed.format(ratio),
      share: (ratio: number) => unsigned.format(Math.abs(ratio)),
      day: (date: string) => day.format(parseDay(date)),
      weekday: (date: string) => weekday.format(parseDay(date))
    }
  }, [locale])
  const format = metric?.format ?? formats.number

  const days = dates.length
  // A long range on a narrow plot groups days into weeks, so every bar keeps a whole dot column.
  const columns = Math.floor(width / pitch)
  const groups = useMemo(() => dayGroups(days, columns > 0 ? columns : days), [days, columns])
  const bars = groups.length - 1
  const series = useMemo(() => {
    const perBar = (values: readonly number[]): number[] =>
      groups.slice(0, -1).map((start, bar) => average(values, start, groups[bar + 1] ?? start))
    return {
      values: perBar(metric?.values ?? []),
      previous: metric?.previousValues ? perBar(metric.previousValues) : null
    }
  }, [groups, metric])
  const grid = useMemo(
    () => (width > 0 && bars > 0 ? dotGrid(width, height, pitch, bars) : null),
    [width, height, pitch, bars]
  )
  const background = useMemo(() => (grid ? backgroundPath(grid) : ''), [grid])
  const max = useMemo(
    () => Math.max(0, ...series.values, ...(series.previous ?? [])) * 1.1,
    [series]
  )
  const shapes = useMemo(() => {
    if (!grid) return null
    return {
      bars: series.values.map((value, bar) => barPath(grid, bar, rowsFor(value, max, grid.rows))),
      previous: series.previous
        ? stepPoints(
            grid,
            series.previous.map((value) => rowsFor(value, max, grid.rows))
          )
        : null
    }
  }, [grid, series, max])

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

  // One weekday for a one-day bar, a `day – day` range for a week bar.
  const barLabel = (bar: number): string => {
    const start = dates[groups[bar] ?? 0]
    const end = dates[(groups[bar + 1] ?? 0) - 1]
    if (!start || !end) return ''
    return start === end ? formats.weekday(start) : `${formats.day(start)} – ${formats.day(end)}`
  }

  const shown = active ?? bars - 1
  const shownLabel = barLabel(shown)
  const shownValue = series.values[shown] ?? 0
  const shownPrevious = series.previous?.[shown]
  const dayChange =
    shownPrevious === undefined
      ? null
      : change(shownValue, shownPrevious, formats.change, metric?.lowerIsBetter)
  const previousTotal = metric?.previousTotal
  const total =
    metric && previousTotal !== undefined
      ? change(metric.total, previousTotal, formats.change, metric.lowerIsBetter)
      : null
  const first = dates[0]
  const last = dates[days - 1]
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
            {comparison ? (
              <span className='pc-dmc-versus'>
                {labels.versus} {comparison}
              </span>
            ) : null}
          </p>
          {range ? (
            <div className='pc-dmc-pills' role='group' aria-label={labels.range}>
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
            {labels.days(
              Math.round((parseDay(last).getTime() - parseDay(first).getTime()) / DAY) + 1
            )}
          </p>
        ) : null}
        {metric ? (
          <h2 className='pc-dmc-headline'>
            {format(metric.total)} {metric.unit}
            {total && previousTotal !== undefined ? (
              <>
                ,{' '}
                <span className={total.good ? 'pc-dmc-good' : 'pc-dmc-bad'}>
                  {labels.change(
                    percent(metric.total, previousTotal) >= 0 ? 'up' : 'down',
                    formats.share(percent(metric.total, previousTotal))
                  )}
                </span>{' '}
                <span className='pc-dmc-soft'>{labels.previousDays(days)}</span>
              </>
            ) : null}
          </h2>
        ) : null}
        <div className='pc-dmc-tabs' role='tablist' aria-label={labels.metric}>
          <span
            className='pc-dmc-indicator'
            aria-hidden='true'
            style={{ transform: `translateX(${Math.max(0, activeIndex) * 100}%)` }}
          />
          {metrics.map((item) => {
            const delta =
              item.previousTotal === undefined
                ? null
                : change(item.total, item.previousTotal, formats.change, item.lowerIsBetter)
            const itemFormat = item.format ?? formats.number
            return (
              <button
                key={item.id}
                type='button'
                role='tab'
                className='pc-dmc-tab'
                aria-selected={item.id === metric?.id}
                onClick={(event) => {
                  selectMetric(item.id)
                  event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                }}
              >
                <span className='pc-dmc-tab-label'>{item.label}</span>
                <span className='pc-dmc-tab-value'>{itemFormat(item.total)}</span>
                {delta && item.previousTotal !== undefined ? (
                  <span className='pc-dmc-tab-delta'>
                    <span className={delta.good ? 'pc-dmc-good' : 'pc-dmc-bad'}>{delta.text}</span>{' '}
                    {labels.from} {itemFormat(item.previousTotal)}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        <div className='pc-dmc-readout'>
          <p className='pc-dmc-reading' aria-live='polite'>
            {shownLabel ? <span className='pc-dmc-ink'>{shownLabel}</span> : null}
            <span>
              <span className='pc-dmc-ink'>{format(shownValue)}</span> {metric?.unit}
            </span>
            {dayChange && shownPrevious !== undefined ? (
              <>
                <span>
                  {labels.prev} {format(shownPrevious)}
                </span>
                <span className={dayChange.good ? 'pc-dmc-good' : 'pc-dmc-bad'}>
                  {dayChange.text}
                </span>
              </>
            ) : null}
          </p>
          <ul className='pc-dmc-legend' aria-hidden='true'>
            <li className='pc-dmc-legend-current'>{legend.current}</li>
            {metric?.previousValues ? (
              <li className='pc-dmc-legend-previous'>{legend.previous}</li>
            ) : null}
          </ul>
        </div>
        <div
          ref={plotRef}
          className='pc-dmc-plot'
          style={{ height }}
          tabIndex={0}
          role='group'
          aria-label={`${labels.byDay(metric?.label ?? '')}. ${labels.keysHint}`}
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
                  key={dates[groups[bar] ?? 0] ?? bar}
                  className='pc-dmc-bar-dots'
                  data-active={bar === active || undefined}
                  d={path}
                />
              ))}
              {shapes.previous === null ? null : (
                <polyline className='pc-dmc-previous' points={shapes.previous} />
              )}
            </svg>
          ) : null}
          {grid
            ? annotations.map((annotation) => {
                const day = dates.indexOf(annotation.date)
                const bar = groups.findIndex(
                  (start, index) => day < (groups[index + 1] ?? 0) && day >= start
                )
                if (day < 0 || bar < 0) return null
                const [start, end] = barColumns(grid, bar)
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
                const date = dates[groups[bar] ?? 0]
                const [start, end] = barColumns(grid, bar)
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
        {/* Tables ignore a 1 px height: the wrapper keeps it from adding scroll. */}
        <div className='pc-sr-only'>
          <table id={tableId}>
            <caption>{labels.byDay(metric?.label ?? '')}</caption>
            <thead>
              <tr>
                <th scope='col'>{labels.day}</th>
                <th scope='col'>{legend.current}</th>
                {metric?.previousValues ? <th scope='col'>{legend.previous}</th> : null}
              </tr>
            </thead>
            <tbody>
              {series.values.map((value, bar) => (
                <tr key={groups[bar]}>
                  <th scope='row'>{barLabel(bar)}</th>
                  <td>{format(value)}</td>
                  {series.previous ? <td>{format(series.previous[bar] ?? 0)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

// The headline keeps the recording's 26px from 361px of text up; below, it follows the width, so a
// line such as "contra los 28 días anteriores." stays whole down to a 320px card.
const css = `
.pc-dmc{--_ink:var(--pc-ink,#0a0a0a);--_muted:var(--pc-muted,#656565);--_line:var(--pc-line,#ebebed);--_mono:var(--pc-font-mono,ui-monospace,monospace);
  font-family:var(--pc-font-sans,inherit);color:var(--_ink);background:var(--pc-dmc-page,#f7f7f7);box-sizing:border-box;min-width:0}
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
.pc-dmc-content{container-type:inline-size;padding:18px 22px 0}
.pc-dmc-period{margin:0;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-headline{margin:13px 0 0;font-size:clamp(18px,7.2cqi,26px);font-weight:500;line-height:calc(30em / 26);letter-spacing:-.02em}
.pc-dmc-soft{color:var(--pc-dmc-soft,#5a5a5b)}
.pc-dmc-headline>.pc-dmc-good,.pc-dmc-headline>.pc-dmc-bad{white-space:nowrap}
.pc-dmc-headline>.pc-dmc-soft{display:block}
.pc-dmc-good{color:var(--pc-good,#15803d)}
.pc-dmc-bad{color:var(--pc-bad,#dc2626)}
.pc-dmc-tabs{display:grid;grid-template-rows:1px auto;grid-auto-columns:minmax(140px,1fr);margin-top:19px;padding-top:1px;overflow-x:auto;scrollbar-width:none;background:linear-gradient(var(--_line),var(--_line)) 0 1px/100% 1px no-repeat}
.pc-dmc-tabs::-webkit-scrollbar{display:none}
.pc-dmc-tab{grid-row:2;display:grid;gap:0;justify-items:start;padding:14px 17px 16px;border:0;border-left:1px solid var(--_line);background:none;font:inherit;color:var(--_muted);text-align:left;cursor:pointer}
.pc-dmc-tab:first-of-type{padding-left:0;border-left:0}
.pc-dmc-tab[aria-selected="true"]{color:var(--_ink)}
.pc-dmc-tab:focus-visible,.pc-dmc-pill:focus-visible,.pc-dmc-plot:focus-visible{outline:2px solid var(--pc-focus,#0a0a0a);outline-offset:2px}
.pc-dmc-tab-label{font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase}
.pc-dmc-tab-value{margin-top:6px;font-size:21px;line-height:26px;letter-spacing:-.02em;transition:color 160ms}
.pc-dmc-tab-delta{margin-top:7px;font:400 9px/1 var(--_mono);letter-spacing:.03em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-indicator{grid-row:1;grid-column:1;height:2px;margin-top:-1px;background:var(--_ink);transition:transform 160ms cubic-bezier(.25,.9,.4,1);pointer-events:none}
.pc-dmc-readout{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;margin-top:19.7px;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-reading{display:flex;gap:12px;margin:0;white-space:nowrap}
.pc-dmc-ink{color:var(--_ink)}
.pc-dmc-legend{display:flex;gap:10px;margin:0;padding:0;list-style:none}
.pc-dmc-legend li{display:flex;align-items:center;gap:5px}
.pc-dmc-legend-current::before{content:"";width:3px;height:3px;border-radius:50%;background:var(--_ink)}
.pc-dmc-legend-previous::before{content:"";width:8px;border-top:1px dashed var(--pc-dmc-previous,#8f8f8f);transform:translateY(-3px)}
.pc-dmc-plot{position:relative;margin-top:12.3px;cursor:crosshair;outline:none;touch-action:pan-y}
.pc-dmc-svg{display:block;overflow:visible}
.pc-dmc-empty{fill:none;stroke:var(--pc-dmc-empty,#d9d9dc);stroke-width:var(--pc-dmc-dot-size,2.6px);stroke-linecap:round}
.pc-dmc-bar-dots{fill:none;stroke:var(--pc-dmc-dot,var(--_ink));stroke-width:var(--pc-dmc-dot-size,2.6px);stroke-linecap:round;transition:stroke 150ms cubic-bezier(.4,.9,.3,1)}
.pc-dmc-svg[data-hover] .pc-dmc-bar-dots{stroke:var(--pc-dmc-dot-dim,#999)}
.pc-dmc-svg[data-hover] .pc-dmc-bar-dots[data-active]{stroke:var(--pc-dmc-dot,var(--_ink));stroke-width:calc(var(--pc-dmc-dot-size,2.6px) + .4px);transition:none}
.pc-dmc-previous{fill:none;stroke:var(--pc-dmc-previous,#8f8f8f);stroke-width:1px;stroke-dasharray:2.5 2;vector-effect:non-scaling-stroke}
.pc-dmc-note{position:absolute;left:0;top:0;height:100%;border-left:1px dashed var(--pc-dmc-note,#6a6a6a);padding-left:4px;font:400 8.5px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;pointer-events:none}
.pc-dmc-axis{position:relative;height:30px;margin:0;padding:0;list-style:none;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-dmc-axis li{position:absolute;top:10px;width:0;display:flex;justify-content:center;white-space:nowrap}
.pc-dmc-axis li[data-edge="start"]{left:0;width:auto}
.pc-dmc-axis li[data-edge="end"]{right:0;width:auto}
`
