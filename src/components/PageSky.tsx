import type { ReactNode } from 'react'

/** Opens each tool page: the title on a pale sage band that fades into the page. */
export function PageSky({ children }: { children: ReactNode }) {
  return (
    <div className="bg-gradient-to-b from-surface-alt to-background">
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-6 sm:pt-14 sm:pb-10">{children}</div>
    </div>
  )
}
