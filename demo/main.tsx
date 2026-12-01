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

import { salesViews } from './sales-data'

const salesSeries = [
  { key: 'new', label: 'New User' },
  { key: 'existing', label: 'Existing User' }
]

const noop = (): void => undefined

function Demo(): React.ReactNode {
  return (
    <main className='demo'>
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
    </main>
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
