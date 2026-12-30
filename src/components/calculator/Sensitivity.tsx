import { useMemo, useState } from 'react'
import { fmt } from '@/lib/copy'
import { exampleGradeMixes, marginalCourseImpact } from '@/lib/gwa'
import { Equation, Fraction, Var } from './MathFormula'
import { cn } from '@/lib/utils'

const UNIT_OPTIONS = [3, 4, 5] as const

const EFFECT_META = {
  buffer: { label: 'Improves buffer', cls: 'bg-green-tint text-green-ink' },
  neutral: { label: 'On target', cls: 'bg-neutral-tint text-muted-foreground' },
  offset: { label: 'Needs offset', cls: 'bg-maroon-tint text-maroon-ink' },
} as const

/**
 * Option C: Formal Sensitivity Matrix (Table 1) and Example Course Mixes (Figure 4).
 * Designed with booktabs horizontal rules, aligned tabular figures, and zero vertical clutter.
 */
export function SensitivitySection({
  target,
  totalUnits,
  tierName,
  tierCutoff,
}: {
  target: number
  totalUnits: number
  tierName: string
  tierCutoff: number
}) {
  const [courseUnits, setCourseUnits] = useState<number>(3)

  const rows = useMemo(() => marginalCourseImpact(target, totalUnits, courseUnits), [target, totalUnits, courseUnits])
  const mixes = useMemo(() => exampleGradeMixes(target, 6), [target])

  if (!rows.length && !mixes.length) return null

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Table 1: Marginal Impact */}
        <figure className="flex min-w-0 flex-col rounded-xl border border-border bg-background p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <figcaption className="min-w-0">
              <span className="block text-caption font-semibold text-foreground">Table 1.</span>
              <span className="block text-body-sm italic text-foreground">
                Marginal Impact of One {courseUnits}-Unit Course
              </span>
              <span className="mt-0.5 block text-caption text-muted-foreground">
                How a single grade shifts your final GWA across {fmt.units(totalUnits)} total units.
              </span>
            </figcaption>
            <div role="group" aria-label="Course units" className="inline-flex rounded-md border border-border bg-surface-alt p-0.5">
              {UNIT_OPTIONS.map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={courseUnits === u}
                  onClick={() => setCourseUnits(u)}
                  className={cn(
                    'min-h-11 min-w-11 rounded-sm px-2.5 text-label font-medium tabular transition-colors',
                    courseUnits === u ? 'bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {u}u
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-body-sm tabular">
              <thead>
                <tr className="border-t-2 border-b border-foreground text-label font-medium text-foreground">
                  <th scope="col" className="py-2 pr-3 text-left">
                    Grade
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    Points (×{courseUnits})
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    Δ Final GWA
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right">
                    Effect vs {tierName.split(' ')[0]}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const meta = EFFECT_META[r.effect]
                  const sign = r.deltaFinal > 0.00005 ? '+' : r.deltaFinal < -0.00005 ? '−' : '±'
                  return (
                    <tr key={r.grade} className="border-b border-border last:border-b-2 last:border-foreground/20">
                      <td className="py-2.5 pr-3 font-medium text-foreground">{fmt.grade(r.grade)}</td>
                      <td className="px-3 py-2.5 text-right text-muted-foreground">{r.points.toFixed(2)}</td>
                      <td
                        className={cn(
                          'px-3 py-2.5 text-right font-medium',
                          r.effect === 'buffer' ? 'text-green-ink' : r.effect === 'offset' ? 'text-maroon-ink' : 'text-muted-foreground',
                        )}
                      >
                        {sign}
                        {Math.abs(r.deltaFinal).toFixed(4)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <span className={cn('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-label font-medium', meta.cls)}>
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <p className="mt-auto pt-4 text-caption text-muted-foreground">
            <span className="font-medium text-foreground">Note.</span> Negative Δ Final GWA improves your standing; goal cutoff is{' '}
            <span className="tabular">{tierCutoff.toFixed(4)}</span>.
          </p>
        </figure>

        {/* Figure 4: Example 6-Course Mixes */}
        {mixes.length > 0 && (
          <figure className="flex min-w-0 flex-col rounded-xl border border-border bg-background p-4 sm:p-6">
            <figcaption>
              <span className="block text-caption font-semibold text-foreground">Figure 4.</span>
              <span className="block text-body-sm italic text-foreground">
                Example 6-Course Mixes That Keep {tierName}
              </span>
              <span className="mt-0.5 block text-caption text-muted-foreground">
                Equal 3-unit courses (18 units) averaging <span className="tabular">{fmt.target(target)}</span> or better.
              </span>
            </figcaption>

            <ul className="mt-5 divide-y divide-border border-t border-b border-border">
              {mixes.map((m) => (
                <li key={m.label} className="grid grid-cols-1 gap-2.5 py-4 sm:grid-cols-[5.5rem_1fr_auto] sm:items-center sm:gap-3">
                  <div>
                    <span className="block text-body-sm font-semibold text-foreground">{m.label}</span>
                    <span className="block text-label text-muted-foreground">
                      {m.label === 'Steady' ? 'Even pace' : m.label === 'Balanced' ? 'One dip, one lift' : '1.00 anchor'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" aria-label={`${m.label} grades: ${m.grades.map(fmt.grade).join(', ')}`}>
                    {m.grades.map((g, i) => {
                      const beats = g < target - 0.01
                      const below = g > target + 0.01
                      return (
                        <span
                          key={i}
                          className={cn(
                            'inline-flex h-8 min-w-11 items-center justify-center rounded-md border px-1.5 text-label font-medium tabular',
                            beats
                              ? 'border-up-green/30 bg-green-tint text-green-ink'
                              : below
                                ? 'border-up-maroon/25 bg-maroon-tint text-maroon-ink'
                                : 'border-border bg-surface-alt text-foreground',
                          )}
                        >
                          {fmt.grade(g)}
                        </span>
                      )
                    })}
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="block text-label text-muted-foreground">avg</span>
                    <span className="block text-body-sm font-semibold tabular text-foreground">{m.average.toFixed(4)}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-auto pt-4">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-sm border border-up-green/30 bg-green-tint" />
                  Beats target
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-sm border border-border bg-surface-alt" />
                  Near target
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-sm border border-up-maroon/25 bg-maroon-tint" />
                  Above target (offset)
                </span>
              </div>
              <Equation
                label="Eq. 3"
                note={
                  <>
                    Assumes all other remaining courses average <span className="tabular">{target.toFixed(4)}</span>. Unofficial estimate.
                  </>
                }
              >
                <Var name="ΔGWA" />
                <span>=</span>
                <Fraction
                  num={
                    <>
                      (<Var name="g" /> − {target.toFixed(2)}) × <Var name="u" />
                    </>
                  }
                  den={fmt.units(totalUnits)}
                />
              </Equation>
            </div>
          </figure>
        )}
      </div>
    </div>
  )
}
