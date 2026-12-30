import type { ReactNode } from 'react'

/** A short band of clear sky that opens each tool page: the landing's blue, without clouds, fading into the page. */
export function PageSky({ children }: { children: ReactNode }) {
  return (
    <div className="sky relative isolate overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-background" />
      <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 sm:pt-14 sm:pb-20">{children}</div>
    </div>
  )
}
