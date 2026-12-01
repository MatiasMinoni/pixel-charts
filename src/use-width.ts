import type { RefObject } from 'react'

import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Width of an element in CSS pixels, kept current with a ResizeObserver. It is 0 on the server and
 * on the first client render, so grids are drawn only once their real size is known.
 */
export function useWidth<T extends Element>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(element.getBoundingClientRect().width)
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
