import type { ReactNode } from 'react'
import { SkyCanvas } from '@/components/SkyCanvas'

/** A short band of the landing sky that opens each tool page, so the whole site reads as one cover. */
export function PageSky({ children }: { children: ReactNode }) {
  return (
    <div className="sky relative isolate overflow-hidden">
      <SkyCanvas clearCenter={false} />
      <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 sm:pt-14 sm:pb-20">{children}</div>
    </div>
  )
}
