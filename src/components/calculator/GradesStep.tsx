import { RollingNumber } from '@/components/RollingNumber'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowCounterClockwise, CheckCircle, Plus, Trash, WarningCircle } from '@phosphor-icons/react'
import { Field, StepNav, useFocusFirstInvalid } from './Field'
import { GLOSSARY, Term } from '@/components/Term'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { fmt } from '@/lib/copy'
import { carriedUnits, semestralStanding, semesterTotals } from '@/lib/gwa'
import { minRegularLoadFor, unitsTally } from '@/lib/results'
import { ALL_GRADES, NUMERIC_GRADES, REMOVAL_GRADES, classifyCourse, isFailingGrade, rules } from '@/lib/rules'
import { MAX_COURSES_PER_SEMESTER, MAX_SEMESTERS } from '@/lib/security'
import { blankSemester, endedNotDone, newId, nextTerm, parseNumber, removedTerms, removeSemester, restoreSemesters, semesterLabel, sortSemesters, yearLabelFor, type Course, type Semester } from '@/lib/state'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { finalGwaError, gradesIssues, ungradedCourses, type SemesterIssues } from '@/lib/validate'

export function GradesStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const { state, update } = useStore()
  const [tried, setTried] = useState(0)
  const scope = useRef<HTMLDivElement>(null)
  useFocusFirstInvalid(tried, scope)
  const issues = tried ? gradesIssues(state) : {}
  const issueCount = Object.keys(issues).length
  const semesters = sortSemesters(state.semesters)
  const done = semesters.filter((s) => s.status === 'done')
  const upcoming = semesters.filter((s) => s.status !== 'done')
  // A backup or saved copy above this size is refused on load, so the list stops here.
  const full = semesters.length >= MAX_SEMESTERS
  const terminalId = semesters.length > 0 ? semesters[semesters.length - 1].id : null

  const patch = (id: string, p: Partial<Semester>) =>
    update((s) => ({ ...s, semesters: s.semesters.map((x) => (x.id === id ? { ...x, ...p } : x)) }))

  // Marking a semester moves it to the other group, which remounts it; put focus back on its toggle.
  const [moved, setMoved] = useState<string | null>(null)
  useEffect(() => {
    if (!moved) return
    document.getElementById(`sem-${moved}`)?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
    setMoved(null)
  }, [moved])

  const setDone = (sem: Semester, value: boolean) => {
    if ((sem.status === 'done') === value) return
    patch(sem.id, {
      status: value ? 'done' : 'upcoming',
      units: sem.units || sem.plannedUnits,
      mode: value && sem.courses.some((c) => c.grade) && !sem.gwa ? 'courses' : sem.mode,
    })
    setMoved(sem.id)
  }

  // Only a finished semester with grades in it asks first; an empty or planned one goes straight away.
  const [confirming, setConfirming] = useState<Semester | null>(null)
  // The button goes with its row, so focus moves to the step heading instead of the page.
  const focusTitle = () => requestAnimationFrame(() => scope.current?.querySelector<HTMLElement>('[data-step-title]')?.focus())
  const drop = (sem: Semester) => {
    update((s) => removeSemester(s, sem.id))
    focusTitle()
  }
  const removedCount = removedTerms(state).length
  const putBack = () => {
    update((s) => restoreSemesters(s))
    focusTitle()
  }
  const remove = (sem: Semester) => {
    const hasGrades = sem.status === 'done' && (sem.gwa || sem.courses.some((c) => c.grade))
    if (hasGrades) setConfirming(sem)
    else drop(sem)
  }

  const add = (midyear: boolean) =>
    update((s) => {
      const { ay, term } = nextTerm(s.semesters, midyear)
      return { ...s, semesters: sortSemesters([...s.semesters, blankSemester(ay, term, new Date(), { status: 'upcoming', extra: true, yearLabel: yearLabelFor(ay, term, parseNumber(s.batchYear)) })]) }
    })

  // Every semester's units must add up to the program total (a graduate's record is complete as entered)
  const tally = unitsTally(state)
  const finished = state.graduated === true && upcoming.length === 0
  const unitsOff = !finished && !tally.matches
  const unitsError = tried && unitsOff && tally.total !== null ? unitsMessage(tally.sum, tally.total) : null

  const gwaError = tried ? finalGwaError(state) : null

  const next = () => {
    setTried((n) => n + 1)
    const found = gradesIssues(state)
    if (Object.keys(found).length) {
      document.getElementById(`sem-${Object.keys(found)[0]}`)?.scrollIntoView({ block: 'center' })
      return
    }
    if (unitsOff) {
      document.getElementById('units-tally')?.scrollIntoView({ block: 'center' })
      return
    }
    if (finalGwaError(state)) return
    onNext()
  }

  return (
    <Card ref={scope}>
      <CardHeader>
        <CardTitle as="h1" data-step-title tabIndex={-1}>
          Your grades so far
        </CardTitle>
        <CardDescription>
          For each finished semester, enter its <Term tip={GLOSSARY.GWA}>GWA</Term>. Not sure of it? Switch to
          Enter each course, pick your grades, and BELaude works it out.
        </CardDescription>
      </CardHeader>

      <section aria-labelledby="done-title">
        <GroupTitle id="done-title" count={done.length}>
          Finished
        </GroupTitle>
        {done.length ? (
          // Laptops: two semesters side by side only when 2+ semesters exist (no half-empty right column)
          <div className={cn(done.length >= 2 && 'lg:grid lg:grid-cols-2 lg:gap-x-12')}>
            {done.map((sem) => (
              <SemesterBlock
                key={sem.id}
                semester={sem}
                minLoad={minRegularLoadFor(sem, state)}
                isTerminal={sem.id === terminalId && upcoming.length === 0}
                showFailedField={state.studentType === 'irregular' || Boolean(sem.failedUnits)}
                issues={issues[sem.id]}
                nudgeKey={tried}
                onChange={(p) => patch(sem.id, p)}
                onDone={(v) => setDone(sem, v)}
                onRemove={() => remove(sem)}
              />
            ))}
          </div>
        ) : (
          <p className="border-b border-border py-6 text-body-sm text-muted-foreground">
            No finished semesters yet. Mark a semester Done once its grades are out.
          </p>
        )}
      </section>

      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming-title" className="mt-10">
          <GroupTitle id="upcoming-title" count={upcoming.length}>
            Still to take
          </GroupTitle>
          <p id={PLANNED_HINT} className="mt-3 max-w-[60ch] text-caption text-muted-foreground">
            Enter the units each semester will count in your GWA. Keep at least a regular load: an underload can cost
            Latin honors.
          </p>
          <ul className={cn('mt-2', upcoming.length >= 2 && 'lg:grid lg:grid-cols-2 lg:gap-x-12')}>
            {upcoming.map((sem) => (
              <UpcomingRow
                key={sem.id}
                semester={sem}
                minLoad={minRegularLoadFor(sem, state)}
                isTerminal={sem.id === terminalId}
                error={issues[sem.id]?.units}
                onChange={(p) => patch(sem.id, p)}
                onDone={(v) => setDone(sem, v)}
                onRemove={() => remove(sem)}
              />
            ))}
          </ul>
        </section>
      )}

      {!finished && tally.total !== null && (
        <div
          id="units-tally"
          className={cn('mt-8 rounded-lg px-4 py-3 text-body-sm', unitsError ? 'bg-maroon-tint/60' : 'bg-surface-alt')}
        >
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular">
            <span className="text-muted-foreground">
              {tally.creditedUnits > 0 ? 'UP curriculum units:' : 'Curriculum units:'}
            </span>
            <span>
              {fmt.units(tally.passedDone)} {tally.failedUnits > 0 ? 'passed' : 'finished'} + {fmt.units(tally.planned)} still to take ={' '}
              <strong className={cn('font-semibold', unitsError && 'text-up-maroon')}>{fmt.units(tally.sum)}</strong> of{' '}
              {fmt.units(tally.total)}
            </span>
            {tally.matches && (
              <span className="inline-flex items-center gap-1 text-up-green">
                <CheckCircle aria-hidden weight="fill" className="size-4" /> Adds up
              </span>
            )}
          </p>
          {(tally.failedUnits > 0 || tally.creditedUnits > 0) && (
            <p className="mt-1 text-caption text-muted-foreground tabular">
              {tally.failedUnits > 0 && `Total units counted in your final GWA: ${fmt.units(tally.gwaSum)} (includes ${fmt.units(tally.failedUnits)} failed/retake units). `}
              {tally.creditedUnits > 0 && `${fmt.units(tally.creditedUnits)} credited units from outside UP are excluded from your UP GWA.`}
            </p>
          )}
          {/* Neutral while the student is still typing; red once they try to continue */}
          {!tally.matches && (
            <p className={cn('mt-1 text-caption', unitsError ? 'text-up-maroon' : 'text-muted-foreground')}>{unitsMessage(tally.sum, tally.total)}</p>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" size="sm" disabled={full} onClick={() => add(false)}>
          <Plus aria-hidden /> Add a semester
        </Button>
        <Button variant="outline" size="sm" disabled={full} onClick={() => add(true)}>
          <Plus aria-hidden /> Add a midyear term
        </Button>
        {removedCount > 0 && (
          <Button variant="outline" size="sm" disabled={semesters.length + removedCount > MAX_SEMESTERS} onClick={putBack}>
            <ArrowCounterClockwise aria-hidden /> Put back {removedCount} removed {removedCount === 1 ? 'semester' : 'semesters'}
          </Button>
        )}
      </div>
      <p className="mt-3 text-caption text-muted-foreground">
        {full && `BELaude can hold up to ${MAX_SEMESTERS} semesters. `}
        Took a leave of absence, shifted, or need a 5th year? Add or remove semesters so the list matches your plan.
      </p>

      <StepNav
        onBack={onBack}
        onNext={next}
        nextLabel="See my roadmap"
        error={
          issueCount ? `Check the highlighted ${issueCount === 1 ? 'semester' : `${issueCount} semesters`} before continuing.` : (unitsError ?? gwaError)
        }
      />

      <ConfirmDialog
        open={confirming !== null}
        title={confirming ? `Remove ${semesterLabel(confirming)}?` : ''}
        description="The grades you entered for it will be deleted from this device."
        confirmLabel="Remove semester"
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) drop(confirming)
          setConfirming(null)
        }}
      />
    </Card>
  )
}

const PLANNED_HINT = 'planned-hint'

function unitsMessage(sum: number, total: number): string {
  const diff = Math.round(Math.abs(total - sum) * 100) / 100
  return sum < total
    ? `${fmt.units(diff)} units short of your program’s ${fmt.units(total)}. Add them to a semester, or fix the total in step 1.`
    : `${fmt.units(diff)} units over your program’s ${fmt.units(total)}. Take them off a semester, or fix the total in step 1.`
}

function GroupTitle({ id, count, children }: { id: string; count: number; children: ReactNode }) {
  return (
    <h2 id={id} className="flex items-baseline gap-2 border-b border-border pb-3 text-lg">
      {children}
      <span className="tabular text-body-sm text-muted-foreground">
        {count} {count === 1 ? 'semester' : 'semesters'}
      </span>
    </h2>
  )
}

/** Done / Not yet toggle and the remove button, shared by both groups. */
function SemesterControls({ label, isDone, onDone, onRemove }: { label: string; isDone: boolean; onDone: (v: boolean) => void; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <div role="group" aria-label={`Is ${label} done?`} className="inline-flex rounded-[7px] border border-input p-0.5">
        {[
          { v: true, t: 'Done' },
          { v: false, t: 'Not yet' },
        ].map(({ v, t }) => (
          <button
            key={t}
            type="button"
            aria-pressed={isDone === v}
            onClick={() => onDone(v)}
            className={cn(
              'min-h-11 rounded-[4px] px-3 text-caption transition-colors duration-150 sm:min-h-9 pointer-coarse:min-h-11',
              isDone === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={onRemove}>
        <Trash aria-hidden className="size-4" />
      </Button>
    </div>
  )
}

/** A semester still to take: one row with its expected units. The shared hint sits above the list. */
function UpcomingRow({
  semester: s,
  minLoad,
  isTerminal,
  error,
  onChange,
  onDone,
  onRemove,
}: {
  semester: Semester
  minLoad: number
  isTerminal: boolean
  error?: string
  onChange: (p: Partial<Semester>) => void
  onDone: (v: boolean) => void
  onRemove: () => void
}) {
  const label = semesterLabel(s)
  const id = `planned-${s.id}`
  const unitsVal = parseNumber(s.plannedUnits)
  const isLight = s.term !== 3 && unitsVal !== null && unitsVal > 0 && unitsVal < minLoad
  return (
    <li
      id={`sem-${s.id}`}
      className="grid grid-cols-1 items-center gap-x-4 gap-y-2 border-b border-border py-4 sm:grid-cols-[1fr_9rem_auto]"
    >
      <div className="min-w-0">
        <h3 className="text-lg leading-tight">{label}</h3>
        {s.yearLabel && <p className="text-caption text-muted-foreground">{s.yearLabel}</p>}
        {endedNotDone(s, new Date()) && <p className="text-caption text-up-maroon">Ended. Mark it Done once your grades are out.</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:contents">
        <div className="w-32 shrink-0 sm:col-start-2 sm:row-start-1 sm:w-auto">
          <label htmlFor={id} className="sr-only">
            Expected units for {label}
          </label>
          <div className="relative">
            <Input
              id={id}
              inputMode="decimal"
              autoComplete="off"
              placeholder="18"
              className="pr-14 tabular"
              value={s.plannedUnits}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : PLANNED_HINT}
              onChange={(e) => onChange({ plannedUnits: e.target.value, plannedAuto: false })}
            />
            <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-caption text-muted-foreground">
              units
            </span>
          </div>
          {error && (
            <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-caption text-up-maroon">
              <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}
        </div>
        <div className="sm:col-start-3 sm:row-start-1">
          <SemesterControls label={label} isDone={false} onDone={onDone} onRemove={onRemove} />
        </div>
      </div>
      {isLight && (
        <div className="sm:col-span-3">
          {isTerminal ? (
            <p className="text-caption text-muted-foreground">
              Final graduating semester: underloads are exempt under UP Code Art. 414.
            </p>
          ) : (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-caption text-muted-foreground">
              <input
                type="checkbox"
                checked={Boolean(s.underloadExcused)}
                onChange={(e) => onChange({ underloadExcused: e.target.checked })}
                className="size-4 shrink-0 accent-up-maroon"
              />
              Approved underload permit (below {minLoad} units)
            </label>
          )}
        </div>
      )}
    </li>
  )
}

function SemesterBlock({
  semester: s,
  minLoad,
  isTerminal,
  showFailedField,
  issues,
  nudgeKey,
  onChange,
  onDone,
  onRemove,
}: {
  semester: Semester
  minLoad: number
  isTerminal: boolean
  showFailedField: boolean
  issues?: SemesterIssues
  nudgeKey: number
  onChange: (p: Partial<Semester>) => void
  onDone: (v: boolean) => void
  onRemove: () => void
}) {
  const label = semesterLabel(s)
  const ids = { gwa: `gwa-${s.id}`, units: `units-${s.id}`, failed: `failed-${s.id}` }
  const [revealFailed, setRevealFailed] = useState(showFailedField)

  return (
    <section id={`sem-${s.id}`} aria-labelledby={`sem-${s.id}-title`} className="border-b border-border py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={`sem-${s.id}-title`} className="text-xl">
            {label}
          </h3>
          {s.yearLabel && <p className="text-caption text-muted-foreground">{s.yearLabel}</p>}
        </div>
        <SemesterControls label={label} isDone onDone={onDone} onRemove={onRemove} />
      </div>

      <Tabs value={s.mode} onValueChange={(v) => onChange({ mode: v as Semester['mode'] })} className="mt-5">
        <TabsList>
          <TabsTrigger value="gwa">I know my GWA</TabsTrigger>
          <TabsTrigger value="courses">Enter each course</TabsTrigger>
        </TabsList>
        <TabsContent value="gwa">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={ids.gwa} label="Semester GWA" error={issues?.gwa} nudgeKey={nudgeKey}>
              <Input
                id={ids.gwa}
                inputMode="decimal"
                placeholder="e.g. 1.50"
                className="tabular"
                value={s.gwa}
                aria-invalid={!!issues?.gwa}
                onChange={(e) => onChange({ gwa: e.target.value })}
              />
            </Field>
            <Field id={ids.units} label="Units counted in GWA" hint="Leave out PE, HK, PATHFit, and NSTP." error={issues?.units} nudgeKey={nudgeKey}>
              <Input
                id={ids.units}
                inputMode="decimal"
                placeholder="e.g. 18"
                className="tabular"
                value={s.units}
                aria-invalid={!!issues?.units}
                onChange={(e) => onChange({ units: e.target.value, unitsAuto: false })}
              />
            </Field>
          </div>
          {revealFailed || showFailedField ? (
            <div className="mt-4">
              <Field
                id={ids.failed}
                label="Failed (5.00) units included above (optional)"
                hint="Enter e.g. 3 if a 3-unit subject in this semester was 5.00 so BELaude counts both the failure and the retake."
                error={issues?.failed}
                nudgeKey={nudgeKey}
              >
                <Input
                  id={ids.failed}
                  inputMode="decimal"
                  placeholder="0"
                  className="max-w-36 tabular"
                  value={s.failedUnits ?? ''}
                  aria-invalid={!!issues?.failed}
                  onChange={(e) => onChange({ failedUnits: e.target.value })}
                />
              </Field>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealFailed(true)}
              className="mt-3 inline-flex min-h-11 items-center text-caption text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
            >
              Had a failed (5.00) subject this semester?
            </button>
          )}
          <SemesterSummary semester={s} minLoad={minLoad} isTerminal={isTerminal} onExcuse={(v) => onChange({ underloadExcused: v })} />
        </TabsContent>
        <TabsContent value="courses">
          <CourseTable semester={s} issues={issues} onChange={onChange} />
          <SemesterSummary semester={s} minLoad={minLoad} isTerminal={isTerminal} onExcuse={(v) => onChange({ underloadExcused: v })} showWorking />
        </TabsContent>
      </Tabs>
    </section>
  )
}

function courseInput(c: Course) {
  return { code: c.code, units: parseNumber(c.units), grade: c.grade, expectedGrade: c.expectedGrade, countsInGWA: c.countsInGWA }
}

function CourseTable({ semester: s, issues, onChange }: { semester: Semester; issues?: SemesterIssues; onChange: (p: Partial<Semester>) => void }) {
  const prefilled = s.coursesAuto !== undefined
  // Once touched, the list is the student's: a rebuild must not put the study plan's version back.
  const setCourses = (courses: Course[]) => onChange({ courses, ...(prefilled ? { coursesAuto: false } : {}) })
  const setCourse = (id: string, p: Partial<Course>) => setCourses(s.courses.map((c) => (c.id === id ? { ...c, ...p } : c)))
  const addCourse = () => setCourses([...s.courses, { id: newId('c'), code: '', title: '', units: '3', grade: '', expectedGrade: '' }])
  const list = useRef<HTMLDivElement>(null)
  const removeCourse = (id: string) => {
    const at = s.courses.findIndex((c) => c.id === id)
    setCourses(s.courses.filter((c) => c.id !== id))
    // The button goes with its row, so focus moves to the next row's, or to "Add a course" when none is left.
    requestAnimationFrame(() => {
      const left = list.current?.querySelectorAll<HTMLElement>('[data-remove-course]')
      ;(left?.[Math.min(at, left.length - 1)] ?? list.current?.querySelector<HTMLElement>('[data-add-course]'))?.focus()
    })
  }
  const graded = s.courses.filter((c) => c.grade).length
  const ungraded = ungradedCourses(s)

  return (
    <div ref={list}>
      {prefilled && s.courses.length > 0 && (
        <p className="mb-4 max-w-[60ch] text-caption text-muted-foreground">
          These courses come from your study plan. Fix any that differ from what you took, then pick your grades. PE and
          NSTP are left out because they don’t count in your GWA.
        </p>
      )}
      <div className="hidden grid-cols-[1fr_5.5rem_7rem_2.75rem] gap-2 pb-2 sm:grid" aria-hidden>
        <span className="meta-label">Course</span>
        <span className="meta-label">Units</span>
        <span className="meta-label">Grade</span>
      </div>
      <ul className={cn('space-y-3', prefilled ? 'space-y-5 sm:space-y-4' : 'sm:space-y-2')}>
        {s.courses.map((c) => {
          const t = classifyCourse(courseInput(c))
          const excluded = t.kind === 'excluded' && !['Dropped'].includes(t.label) && !t.label.startsWith('Grade')
          const error = issues?.courses?.[c.id]
          const name = c.code || 'this course'
          return (
            <li key={c.id} className="row-in">
              <div className={cn('grid grid-cols-[5.5rem_1fr_2.75rem] gap-2 sm:grid-cols-[1fr_5.5rem_7rem_2.75rem]', excluded && 'opacity-60')}>
                <Input
                  aria-label="Course code"
                  maxLength={40}
                  aria-describedby={c.title ? `title-${c.id}` : undefined}
                  placeholder="e.g. CMSC 11"
                  className="col-span-3 sm:col-span-1"
                  value={c.code}
                  // The title belongs to the study plan's course, so it goes once the code changes.
                  onChange={(e) => setCourse(c.id, { code: e.target.value, title: '' })}
                />
                {c.title && (
                  <p id={`title-${c.id}`} className="col-span-3 -mt-1 text-caption text-muted-foreground sm:order-last sm:col-span-4">
                    {c.title}
                  </p>
                )}
                <div className="relative">
                  <Input
                    aria-label={`Units for ${name}`}
                    aria-describedby={error ? `err-${c.id}` : undefined}
                    inputMode="decimal"
                    autoComplete="off"
                    className="pr-11 tabular"
                    value={c.units}
                    aria-invalid={!!error}
                    onChange={(e) => setCourse(c.id, { units: e.target.value })}
                  />
                  <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-caption text-muted-foreground">
                    units
                  </span>
                </div>
                <NativeSelect aria-label={`Grade for ${name}`} value={c.grade} className="tabular" onChange={(e) => setCourse(c.id, { grade: e.target.value, expectedGrade: '' })}>
                  <option value="">Grade</option>
                  {ALL_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </NativeSelect>
                <Button variant="ghost" size="icon" data-remove-course aria-label={`Remove ${name}`} onClick={() => removeCourse(c.id)}>
                  <Trash aria-hidden className="size-4" />
                </Button>
              </div>
              <CourseNote course={c} treatment={t} error={error} onExpected={(g) => setCourse(c.id, { expectedGrade: g })} />
            </li>
          )
        })}
      </ul>
      <Button variant="outline" size="sm" className="mt-4" data-add-course disabled={s.courses.length >= MAX_COURSES_PER_SEMESTER} onClick={addCourse}>
        <Plus aria-hidden /> Add a course
      </Button>
      {s.courses.length >= MAX_COURSES_PER_SEMESTER && (
        <p className="mt-2 text-caption text-muted-foreground">A semester can hold up to {MAX_COURSES_PER_SEMESTER} courses.</p>
      )}
      {graded > 0 && ungraded > 0 && !issues?.general && (
        <p className="mt-3 text-caption text-muted-foreground">
          {ungraded === 1 ? '1 course has' : `${ungraded} courses have`} no grade yet, so {ungraded === 1 ? 'it isn’t' : 'they aren’t'} in this GWA. Remove any you didn’t take.
        </p>
      )}
      {issues?.general && (
        <p role="alert" className="mt-3 text-caption text-up-maroon">
          {issues.general}
        </p>
      )}
    </div>
  )
}

function CourseNote({
  course: c,
  treatment: t,
  error,
  onExpected,
}: {
  course: Course
  treatment: ReturnType<typeof classifyCourse>
  error?: string
  onExpected: (grade: string) => void
}) {
  if (error)
    return (
      <p id={`err-${c.id}`} className="mt-1 text-caption text-up-maroon">
        {error}
      </p>
    )
  if (c.grade.toUpperCase() === 'INC') {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
        <label htmlFor={`exp-${c.id}`}>Expected grade:</label>
        <NativeSelect id={`exp-${c.id}`} value={c.expectedGrade} className="w-28 tabular" onChange={(e) => onExpected(e.target.value)}>
          <option value="">Not sure</option>
          {NUMERIC_GRADES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </NativeSelect>
        <span>{c.expectedGrade ? 'Counted using this grade for now.' : 'Not counted until you add one.'}</span>
      </div>
    )
  }
  if (c.grade.toUpperCase() === '4.00') {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
        <label htmlFor={`rem-${c.id}`}>Removal status:</label>
        <NativeSelect id={`rem-${c.id}`} value={c.expectedGrade} className="w-full tabular sm:w-56" onChange={(e) => onExpected(e.target.value)}>
          <option value="">Pending (4.00)</option>
          {REMOVAL_GRADES.map((g) => (
            <option key={g} value={g}>
              {g === '3.00' ? 'Passed removal (3.00)' : 'Lapsed / failed (5.00)'}
            </option>
          ))}
        </NativeSelect>
        <span>
          {c.expectedGrade === '3.00'
            ? '3.00 replaces 4.00 in your GWA.'
            : c.expectedGrade === '5.00'
              ? 'Counts as 5.00; retake will also be counted.'
              : 'Counted at 4.00 until removed within 1 year (UP Form 26A).'}
        </span>
      </div>
    )
  }
  if (c.grade.toUpperCase() === '5.00') {
    return (
      <p className="mt-1 text-caption text-muted-foreground">
        5.00 counts in your GWA alongside your passing retake. BELaude adjusts your total GWA units automatically.
      </p>
    )
  }
  if (t.kind === 'excluded') return <p className="mt-1 text-caption text-muted-foreground">{t.label}: not counted in GWA.</p>
  if (t.kind === 'pending' && t.reason === 'thesis-s') {
    return <p className="mt-1 text-caption text-muted-foreground">S in thesis or SP: counts at your final thesis grade once you enter it.</p>
  }
  return null
}

/** The semester’s computed GWA, with the working when entered per course, and its scholar standing. */
function SemesterSummary({
  semester: s,
  minLoad,
  isTerminal,
  onExcuse,
  showWorking = false,
}: {
  semester: Semester
  minLoad: number
  isTerminal: boolean
  onExcuse: (v: boolean) => void
  showWorking?: boolean
}) {
  const totals =
    s.mode === 'gwa'
      ? semesterTotals({ mode: 'gwa', gwa: parseNumber(s.gwa), units: parseNumber(s.units), failedUnits: parseNumber(s.failedUnits ?? '') })
      : semesterTotals({ mode: 'courses', courses: s.courses.map(courseInput) })
  // Halfway through a prefilled list, the load looks light and the GWA isn't final: hold the verdicts.
  const partial = s.mode === 'courses' && ungradedCourses(s) > 0
  const failing =
    s.mode === 'courses' ? s.courses.some((c) => isFailingGrade(c.grade, rules, c.expectedGrade)) : totals.failedUnits > 0
  const standing = semestralStanding(totals.gwa, totals.units, s.term === 3 ? 'midyear' : 'regular', failing, rules, {
    hasPendingInc: totals.pendingInc > 0 || partial,
    minUnits: minLoad,
  })

  if (totals.gwa === null) return null
  const carried = carriedUnits(totals)
  const underload = !partial && s.term !== 3 && carried < minLoad - 1e-9
  return (
    <>
      {/* Per-course entry: read the label, GWA and award out together when they change. A typed GWA is not echoed back. */}
      <div
        aria-live={s.mode === 'courses' ? 'polite' : undefined}
        aria-atomic
        className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-surface-alt px-4 py-3 text-sm"
      >
        <span className="meta-label">Semester GWA</span>
        <span className="tabular text-base font-medium">
          <RollingNumber value={fmt.gwa(totals.gwa)} />
        </span>
        {showWorking && (
          <span className="tabular text-caption text-muted-foreground">
            {totals.points.toFixed(2)} grade points ÷ {fmt.units(totals.units)} units
          </span>
        )}
        {standing && (
          <Badge key={standing} tone="green" className="seq-pop" title="Unofficial guide. Your college confirms semester awards.">
            {standing}
          </Badge>
        )}
      </div>
      {underload && (
        <div className="mt-2 space-y-1.5 text-caption text-muted-foreground">
          {isTerminal ? (
            <p>Final graduating semester: underloads are exempt under UP Code Art. 414.</p>
          ) : (
            <>
              <p>
                {fmt.units(carried)} units is below the {minLoad}-unit normal load for this term (excluding PE, HK, PATHFit, and NSTP). An unexcused underload can cost Latin honors.
              </p>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-foreground">
                <input
                  type="checkbox"
                  checked={Boolean(s.underloadExcused)}
                  onChange={(e) => onExcuse(e.target.checked)}
                  className="size-4 shrink-0 accent-up-maroon"
                />
                I had an approved underload permit for this semester
              </label>
            </>
          )}
        </div>
      )}
    </>
  )
}
