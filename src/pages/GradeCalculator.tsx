import { RollingNumber } from '@/components/RollingNumber'
import { useEffect, useMemo, useState } from 'react'
import { ArrowCounterClockwise, ArrowRight, CheckCircle, Copy, ImageSquare, Info, Plus, Trash } from '@phosphor-icons/react'
import { GradeCardDialog } from '@/components/GradeCardDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GLOSSARY, Term } from '@/components/Term'
import { fmt } from '@/lib/copy'
import { cumulative, semestralStanding, semesterTotals, tierForGwa } from '@/lib/gwa'
import {
  QUICK_GWA_STORAGE_KEY,
  addQuickTerm,
  blankQuickCourse,
  initialQuickTerms,
  loadQuickTerms,
  parseQuickTerms,
  quickCourseInput,
  quickCourseTreatment,
  quickTermErrors,
  quickTermHasData,
  type QuickCourse,
  type QuickTerm,
} from '@/lib/quickGwa'
import { href } from '@/lib/router'
import { ALL_GRADES, NUMERIC_GRADES, REMOVAL_GRADES, isFailingGrade, rules } from '@/lib/rules'
import { parseNumber } from '@/lib/state'
import { cn } from '@/lib/utils'
import { PageSky } from '@/components/PageSky'

const TIER_TONE: Record<string, 'gold' | 'green' | 'maroon'> = {
  summa: 'gold',
  magna: 'green',
  cum: 'maroon',
}

/**
 * Standalone UP GWA Calculator: compute a semester or cumulative GWA immediately, without setting
 * up a full degree roadmap. Uses the same UP exclusion and grading rules as Check my standing.
 */
export function GradeCalculator() {
  const [terms, setTerms] = useState<QuickTerm[]>(loadQuickTerms)
  const [copied, setCopied] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [cardOpen, setCardOpen] = useState(false)
  const [removing, setRemoving] = useState<QuickTerm | null>(null)

  useEffect(() => {
    // Saved on every change, with no delay, so a refresh right after typing loses nothing.
    try {
      localStorage.setItem(QUICK_GWA_STORAGE_KEY, JSON.stringify(terms))
    } catch {
      // storage unavailable; works in memory for this visit
    }
  }, [terms])

  // Another tab saved newer grades: show those, so this tab can't write its old copy over them.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === QUICK_GWA_STORAGE_KEY && e.newValue) setTerms(parseQuickTerms(e.newValue))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const termResults = useMemo(
    () =>
      terms.map((term) => {
        const errors = quickTermErrors(term)
        const totals =
          term.mode === 'gwa'
            ? semesterTotals({
                mode: 'gwa',
                gwa: errors.gwa ? null : parseNumber(term.gwa),
                units: errors.units ? null : parseNumber(term.units),
              })
            : semesterTotals({
                mode: 'courses',
                courses: term.courses.map(quickCourseInput),
              })
        const failing =
          term.mode === 'courses' && term.courses.some((c) => isFailingGrade(c.grade, rules, c.expectedGrade))
        const standing = semestralStanding(totals.gwa, totals.units, term.kind, failing, rules, {
          hasPendingInc: totals.pendingInc > 0,
        })
        return { term, totals, failing, standing }
      }),
    [terms],
  )

  const overall = useMemo(() => cumulative(termResults.map((r) => r.totals)), [termResults])
  const tier = overall.gwa !== null ? tierForGwa(overall.gwa) : null
  const singleRegular = terms.length === 1 && termResults[0]
  const hasAnyData = terms.some(quickTermHasData)

  const patchTerm = (id: string, patch: Partial<QuickTerm>) =>
    setTerms((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)))

  const removeTerm = (id: string) =>
    setTerms((list) => (list.length > 1 ? list.filter((t) => t.id !== id) : initialQuickTerms()))

  const addTerm = (kind: 'regular' | 'midyear') => setTerms((list) => addQuickTerm(list, kind))

  const copySummary = async () => {
    if (overall.gwa === null) return
    const text = `UP GWA: ${fmt.gwa(overall.gwa)} (${overall.points.toFixed(2)} grade points / ${fmt.units(overall.units)} units)`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard blocked
    }
  }

  return (
    <main id="main" tabIndex={-1} className={cn('pb-8', overall.gwa !== null && 'max-lg:pb-24')}>
      <PageSky>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] leading-[1.1] sm:text-[2.75rem]">Grade calculator</h1>
          <p className="mt-2 max-w-[56ch] text-body-sm">
            Compute your UP <Term tip={GLOSSARY.GWA}>GWA</Term> for one semester or across several terms.{' '}
            <span className="whitespace-nowrap">
              <Term tip={GLOSSARY.PE}>PE</Term>,
            </span>{' '}
            <span className="whitespace-nowrap">
              <Term tip={GLOSSARY.NSTP}>NSTP</Term>,
            </span>{' '}
            <span className="whitespace-nowrap">
              <Term tip={GLOSSARY.DRP}>DRP</Term>,
            </span>{' '}
            and qualitative grades are left out automatically.
          </p>
        </div>
        {hasAnyData && (
          <Button variant="outline" size="sm" onClick={() => setConfirmClear(true)}>
            <ArrowCounterClockwise aria-hidden className="size-4" />
            Clear grades
          </Button>
        )}
      </div>
      </PageSky>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
        {/* Left: semester course inputs */}
        <div className="space-y-6">
          {termResults.map(({ term, totals, standing }, idx) => (
            <TermCard
              key={term.id}
              term={term}
              totals={totals}
              standing={standing}
              canRemove={terms.length > 1}
              index={idx}
              onChange={(p) => patchTerm(term.id, p)}
              onRemove={() => (quickTermHasData(term) ? setRemoving(term) : removeTerm(term.id))}
            />
          ))}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => addTerm('regular')}>
              <Plus aria-hidden className="size-4" />
              Add another semester
            </Button>
            <Button variant="outline" size="sm" onClick={() => addTerm('midyear')}>
              <Plus aria-hidden className="size-4" />
              Add midyear term
            </Button>
          </div>
        </div>

        {/* Right: sticky live GWA summary */}
        <aside aria-label="Calculated GWA summary" className="lg:sticky lg:top-24">
          <Card className="p-6">
            <p className="meta-label">{terms.length === 1 ? 'Semester GWA' : 'Cumulative GWA'}</p>
            <output className="mt-2 block font-display text-[3.5rem] leading-none text-up-maroon tabular">
              {overall.gwa !== null ? <RollingNumber value={fmt.gwa(overall.gwa)} /> : <span aria-label="No GWA yet" className="text-faint">—</span>}
            </output>

            {overall.gwa !== null ? (
              <div className="mt-4 space-y-4">
                <p className="text-body-sm text-muted-foreground tabular">
                  {overall.points.toFixed(2)} grade points ÷ {fmt.units(overall.units)} counted units
                </p>

                <div className="flex flex-wrap gap-2">
                  {singleRegular && singleRegular.standing && (
                    <Badge tone="green">{singleRegular.standing}</Badge>
                  )}
                  {tier ? (
                    <Badge tone={TIER_TONE[tier.id]}>{tier.name} range</Badge>
                  ) : (
                    <Badge tone="outline">Outside Latin honors range</Badge>
                  )}
                </div>

                {overall.failedUnits > 0 && (
                  <p className="flex gap-2 rounded-md bg-surface-alt p-3 text-caption text-muted-foreground">
                    <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-foreground" />
                    Includes {fmt.units(overall.failedUnits)} failed (5.00) units. In UP, both the failing grade and any retake count in cumulative GWA.
                  </p>
                )}

                {overall.unresolvedThesisUnits > 0 && (
                  <p className="flex gap-2 rounded-md bg-gold-tint p-3 text-caption text-gold-ink">
                    <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
                    {fmt.units(overall.unresolvedThesisUnits)} units of S in thesis or SP will resolve once you add the final grade for that course.
                  </p>
                )}

                {singleRegular && singleRegular.term.kind === 'regular' && !singleRegular.standing && singleRegular.totals.gwa !== null && singleRegular.totals.gwa <= 1.75 && (
                  <p className="text-caption text-muted-foreground">
                    {singleRegular.totals.units < rules.regularLoadUnits
                      ? `Needs at least ${rules.regularLoadUnits} counted units for University/College Scholar.`
                      : singleRegular.failing
                        ? 'A grade below 3.00 rules out University/College Scholar for this semester.'
                        : singleRegular.totals.pendingInc > 0
                          ? 'Clear pending INC grades to qualify for University/College Scholar.'
                          : null}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button variant="outline" size="sm" onClick={copySummary} className="flex-1">
                    <span aria-hidden className="relative size-4">
                      <Copy className={cn('icon-swap absolute inset-0 size-4', copied && 'icon-swap-out')} />
                      <CheckCircle className={cn('icon-swap absolute inset-0 size-4 text-up-green', !copied && 'icon-swap-out')} />
                    </span>
                    {copied ? 'Copied' : 'Copy GWA'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setCardOpen(true)} className="flex-1">
                    <ImageSquare aria-hidden className="size-4" />
                    Make a card
                  </Button>
                  <span role="status" className="sr-only">
                    {copied ? 'GWA copied to clipboard.' : ''}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-body-sm text-muted-foreground">
                Pick a grade for any course to see your GWA live. Everything stays in your browser.
              </p>
            )}

            <div className="mt-6 border-t border-border pt-5">
              <p className="text-body-sm font-medium">Want to know what you need next?</p>
              <p className="mt-1 text-caption text-muted-foreground">
                See the semester GWAs you need from here to graduate Summa, Magna, or Cum laude.
              </p>
              <Button variant="accent" size="default" className="group mt-4 w-full" asChild>
                <a href={href('/calculator')}>
                  Check my standing
                  <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
                </a>
              </Button>
            </div>
          </Card>

          <p className="mt-3 px-1 text-caption text-muted-foreground">
            Saved automatically on this device, separate from your standings roadmap.
          </p>
        </aside>
      </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear your grade calculator?"
        description="This resets the courses in this quick calculator. Your Check my standing roadmap is untouched."
        confirmLabel="Clear grades"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          setTerms(initialQuickTerms())
        }}
      />

      <GradeCardDialog open={cardOpen} onClose={() => setCardOpen(false)} terms={terms} />

      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.name || 'this semester'}?`}
        description="Its courses and grades will be deleted. This can’t be undone."
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) removeTerm(removing.id)
          setRemoving(null)
        }}
      />

      {overall.gwa !== null && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pt-3 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-label text-muted-foreground">{terms.length === 1 ? 'Semester GWA' : 'Cumulative GWA'}</p>
              <p className="font-display text-2xl leading-none text-up-maroon tabular">{fmt.gwa(overall.gwa)}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {tier && <Badge tone={TIER_TONE[tier.id]}>{tier.short}</Badge>}
              <Button variant="outline" size="sm" onClick={() => setCardOpen(true)}>
                <ImageSquare aria-hidden className="size-4" />
                Make a card
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function TermCard({
  term,
  totals,
  standing,
  canRemove,
  index,
  onChange,
  onRemove,
}: {
  term: QuickTerm
  totals: ReturnType<typeof semesterTotals>
  standing: string | null
  canRemove: boolean
  index: number
  onChange: (p: Partial<QuickTerm>) => void
  onRemove: () => void
}) {
  const errors = quickTermErrors(term)
  const setCourse = (id: string, p: Partial<QuickCourse>) =>
    onChange({ courses: term.courses.map((c) => (c.id === id ? { ...c, ...p } : c)) })
  const addCourse = () => onChange({ courses: [...term.courses, blankQuickCourse()] })
  const removeCourse = (id: string) =>
    onChange({ courses: term.courses.length > 1 ? term.courses.filter((c) => c.id !== id) : [blankQuickCourse()] })

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Input
          aria-label={`Name for semester ${index + 1}`}
          value={term.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className={cn('h-11 w-auto min-w-40 flex-1 border-transparent px-2 text-lg font-semibold hover:border-border focus-visible:border-up-maroon sm:h-10 sm:w-44 sm:min-w-0 sm:flex-none', canRemove && 'max-sm:basis-full')}
        />
        <div role="group" aria-label={`Term type for ${term.name}`} className="inline-flex rounded-[7px] border border-input p-0.5">
          {(['regular', 'midyear'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={term.kind === kind}
              onClick={() => onChange({ kind })}
              className={cn(
                'min-h-11 rounded-[4px] px-3 text-caption transition-colors duration-150 sm:min-h-9 pointer-coarse:min-h-11 sm:px-2.5',
                term.kind === kind ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {kind === 'regular' ? 'Regular' : 'Midyear'}
            </button>
          ))}
        </div>
        {canRemove && (
          <Button variant="ghost" size="icon" className="ml-auto" aria-label={`Remove ${term.name}`} onClick={onRemove}>
            <Trash aria-hidden className="size-4" />
          </Button>
        )}
      </div>

      <Tabs value={term.mode} onValueChange={(v) => onChange({ mode: v as QuickTerm['mode'] })} className="mt-4">
        <TabsList>
          <TabsTrigger value="courses">Enter each course</TabsTrigger>
          <TabsTrigger value="gwa">I know my GWA</TabsTrigger>
        </TabsList>

        <TabsContent value="courses">
          <div className="hidden grid-cols-[1fr_5.5rem_7.5rem_2.75rem] gap-2 pb-2 sm:grid" aria-hidden>
            <span className="meta-label">Course (optional)</span>
            <span className="meta-label">Units</span>
            <span className="meta-label">Grade</span>
          </div>
          <ul className="space-y-3 sm:space-y-2">
            {term.courses.map((c, i) => {
              const t = quickCourseTreatment(c)
              const excluded = t.kind === 'excluded' && t.label !== 'Dropped' && !t.label.startsWith('Grade')
              const label = c.code || `Course ${i + 1}`
              return (
                <li key={c.id} className="row-in">
                  <div className={cn('grid grid-cols-[5.5rem_1fr_2.75rem] gap-2 sm:grid-cols-[1fr_5.5rem_7.5rem_2.75rem]', excluded && 'opacity-60')}>
                    <Input
                      aria-label={`Course code for row ${i + 1}`}
                      placeholder="e.g. CMSC 11, PE 2"
                      className="col-span-3 sm:col-span-1"
                      value={c.code}
                      onChange={(e) => setCourse(c.id, { code: e.target.value })}
                    />
                    <div className="relative">
                      <Input
                        aria-label={`Units for ${label}`}
                        inputMode="decimal"
                        autoComplete="off"
                        className="pr-8 tabular"
                        aria-invalid={t.kind === 'invalid'}
                        aria-describedby={t.kind === 'invalid' ? `q-err-${c.id}` : undefined}
                        value={c.units}
                        onChange={(e) => setCourse(c.id, { units: e.target.value })}
                      />
                      <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-caption text-muted-foreground">
                        u
                      </span>
                    </div>
                    <NativeSelect
                      aria-label={`Grade for ${label}`}
                      value={c.grade}
                      className="tabular"
                      onChange={(e) => setCourse(c.id, { grade: e.target.value, expectedGrade: '' })}
                    >
                      <option value="">Grade</option>
                      {ALL_GRADES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </NativeSelect>
                    <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={() => removeCourse(c.id)}>
                      <Trash aria-hidden className="size-4" />
                    </Button>
                  </div>

                  {c.grade === 'INC' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                      <label htmlFor={`q-inc-${c.id}`}>Expected grade:</label>
                      <NativeSelect
                        id={`q-inc-${c.id}`}
                        value={c.expectedGrade}
                        className="w-28 tabular"
                        onChange={(e) => setCourse(c.id, { expectedGrade: e.target.value })}
                      >
                        <option value="">Not sure</option>
                        {NUMERIC_GRADES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </NativeSelect>
                      <span>{c.expectedGrade ? 'Counted at expected grade.' : 'Not counted until completed.'}</span>
                    </div>
                  )}

                  {c.grade === '4.00' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                      <label htmlFor={`q-rem-${c.id}`}>Removal status:</label>
                      <NativeSelect
                        id={`q-rem-${c.id}`}
                        value={c.expectedGrade}
                        className="w-full tabular sm:w-56"
                        onChange={(e) => setCourse(c.id, { expectedGrade: e.target.value })}
                      >
                        <option value="">Pending (4.00)</option>
                        {REMOVAL_GRADES.map((g) => (
                          <option key={g} value={g}>
                            {g === '3.00' ? 'Passed removal (3.00)' : 'Lapsed / failed (5.00)'}
                          </option>
                        ))}
                      </NativeSelect>
                      <span>{c.expectedGrade === '3.00' ? '3.00 replaces 4.00 in GWA.' : 'Counted until removed (UP Form 26A).'}</span>
                    </div>
                  )}

                  {t.kind === 'invalid' && (
                    <p id={`q-err-${c.id}`} className="mt-1 text-caption text-up-maroon">{t.message}. Not counted yet.</p>
                  )}
                  {t.kind === 'excluded' && (
                    <p className="mt-1 text-caption text-muted-foreground">{t.label}: not counted in GWA.</p>
                  )}
                  {t.kind === 'pending' && t.reason === 'thesis-s' && (
                    <p className="mt-1 text-caption text-muted-foreground">
                      S in thesis/SP: resolves at the final numeric grade of this course once entered.
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <Button variant="outline" size="sm" className="mt-4" onClick={addCourse}>
            <Plus aria-hidden className="size-4" />
            Add a course
          </Button>
        </TabsContent>

        <TabsContent value="gwa">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`q-gwa-${term.id}`} className="mb-1.5 block text-body-sm font-medium">
                Semester GWA
              </label>
              <Input
                id={`q-gwa-${term.id}`}
                inputMode="decimal"
                placeholder="e.g. 1.50"
                className="tabular"
                value={term.gwa}
                aria-invalid={!!errors.gwa}
                aria-describedby={errors.gwa ? `q-gwa-${term.id}-error` : undefined}
                onChange={(e) => onChange({ gwa: e.target.value })}
              />
              {errors.gwa && <p id={`q-gwa-${term.id}-error`} className="mt-1.5 text-caption text-up-maroon">{errors.gwa}</p>}
            </div>
            <div>
              <label htmlFor={`q-u-${term.id}`} className="mb-1.5 block text-body-sm font-medium">
                Units counted in GWA
              </label>
              <Input
                id={`q-u-${term.id}`}
                inputMode="decimal"
                placeholder="e.g. 18"
                className="tabular"
                value={term.units}
                aria-invalid={!!errors.units}
                aria-describedby={errors.units ? `q-u-${term.id}-error` : undefined}
                onChange={(e) => onChange({ units: e.target.value })}
              />
              {errors.units && <p id={`q-u-${term.id}-error`} className="mt-1.5 text-caption text-up-maroon">{errors.units}</p>}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {totals.gwa !== null && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-surface-alt px-4 py-3 text-sm">
          <span className="meta-label">{term.name} GWA</span>
          <span className="font-semibold tabular">{fmt.gwa(totals.gwa)}</span>
          <span className="text-caption text-muted-foreground tabular">
            {totals.points.toFixed(2)} pts ÷ {fmt.units(totals.units)} units
          </span>
          {standing && <Badge tone="green">{standing}</Badge>}
        </div>
      )}
    </Card>
  )
}
