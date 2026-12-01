import '@fontsource/geist-sans/400.css'
import '@fontsource/geist-sans/500.css'
import '@fontsource/geist-sans/600.css'
import '@fontsource/geist-sans/700.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/geist-mono/500.css'
import '@fontsource/geist-mono/700.css'
import './demo.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { CellBarChart } from '../src/cell-bar-chart'
import { ExplodedPie } from '../src/exploded-pie'

import { Marketing } from './marketing'
import { Narrow, Year } from './narrow'
import { salesViews } from './sales-data'
import { Stats } from './stats'

const salesSeries = [
  { key: 'new', label: 'New User' },
  { key: 'existing', label: 'Existing User' }
]

const trafficSources = [
  { key: 'direct', label: 'Direct', value: 56.2 },
  { key: 'organic', label: 'Organic search', value: 24.4 },
  { key: 'referral', label: 'Referral', value: 13.1 },
  { key: 'social', label: 'Social', value: 6.3 }
]

const noop = (): void => undefined

const only = new URLSearchParams(window.location.search).get('only')

function Demo(): React.ReactNode {
  return (
    <main className='demo'>
      {only === null || only === 'stats' ? <Stats narrow={false} /> : null}
      {only === 'stats-narrow' ? <Stats narrow /> : null}
      {only === 'narrow' ? <Narrow /> : null}
      {only === 'year' ? <Year /> : null}
      {only === null || only === 'sales' ? <Sales /> : null}
      {only === null || only === 'marketing' ? <Marketing /> : null}
      {only === null || only === 'traffic' ? (
        <ExplodedPie
          className='demo-traffic'
          title='Traffic sources'
          slices={trafficSources}
          startAngle={22.7}
        />
      ) : null}
    </main>
  )
}

function Sales(): React.ReactNode {
  return (
    <CellBarChart
      title='Sales trend'
      info='Revenue split by new and existing users.'
      total={{ label: 'Total Revenue', value: '$20,320' }}
      series={salesSeries}
      views={salesViews}
      defaultView='monthly'
      max={60_000}
      step={2_000}
      actions={[
        { label: 'Export CSV', onSelect: noop },
        { label: 'Refresh data', onSelect: noop },
        { label: 'View full report', onSelect: noop }
      ]}
      style={{ width: 911 }}
    />
  )
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Demo />
    </StrictMode>
  )
}
