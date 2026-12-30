import type { ReactNode } from 'react'

/** A stacked vertical fraction rendered in pure HTML/CSS (zero bundle bloat, screen-reader friendly). */
export function Fraction({ num, den }: { num: ReactNode; den: ReactNode }) {
  return (
    <span className="inline-flex flex-col items-center align-middle text-[0.9em] leading-[1.2]">
      <span className="border-b border-foreground/45 px-1.5 pb-0.5">{num}</span>
      <span className="px-1.5 pt-0.5">{den}</span>
    </span>
  )
}

/** An italic math variable with an optional upright subscript. */
export function Var({ name, sub }: { name: string; sub?: string }) {
  return (
    <var className="font-serif text-[1.06em] not-italic">
      <i className="italic">{name}</i>
      {sub && <sub className="ml-[0.04em] font-sans text-[0.72em] not-italic leading-none">{sub}</sub>}
    </var>
  )
}

/** Clean, mobile-friendly equation block with stacked fractions and a separate legend/source line. */
export function Equation({
  label,
  children,
  note,
}: {
  label: string
  children: ReactNode
  note?: ReactNode
}) {
  return (
    <div className="mt-3 rounded-lg border border-border bg-surface-alt/50 px-3.5 py-3 text-caption text-muted-foreground">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="shrink-0 font-semibold text-foreground">{label}</span>
        <div className="min-w-0 overflow-x-auto py-0.5 text-[0.9375rem] leading-snug text-foreground tabular">
          <div className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">{children}</div>
        </div>
      </div>
      {note && <p className="mt-2 border-t border-border/70 pt-2 text-caption text-muted-foreground tabular">{note}</p>}
    </div>
  )
}
