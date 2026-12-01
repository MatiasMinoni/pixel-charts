'use client'

import type { CSSProperties, ReactNode } from 'react'

import { useState } from 'react'

import { baseCss, Style } from './base-style'

export interface RankedDotColumn<Row> {
  id: string
  label: string
  value: (row: Row) => string
}

export interface RankedDotRanking<Row> {
  id: string
  /** Toggle label, such as "Leads". */
  label: string
  /** Column shown in bold while this ranking is active. */
  column: string
  /** Higher ranks first; the dotted bar is proportional to it. */
  score: (row: Row) => number
}

export interface RankedDotTableProps<Row> {
  title: string
  rows: readonly Row[]
  rowKey: (row: Row) => string
  rowName: (row: Row) => string
  /** Header of the name column. */
  nameLabel?: string
  columns: readonly RankedDotColumn<Row>[]
  rankings: readonly RankedDotRanking<Row>[]
  /** Controlled ranking id. */
  ranking?: string
  defaultRanking?: string
  onRankingChange?: (ranking: string) => void
  rankLabel?: string
  className?: string
  style?: CSSProperties
}

/** Dots a bar keeps even at a score of zero, so every row still shows a leader. */
const MIN_SHARE = 0.03

const pad = (rank: number): string => String(rank).padStart(2, '0')

export function RankedDotTable<Row>(props: RankedDotTableProps<Row>): ReactNode {
  const {
    title,
    rows,
    rowKey,
    rowName,
    nameLabel = 'Channel',
    columns,
    rankings,
    rankLabel = 'Rank by',
    className,
    style
  } = props
  const [ownRanking, setOwnRanking] = useState(props.defaultRanking ?? rankings[0]?.id ?? '')
  const ranking = rankings.find(({ id }) => id === (props.ranking ?? ownRanking)) ?? rankings[0]
  const scored = rows.map((row) => ({ row, score: Math.max(0, ranking?.score(row) ?? 0) }))
  // Array.prototype.sort is stable: ties keep the order they came in.
  const sorted = scored.toSorted((a, b) => b.score - a.score)
  const top = sorted[0]?.score ?? 0

  const select = (id: string): void => {
    if (props.ranking === undefined) setOwnRanking(id)
    props.onRankingChange?.(id)
  }

  return (
    <section className={['pc-rdt', className].filter(Boolean).join(' ')} style={style}>
      <Style id='base' css={baseCss} />
      <Style id='ranked-dot-table' css={css} />
      <header className='pc-rdt-head'>
        <h3 className='pc-rdt-title'>{title}</h3>
        <div className='pc-rdt-rank' role='group' aria-label={rankLabel}>
          <span aria-hidden='true'>{rankLabel}</span>
          {rankings.map((item) => (
            <button
              key={item.id}
              type='button'
              className='pc-rdt-pill'
              aria-pressed={item.id === ranking?.id}
              onClick={() => select(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>
      <table className='pc-rdt-table'>
        <caption className='pc-sr-only'>
          {title}, ranked by {ranking?.label}
        </caption>
        <thead>
          <tr>
            <th scope='col' className='pc-rdt-rank-cell'>
              <span className='pc-sr-only'>Rank</span>
            </th>
            <th scope='col' className='pc-rdt-name'>
              {nameLabel}
            </th>
            <th scope='col' aria-hidden='true' />
            {columns.map((column) => (
              <th
                key={column.id}
                scope='col'
                className='pc-rdt-number'
                data-ranked={column.id === ranking?.column || undefined}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ row, score }, index) => (
            <tr key={rowKey(row)}>
              <td className='pc-rdt-rank-cell'>{pad(index + 1)}</td>
              <th scope='row' className='pc-rdt-name' title={rowName(row)}>
                {rowName(row)}
              </th>
              <td className='pc-rdt-leader' aria-hidden='true'>
                <span
                  className='pc-rdt-dots'
                  style={{ width: `${Math.max(MIN_SHARE, top > 0 ? score / top : 0) * 100}%` }}
                />
              </td>
              {columns.map((column) => (
                <td
                  key={column.id}
                  className='pc-rdt-number'
                  data-ranked={column.id === ranking?.column || undefined}
                >
                  {column.value(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

const css = `
.pc-rdt{--_ink:var(--pc-ink,#0a0a0a);--_muted:var(--pc-muted,#656565);--_line:var(--pc-line,#ebebed);--_mono:var(--pc-font-mono,ui-monospace,monospace);
  font-family:var(--pc-font-sans,inherit);color:var(--_ink);container-type:inline-size}
.pc-rdt-head{display:flex;align-items:center;justify-content:space-between;height:28px}
.pc-rdt-title{margin:0;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase}
.pc-rdt-rank{display:flex;align-items:center;gap:2px;font:400 9px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-rdt-rank>span{margin-right:5px}
.pc-rdt-pill{height:19px;padding:0 5px;border:0;border-radius:4px;background:transparent;font:inherit;letter-spacing:inherit;text-transform:inherit;color:var(--_muted);cursor:pointer;transition:background-color 120ms,color 120ms}
.pc-rdt-pill:hover{color:var(--_ink)}
.pc-rdt-pill[aria-pressed="true"]{background:var(--_ink);color:var(--pc-on-ink,#fff)}
.pc-rdt-pill:focus-visible{outline:2px solid var(--pc-focus,#0a0a0a);outline-offset:2px}
.pc-rdt-table{width:100%;margin-top:3.3px;border-collapse:collapse;table-layout:fixed}
.pc-rdt-table th,.pc-rdt-table td{padding:0;border-bottom:1px solid var(--_line);font-weight:400;text-align:left;white-space:nowrap}
.pc-rdt-table thead th{height:29px;border-top:1px solid var(--_line);font:400 8.5px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
.pc-rdt-table tbody tr>*{height:35.3px}
.pc-rdt-rank-cell{width:33px;font:400 8.5px/1 var(--_mono);color:var(--_muted)}
.pc-rdt-name{width:120px}
tbody .pc-rdt-name{overflow:hidden;text-overflow:ellipsis;font-size:11.5px;font-weight:500}
.pc-rdt-leader{padding-right:19px!important}
.pc-rdt-leader::before{content:"";display:block;height:3px;margin-bottom:-3px;background:radial-gradient(circle,var(--pc-rdt-rest,#d2d2d6) .55px,transparent .9px) 0 50%/5px 3px repeat-x}
.pc-rdt-dots{display:block;height:3px;background:radial-gradient(circle,var(--pc-rdt-dot,var(--_ink)) .95px,transparent 1.35px) 0 50%/5px 3px repeat-x;transition:width 240ms cubic-bezier(.3,.9,.4,1)}
.pc-rdt-number{width:69px;text-align:right!important;font-size:11.5px;color:var(--_muted);font-variant-numeric:tabular-nums}
.pc-rdt-number:nth-child(4){width:65px}
.pc-rdt-number:last-child{width:76px}
thead .pc-rdt-number{font-size:9.5px}
.pc-rdt-table .pc-rdt-number[data-ranked]{color:var(--_ink)}
tbody .pc-rdt-number[data-ranked]{font-weight:600}
@container (max-width:520px){
.pc-rdt-head{flex-wrap:wrap;height:auto;min-height:28px;gap:4px 12px}
.pc-rdt-table{table-layout:auto}
.pc-rdt-rank-cell{width:auto;padding-right:10px!important}
.pc-rdt-name{width:70%;max-width:0;padding-right:8px!important}
.pc-rdt-leader{width:30%;max-width:0;padding-right:12px!important}
.pc-rdt-number,.pc-rdt-number:nth-child(4),.pc-rdt-number:last-child{width:auto;padding-left:12px!important}
thead .pc-rdt-number{white-space:normal!important}
}
@container (max-width:380px){
.pc-rdt-name{width:100%}
.pc-rdt-leader{width:0;padding:0!important}
.pc-rdt-leader>*,.pc-rdt-leader::before{display:none}
}
`
