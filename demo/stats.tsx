import { StatCard, type StatCardChange } from '../src/stat-card'

const lastYear: StatCardChange = { value: '+0,94', label: 'last year', direction: 'up' }

/** Bar heights read off the reference screenshot. */
const stats = [
  { label: 'Total revenue', value: '$20,320', trend: [13, 19, 16, 22, 25, 41, 22, 17, 14] },
  {
    label: 'Total orders',
    value: '10,320',
    unit: 'Orders',
    trend: [17, 22, 19, 41, 22, 17, 16, 13, 11]
  },
  {
    label: 'New customers',
    value: '4,305',
    unit: 'New Users',
    trend: [14, 19, 17, 39, 23, 19, 16, 13, 11]
  },
  { label: 'Conversion rate', value: '3,24%', trend: [14, 20, 17, 23, 28, 41, 21, 16, 13] }
]

export function Stats({ narrow }: { narrow: boolean }): React.ReactNode {
  return (
    <div className={narrow ? 'demo-stats demo-stats-narrow' : 'demo-stats'}>
      {stats.map((stat) => (
        <StatCard key={stat.label} {...stat} change={lastYear} />
      ))}
    </div>
  )
}
