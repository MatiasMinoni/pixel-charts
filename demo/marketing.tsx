import type { Channel } from './channels-data'
import type { ReactNode } from 'react'

import { useState } from 'react'

import { DotMatrixChart } from '../src/dot-matrix-chart'
import { RankedDotTable } from '../src/ranked-dot-table'

import { channelsByRange } from './channels-data'
import { annotations, ranges } from './marketing-data'

const number = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2 })
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const columns = [
  { id: 'visitors', label: 'Visitors', value: (row: Channel) => number.format(row.visitors) },
  { id: 'leads', label: 'Leads', value: (row: Channel) => number.format(row.leads) },
  {
    id: 'conversion',
    label: 'Conv.',
    value: (row: Channel) => percent.format(row.leads / row.visitors)
  },
  {
    id: 'cost',
    label: 'Cost / Lead',
    value: (row: Channel) => (row.costPerLead === 0 ? 'Free' : currency.format(row.costPerLead))
  }
]

const rankings = [
  { id: 'leads', label: 'Leads', column: 'leads', score: (row: Channel) => row.leads },
  { id: 'visitors', label: 'Visitors', column: 'visitors', score: (row: Channel) => row.visitors },
  // The cheapest lead ranks first; free channels have no cost to rank by and go last.
  {
    id: 'cost',
    label: 'Cost',
    column: 'cost',
    score: (row: Channel) => (row.costPerLead === 0 ? 0 : 1 / row.costPerLead)
  }
]

function Toolbar(): ReactNode {
  return (
    <div className='demo-toolbar'>
      <button type='button' aria-label='Download'>
        <svg width='14' height='14' viewBox='0 0 14 14' aria-hidden='true'>
          <path
            d='M7 2v7m-3-3 3 3 3-3M2.5 11.5h9'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.2'
          />
        </svg>
      </button>
      <button type='button' aria-label='Alerts' className='demo-bell'>
        <svg width='14' height='14' viewBox='0 0 14 14' aria-hidden='true'>
          <path
            d='M4 10V6.5a3 3 0 0 1 6 0V10l1 1H3l1-1Zm2 2.2h2'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.2'
          />
        </svg>
      </button>
    </div>
  )
}

export function Marketing(): ReactNode {
  const [rangeId, setRangeId] = useState('30d')
  const range = ranges.find(({ id }) => id === rangeId) ?? ranges[1]
  if (!range) return null
  return (
    <div className='demo-page'>
      <DotMatrixChart
        breadcrumb={['Marketing', 'Overview']}
        comparison={range.comparison}
        range={{ options: ranges, value: range.id, onChange: setRangeId }}
        toolbar={<Toolbar />}
        metrics={range.metrics}
        dates={range.dates}
        defaultMetric='leads'
        annotations={annotations}
      />
      <RankedDotTable
        className='demo-channels'
        title='Channels'
        rows={channelsByRange[range.id] ?? []}
        rowKey={(row) => row.name}
        rowName={(row) => row.name}
        columns={columns}
        rankings={rankings}
      />
    </div>
  )
}
