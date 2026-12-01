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
  // May 7: the 90-day readout of Aug 5 compares against it, and the recording shows 34.
  if (index === SPAN - 91) return 34
  const fromEnd = SPAN - index
  return fromEnd <= lastSixtyLeads.length
    ? (lastSixtyLeads[lastSixtyLeads.length - fromEnd] ?? 0)
    : Math.round(24 + index * 0.06 + noise(index) * 14)
})

/** The other metrics of Jun 7 – Aug 5, read off the recording the same way. */
const lastSixtyVisitors = [
  2115, 2338, 2937, 3149, 3407, 2937, 3149, 2632, 2115, 2761, 3407, 3536, 3278, 3536, 2115, 2115,
  2937, 2937, 3278, 3055, 3407, 2455, 2867, 3278, 2937, 2937, 3536, 3278, 2338, 2579, 3055, 3055,
  3290, 3290, 3524, 2232, 2232, 3407, 3407, 3524, 3642, 3524, 2467, 2585, 3172, 3759, 3642, 3642,
  3407, 2350, 2232, 3407, 3172, 3407, 3407, 3759, 2467, 2702, 3877, 3407
]
const lastSixtyConversion = [
  0.01304, 0.01131, 0.01055, 0.01131, 0.01304, 0.01131, 0.01131, 0.01055, 0.01304, 0.01264, 0.01223,
  0.01223, 0.0127, 0.01177, 0.01304, 0.01131, 0.01177, 0.01131, 0.01097, 0.01097, 0.01304, 0.01223,
  0.0127, 0.01223, 0.01177, 0.01346, 0.01177, 0.01177, 0.01131, 0.0132, 0.0135, 0.01181, 0.01223,
  0.01223, 0.01181, 0.0135, 0.0135, 0.01097, 0.01266, 0.01266, 0.01266, 0.01139, 0.01223, 0.01266,
  0.0135, 0.01223, 0.01139, 0.01139, 0.01266, 0.01181, 0.01223, 0.01308, 0.01139, 0.01223, 0.01223,
  0.01392, 0.0135, 0.01266, 0.01181, 0.0135
]
const lastSixtyCost = [
  21.14, 23.75, 25.17, 22.01, 22.88, 22.88, 25.17, 25.17, 24.77, 24.38, 21.14, 22.01, 19.72, 21.14,
  17.99, 23.75, 23.75, 25.17, 22.88, 26.03, 20.51, 22.01, 23.19, 24.38, 23.75, 18.85, 24.38, 23.75,
  25.17, 20.56, 22.09, 25.24, 22.88, 22.09, 23.67, 22.09, 22.09, 22.88, 22.09, 20.51, 22.88, 26.03,
  19.72, 19.72, 21.3, 20.51, 25.24, 25.24, 22.09, 22.09, 21.3, 22.88, 23.67, 19.72, 22.88, 18.14,
  18.93, 21.3, 22.09, 21.3
]

/** Each series: the days read off the recording, and generated ones before them. */
const withRecording = (lastSixty: number[], older: (index: number) => number): number[] =>
  days.map((_, index) => {
    const fromEnd = SPAN - index
    return fromEnd <= lastSixty.length ? (lastSixty[lastSixty.length - fromEnd] ?? 0) : older(index)
  })

const conversion = withRecording(
  lastSixtyConversion,
  (index) => 0.0105 + noise(index + 500) * 0.0035
)
const costPerLead = withRecording(lastSixtyCost, (index) => 20 + noise(index + 900) * 6)
const visitors = withRecording(lastSixtyVisitors, (index) =>
  Math.round((leads[index] ?? 0) / (conversion[index] ?? 1))
)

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
