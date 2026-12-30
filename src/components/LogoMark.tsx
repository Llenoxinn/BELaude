import { useId } from 'react'
import { cn } from '@/lib/utils'
import { MARK } from './logo-mark'

/** The app icon: a worn sunflower print, the same drawing as public/favicon.svg. */
export function LogoMark({ className }: { className?: string }) {
  // The logo appears more than once per page, and ids must stay unique
  const id = useId().replace(/\W/g, '')
  return <svg viewBox="0 0 64 64" aria-hidden className={cn('shrink-0', className)} dangerouslySetInnerHTML={{ __html: MARK.replaceAll('sf-', `sf${id}-`) }} />
}
