import type { ReactNode } from 'react'

import { useState } from 'react'

import { DotMatrixChart, type DotMatrixMetric } from '../src/dot-matrix-chart'
import { ExplodedPie } from '../src/exploded-pie'
import { RankedDotTable } from '../src/ranked-dot-table'

import { ranges } from './marketing-data'

/** The panel's case: cards about 310 px wide, eight KPIs (two without a previous period) and long names. */
const renamed = (metric: DotMatrixMetric, suffix: string): DotMatrixMetric => ({
  ...metric,
  id: `${metric.id}-${suffix}`,
  label: `${metric.label} ${suffix}`
})

const withoutPrevious = ({
  previousTotal: _total,
  previousValues: _values,
  ...metric
}: DotMatrixMetric): DotMatrixMetric => metric

const range = ranges[1]
const metrics = range
  ? [
      ...range.metrics,
      ...range.metrics.map((metric) => renamed(metric, '2')),
      ...range.metrics.slice(0, 2).map((metric) => renamed(withoutPrevious(metric), 'new'))
    ]
  : []

/** A year of days, for the panel's longest range. */
const yearDates = Array.from({ length: 365 }, (_, index) =>
  new Date(Date.UTC(2024, 7, 6) + index * 86_400_000).toISOString().slice(0, 10)
)
const wave = (index: number, base: number): number =>
  Math.round(base + Math.sin(index / 9) * base * 0.2 + ((index * 37) % 11))
const yearMetric = (id: string, label: string, base: number): DotMatrixMetric => ({
  id,
  label,
  unit: id,
  total: yearDates.reduce((sum, _, index) => sum + wave(index, base), 0),
  previousTotal: yearDates.reduce((sum, _, index) => sum + wave(index + 40, base * 0.9), 0),
  values: yearDates.map((_, index) => wave(index, base)),
  previousValues: yearDates.map((_, index) => wave(index + 40, base * 0.9))
})
const yearMetrics = [
  yearMetric('clicks', 'Clicks', 120),
  yearMetric('impressions', 'Impressions', 3000),
  yearMetric('sessions', 'Sessions', 400),
  yearMetric('leads', 'Leads', 40)
]

const yearRanges = [
  { id: '30d', label: '30D' },
  { id: '365d', label: '365D' }
]

const lastDays = (
  { previousValues, ...metric }: DotMatrixMetric,
  count: number
): DotMatrixMetric => ({
  ...metric,
  values: metric.values.slice(-count),
  ...(previousValues ? { previousValues: previousValues.slice(-count) } : {})
})

const monthMetrics = yearMetrics.map((metric) => lastDays(metric, 30))

export function Year(): ReactNode {
  const [rangeId, setRangeId] = useState('365d')
  const year = rangeId === '365d'
  return (
    <div className='demo-narrow'>
      <DotMatrixChart
        range={{ options: yearRanges, value: rangeId, onChange: setRangeId }}
        metrics={year ? yearMetrics : monthMetrics}
        dates={year ? yearDates : yearDates.slice(-30)}
      />
    </div>
  )
}

const queries = [
  { name: 'alimento para perros precio', clicks: 1611, impressions: 40_210, ctr: '4,0%' },
  { name: 'alimento para perros', clicks: 752, impressions: 31_877, ctr: '2,4%' },
  { name: 'alimento para perros cerca', clicks: 481, impressions: 12_090, ctr: '4,0%' },
  { name: '/blog/guia-para-elegir-alimento', clicks: 177, impressions: 9_310, ctr: '1,9%' }
]

const number = new Intl.NumberFormat('es-AR')

export function Narrow(): ReactNode {
  return (
    <div className='demo-narrow'>
      {range ? <DotMatrixChart metrics={metrics} dates={range.dates} /> : null}
      <RankedDotTable
        title='Consultas principales'
        nameLabel='Consulta'
        rows={queries}
        rowKey={(row) => row.name}
        rowName={(row) => row.name}
        columns={[
          { id: 'clicks', label: 'Clics', value: (row) => number.format(row.clicks) },
          {
            id: 'impressions',
            label: 'Impresiones',
            value: (row) => number.format(row.impressions)
          },
          { id: 'ctr', label: 'CTR', value: (row) => row.ctr }
        ]}
        rankings={[{ id: 'clicks', label: 'Clics', column: 'clicks', score: (row) => row.clicks }]}
      />
      <RankedDotTable
        className='demo-narrow-wide'
        title='Consultas principales, tarjeta del panel a 1440'
        nameLabel='Consulta'
        rows={queries}
        rowKey={(row) => row.name}
        rowName={(row) => row.name}
        columns={[{ id: 'clicks', label: 'Clics', value: (row) => number.format(row.clicks) }]}
        rankings={[{ id: 'clicks', label: 'Clics', column: 'clicks', score: (row) => row.clicks }]}
      />
      <ExplodedPie
        title='Sesiones por canal'
        slices={[
          { key: 'organic', label: 'Organic Search', value: 32 },
          { key: 'paid-social', label: 'Paid Social', value: 20 },
          { key: 'direct', label: 'Direct', value: 17 },
          { key: 'paid-search', label: 'Paid Search', value: 8 },
          { key: 'organic-social', label: 'Organic Social', value: 10 },
          { key: 'referral', label: 'Referral', value: 6 },
          { key: 'email', label: 'Email', value: 4 },
          { key: 'unassigned', label: 'Unassigned', value: 3 }
        ]}
      />
    </div>
  )
}
