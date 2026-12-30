import { LogoMark } from '@/components/LogoMark'
import { cn } from '@/lib/utils'

/** A printer's fleuron: two hairlines with the engraved sunflower between them, where a section break goes. */
export function Fleuron({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('mx-auto flex max-w-6xl items-center gap-4 px-4 sm:px-6', className)}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-ink/25" />
      <LogoMark className="size-6" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-ink/25" />
    </div>
  )
}
