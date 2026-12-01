import type { ReactNode } from 'react'

/**
 * Renders a component's stylesheet once per document. React 19 hoists `<style href precedence>` to
 * the head, dedupes it by `href` and streams it with SSR, so the consumer imports no CSS file.
 * Every selector is a `pc-` class: nothing reaches outside the component.
 */
export function Style({ id, css }: { id: string; css: string }): ReactNode {
  return (
    <style href={`pixel-charts-${id}`} precedence='pixel-charts'>
      {css}
    </style>
  )
}

/** Shared by every component: the visually hidden data table and the reduced-motion switch. */
export const baseCss = `
.pc-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
@media (prefers-reduced-motion:reduce){[class^="pc-"],[class*=" pc-"],[class^="pc-"]::before,[class*=" pc-"]::before{transition:none!important;animation:none!important}}
`
