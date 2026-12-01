import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CellBarChart } from './cell-bar-chart'
import { DotMatrixChart, dotMatrixLabels } from './dot-matrix-chart'
import { ExplodedPie } from './exploded-pie'
import { RankedDotTable } from './ranked-dot-table'
import { StatCard } from './stat-card'

// Server rendering has no DOM: every component must render its frame, styles and data table.
describe('server rendering', () => {
  it('renders CellBarChart with its hidden data table', () => {
    const html = renderToString(
      <CellBarChart
        title='Sales trend'
        series={[
          { key: 'new', label: 'New User' },
          { key: 'existing', label: 'Existing User' }
        ]}
        views={[
          {
            id: 'monthly',
            label: 'Monthly',
            periods: [{ label: 'JAN', title: 'Jan 2025', values: [8000, 4000] }]
          }
        ]}
        max={60_000}
        step={2000}
      />
    )
    expect(html).toContain('pixel-charts-cell-bar-chart')
    expect(html).toContain('<th scope="row">Jan 2025</th><td>8k</td><td>4k</td>')
  })

  it('renders DotMatrixChart with the last day in the readout', () => {
    const html = renderToString(
      <DotMatrixChart
        dates={['2025-08-04', '2025-08-05']}
        metrics={[
          {
            id: 'leads',
            label: 'Leads',
            unit: 'leads',
            total: 80,
            previousTotal: 64,
            values: [34, 46],
            previousValues: [30, 34]
          }
        ]}
      />
    )
    expect(html).toContain('Tue, Aug 5')
    expect(html).toContain('+35.3%')
    expect(html).toContain('on the previous 2 days.')
  })

  it('renders DotMatrixChart without a previous period and no comparison', () => {
    const html = renderToString(
      <DotMatrixChart
        dates={['2025-08-04', '2025-08-05']}
        metrics={[{ id: 'leads', label: 'Leads', unit: 'leads', total: 80, values: [34, 46] }]}
        labels={{ ...dotMatrixLabels, days: (days) => `${days} días` }}
      />
    )
    expect(html).toContain('2 días')
    const body = html.replaceAll(/<style[^>]*>[^<]*<\/style>/g, '')
    expect(body).not.toMatch(/\d\.\d%|from|prev|Previous|pc-dmc-previous/)
  })

  it('renders RankedDotTable sorted by the active ranking', () => {
    const rows = [
      { name: 'Referral', leads: 113 },
      { name: 'Organic search', leads: 394 }
    ]
    const html = renderToString(
      <RankedDotTable
        title='Channels'
        rows={rows}
        rowKey={(row) => row.name}
        rowName={(row) => row.name}
        columns={[{ id: 'leads', label: 'Leads', value: (row) => String(row.leads) }]}
        rankings={[{ id: 'leads', label: 'Leads', column: 'leads', score: (row) => row.leads }]}
      />
    )
    expect(html.indexOf('Organic search')).toBeLessThan(html.indexOf('Referral'))
  })

  it('renders ExplodedPie with shares that add up', () => {
    const html = renderToString(
      <ExplodedPie
        slices={[
          { key: 'a', label: 'Direct', value: 3 },
          { key: 'b', label: 'Social', value: 1 }
        ]}
      />
    )
    expect(html).toContain('75%')
    expect(html).toContain('25%')
  })

  it('renders StatCard with the highest bar dark and the change in words', () => {
    const html = renderToString(
      <StatCard
        label='Total orders'
        value='10,320'
        unit='Orders'
        trend={[2, 5, 3]}
        change={{ value: '+0,94', label: 'last year', direction: 'up' }}
      />
    )
    expect(html).toContain('pixel-charts-stat-card')
    expect(html).toContain('<path class="pc-stat-peak" d="M5.5 1V26"></path>')
    expect(html).toContain('pc-sr-only">Up </span><span class="pc-stat-change">+0,94</span>')
  })
})
