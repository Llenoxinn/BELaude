import { useId } from 'react'
import { cn } from '@/lib/utils'

/**
 * The border band of the UP sablay, set like a printed book border: double ink rules holding a fine
 * navy zigzag, gold diamonds in its upper gaps and maroon dots in the lower. Used where a plain rule would go.
 */
export function SablayLine({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg aria-hidden className={cn('block h-[22px] w-full', className)}>
      <defs>
        <pattern id={id} width="20" height="16" patternUnits="userSpaceOnUse" patternTransform="scale(1.375)">
          <rect width="20" height="1" fill="var(--ink)" />
          <rect y="2.5" width="20" height="0.6" fill="var(--ink)" opacity="0.7" />
          <rect y="12.9" width="20" height="0.6" fill="var(--ink)" opacity="0.7" />
          <rect y="15" width="20" height="1" fill="var(--ink)" />
          <path d="M0 11L5 5L10 11L15 5L20 11" fill="none" stroke="var(--sablay-navy)" strokeWidth="1.1" />
          <path d="M10 4.2l1.6 2.1L10 8.4 8.4 6.3z" fill="var(--art-gold)" />
          <circle cx="5" cy="10.4" r="1.05" fill="var(--up-maroon)" />
          <circle cx="15" cy="10.4" r="1.05" fill="var(--up-maroon)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
