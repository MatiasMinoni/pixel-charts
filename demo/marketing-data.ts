import type { DotMatrixMetric } from '../src/dot-matrix-chart'

/**
 * Sample data of the reference recording. The leads of Jun 7 – Aug 5 are read off its bars, so
 * every range, readout and total matches it; the older days only fill the 90-day view.
 */
const lastSixtyLeads = [
  26, 27, 31, 36, 42, 34, 37, 27, 28, 34, 42, 42, 41, 43, 27, 26, 36, 34, 37, 33, 47, 31, 33, 42,
  36, 40, 42, 39, 27, 34, 41, 37, 40, 40, 41, 31, 30, 37, 43, 45, 47, 39, 31, 34, 43, 47, 42, 42,
  44, 28, 28, 44, 36, 42, 42, 53, 34, 34, 47, 46
]

const END = Date.UTC(2025, 7, 5)
const DAY = 86_400_000
const SPAN = 180

/** Small deterministic noise, so the demo looks the same on every load. */
function noise(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43_758.5453
  return value - Math.floor(value)
}

const days = Array.from({ length: SPAN }, (_, index) =>
  new Date(END - (SPAN - 1 - index) * DAY).toISOString().slice(0, 10)
)

const leads = days.map((_, index) => {
  const fromEnd = SPAN - index
  return fromEnd <= lastSixtyLeads.length
    ? (lastSixtyLeads[lastSixtyLeads.length - fromEnd] ?? 0)
    : Math.round(24 + index * 0.06 + noise(index) * 14)
})

/** Conversion rate per day; the last day and its comparison day match the recording. */
const conversion = days.map((_, index) => {
  if (index === SPAN - 1) return 46 / 3407
  if (index === SPAN - 31) return 34 / 2579
  return 0.0105 + index * 0.000_012 + noise(index + 500) * 0.0035
})

const costPerLead = days.map((_, index) => {
  if (index === SPAN - 1) return 21.3
  if (index === SPAN - 31) return 20.56
  return 19.5 + noise(index + 900) * 5 - index * 0.004
})

const visitors = leads.map((value, index) => Math.round(value / (conversion[index] ?? 1)))

export interface RangeData {
  id: string
  label: string
  comparison: string
  dates: string[]
  metrics: DotMatrixMetric[]
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const share = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2 })

function range(
  id: string,
  comparison: string,
  totals: { visitors: number[]; leads: number[]; conversion: number[]; cost: number[] }
): RangeData {
  const length = Number.parseInt(id, 10)
  const current = <T>(series: T[]): T[] => series.slice(SPAN - length)
  const previous = (series: number[]): number[] => series.slice(SPAN - 2 * length, SPAN - length)
  const metric = (
    key: string,
    label: string,
    unit: string,
    series: number[],
    [total, previousTotal]: number[],
    extra: Partial<DotMatrixMetric> = {}
  ): DotMatrixMetric => ({
    id: key,
    label,
    unit,
    total: total ?? 0,
    previousTotal: previousTotal ?? 0,
    values: current(series),
    previousValues: previous(series),
    ...extra
  })
  return {
    id,
    label: id.toUpperCase(),
    comparison,
    dates: current(days),
    metrics: [
      metric('visitors', 'Visitors', 'visitors', visitors, totals.visitors),
      metric('leads', 'Leads', 'leads', leads, totals.leads),
      metric('conversion', 'Conversion', 'conversion', conversion, totals.conversion, {
        format: (value) => share.format(value)
      }),
      metric('cost', 'Cost per lead', 'cost per lead', costPerLead, totals.cost, {
        format: (value) => currency.format(value),
        lowerIsBetter: true
      })
    ]
  }
}

export const ranges: RangeData[] = [
  range('7d', 'Jul 23 – Jul 29', {
    visitors: [23_051, 21_932],
    leads: [298, 264],
    conversion: [0.01289, 0.012],
    cost: [20.38, 23]
  }),
  range('30d', 'Jun 7 – Jul 6', {
    visitors: [95_187, 87_889],
    leads: [1188, 1054],
    conversion: [0.01248, 0.01199],
    cost: [21.82, 22.46]
  }),
  range('90d', 'Feb 7 – May 7', {
    visitors: [269_736, 230_741],
    leads: [3246, 2558],
    conversion: [0.012055, 0.0111],
    cost: [22.55, 24.43]
  })
]

export const annotations: { date: string; label: string }[] = [
  { date: '2025-06-18', label: 'Q2 webinar' },
  { date: '2025-07-14', label: 'Summer sale' },
  { date: '2025-07-28', label: 'Q3 founders' }
]
