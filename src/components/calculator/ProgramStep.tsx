import { useRef, useState } from 'react'
import { ArrowSquareOut, CheckCircle, Flag, Info, PencilSimple } from '@phosphor-icons/react'
import { Field, StepNav, useFocusFirstInvalid } from './Field'
import { SheetImport } from './SheetImport'
import { ReportButton } from '@/components/ReportDialog'
import { GLOSSARY, Term } from '@/components/Term'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { campuses, notCounted, programGwaUnits } from '@/lib/programs'
import { safeExternalUrl } from '@/lib/security'
import { formatDate, yearRanges } from '@/lib/site'
import type { Program } from '@/lib/programs'
import { activeProgram, OTHER_CAMPUS, parseNumber, type StudentType } from '@/lib/state'
import { rules } from '@/lib/rules'
import { useStore } from '@/lib/store'
import { programErrors } from '@/lib/validate'

export function ProgramStep({ onNext }: { onNext: () => void }) {
  const { state, update } = useStore()
  const [tried, setTried] = useState(0)
  /** Yes or No to the grade file question; the rest of the step waits for it. */
  const [hasFile, setHasFile] = useState<boolean | null>(null)
  const scope = useRef<HTMLDivElement>(null)
  useFocusFirstInvalid(tried, scope)
  const campus = campuses.find((c) => c.campusId === state.campusId)
  const program = activeProgram(state)
  const showCustom = !program && (state.campusId === OTHER_CAMPUS || !campus?.programs.length || state.programId === '')
  const errors = tried ? programErrors(state) : {}

  const setCustom = (patch: Partial<typeof state.custom>) => update((s) => ({ ...s, custom: { ...s.custom, ...patch } }))

  // Grades belong to the student, so a program switch keeps them, but it asks: someone trying out
  // another program usually wants a clean slate.
  const hasGrades = state.semesters.some((x) => x.gwa.trim() !== '' || x.plannedGwa.trim() !== '' || x.courses.some((c) => c.grade !== ''))
  const [askFresh, setAskFresh] = useState(false)
  const changeProgram = (patch: { campusId?: string; programId: string }) => {
    const changed = patch.programId !== state.programId || (patch.campusId !== undefined && patch.campusId !== state.campusId)
    update((s) => ({ ...s, ...patch }))
    if (changed && hasGrades) setAskFresh(true)
  }

  const useOwnNumbers = () => {
    if (!program) return
    update((s) => ({
      ...s,
      campusId: OTHER_CAMPUS,
      programId: '',
      custom: {
        totalUnits: String(programGwaUnits(program)),
        semesters: String(program.semesters.filter((p) => p.kind === 'regular').length),
      },
    }))
  }

  const next = () => {
    setTried((n) => n + 1)
    if (!Object.keys(programErrors(state)).length) onNext()
  }

  return (
    <Card ref={scope}>
      <CardHeader>
        <CardTitle as="h1" data-step-title tabIndex={-1}>
          Which program are you in?
        </CardTitle>
        <CardDescription>This sets how many units your GWA is counted over.</CardDescription>
      </CardHeader>

      <div className="space-y-6">
        <SheetImport hasFile={hasFile} onAnswer={setHasFile} />

        {hasFile !== null && (
          <>
            <Field id="campus" label="Campus">
              <NativeSelect
                id="campus"
                value={state.campusId}
                onChange={(e) => changeProgram({ campusId: e.target.value, programId: '' })}
              >
                {campuses.map((c) => (
                  <option key={c.campusId} value={c.campusId}>
                    {c.campus}
                  </option>
                ))}
                <option value={OTHER_CAMPUS}>Other campus, or I’d rather use my own numbers</option>
              </NativeSelect>
            </Field>

            {campus && campus.programs.length > 0 && (
              <Field id="program" label="Degree program">
                <NativeSelect id="program" value={state.programId} onChange={(e) => changeProgram({ programId: e.target.value })}>
                  <option value="">Choose your program, or enter your own numbers below</option>
                  {campus.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}

            {campus && campus.programs.length === 0 && (
              <p className="rounded-lg bg-surface-alt p-4 text-sm text-muted-foreground">
                {campus.campus} programs are still being added and checked against the official prospectus. For now, enter your
                program’s numbers below. They’re on your prospectus or checklist.
              </p>
            )}

            {program && <ProgramSummary program={program} onEdit={useOwnNumbers} />}

            {showCustom && (
              <div className="grid gap-6 sm:grid-cols-2">
                <Field
                  id="total-units"
                  label={
                    <>
                      Total <Term tip={GLOSSARY.units}>units</Term> counted in your GWA
                    </>
                  }
                  hint="Leave out PE, HK, PATHFit, and NSTP units."
                  error={errors.totalUnits}
                  nudgeKey={tried}
                >
                  <Input
                    id="total-units"
                    inputMode="decimal"
                    placeholder="e.g. 150"
                    className="tabular"
                    value={state.custom.totalUnits}
                    aria-invalid={!!errors.totalUnits}
                    onChange={(e) => setCustom({ totalUnits: e.target.value })}
                  />
                </Field>
                <Field
                  id="semesters"
                  label="Regular semesters in your program"
                  hint="Usually 8 for a four-year program. Midyear terms can be added later."
                  error={errors.semesters}
                  nudgeKey={tried}
                >
                  <Input
                    id="semesters"
                    inputMode="numeric"
                    placeholder="8"
                    className="tabular"
                    value={state.custom.semesters}
                    aria-invalid={!!errors.semesters}
                    onChange={(e) => setCustom({ semesters: e.target.value })}
                  />
                </Field>
              </div>
            )}

            <StudentSituation
              studentType={state.studentType}
              creditedUnits={state.creditedUnits}
              curriculumUnits={program ? programGwaUnits(program) : parseNumber(state.custom.totalUnits)}
              creditedError={errors.creditedUnits}
              nudgeKey={tried}
              onTypeChange={(studentType) => update((s) => ({ ...s, studentType }))}
              onCreditedChange={(creditedUnits) => update((s) => ({ ...s, creditedUnits }))}
            />
          </>
        )}
      </div>

      {hasFile !== null && <StepNav onNext={next} />}

      <ConfirmDialog
        open={askFresh}
        title="Keep the grades you entered?"
        description="You switched programs, and your grades are still saved. Keep them for the new program, or start fresh with an empty list. Your batch year stays either way."
        cancelLabel="Keep my grades"
        confirmLabel="Start fresh"
        onCancel={() => setAskFresh(false)}
        onConfirm={() => {
          setAskFresh(false)
          update((s) => ({ ...s, semesters: [], removed: null, graduated: null, officialGwa: '', focusTier: '' }))
        }}
      />
    </Card>
  )
}


/**
 * Confirms the chosen program: its name, the two numbers the math uses, anything that changes
 * them, where they came from, and a way out for students on a different curriculum.
 */
function ProgramSummary({ program, onEdit }: { program: Program; onEdit: () => void }) {
  const gwaUnits = programGwaUnits(program)
  const left = program.semesters.flatMap(notCounted)
  const regular = program.semesters.filter((s) => s.kind === 'regular').length
  const midyear = program.semesters.length - regular
  const notes = [
    left.length > 0 &&
      `${left.map((c) => c.code).join(' and ')} (${left.reduce((a, c) => a + c.units, 0)} units) ${left.length > 1 ? 'are' : 'is'} marked non-GWA in this study plan.`,
    program.note,
  ].filter((n): n is string => Boolean(n))

  return (
    <section aria-labelledby="program-summary" className="rounded-lg border border-border">
      <div className="p-5 sm:p-6">
        <h2 id="program-summary" className="text-2xl">
          {program.name}
        </h2>
        {program.college && <p className="mt-1 text-body-sm text-muted-foreground">{program.college}</p>}

        <dl className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <dt className="meta-label">Units in your GWA</dt>
            <dd className="mt-2 font-display text-[2.5rem] leading-none tabular">{gwaUnits}</dd>
            {gwaUnits !== program.totalUnits && (
              <dd className="mt-1.5 text-caption text-muted-foreground">of {program.totalUnits} in the study plan</dd>
            )}
          </div>
          <div>
            <dt className="meta-label">Semesters</dt>
            <dd className="mt-2 font-display text-[2.5rem] leading-none tabular">{regular}</dd>
            {midyear > 0 && (
              <dd className="mt-1.5 text-caption text-muted-foreground">
                plus {midyear} midyear term{midyear > 1 ? 's' : ''}
              </dd>
            )}
          </div>
        </dl>
      </div>

      <ul className="space-y-2.5 border-t border-border px-5 py-4 text-caption sm:px-6">
        <li className="flex gap-2.5">
          <CheckCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-up-green" />
          PE, HK, PATHFit, and NSTP are already left out. Numerically graded 199 courses are included.
        </li>
        {notes.map((note) => (
          <li key={note} className="flex gap-2.5 text-muted-foreground">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            {note}
          </li>
        ))}
        <li className="pl-[1.625rem] text-muted-foreground">
          From the{' '}
          {(() => {
            const safeSource = safeExternalUrl(program.source)
            return safeSource ? (
              <a
                href={safeSource}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground underline decoration-border underline-offset-[3px] hover:decoration-current"
              >
                UP Cebu study plan
                <ArrowSquareOut aria-hidden className="ml-0.5 inline size-3.5 align-[-2px]" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span className="text-foreground">UP Cebu study plan</span>
            )
          })()}
          {program.curriculum && ` (${yearRanges(program.curriculum)})`}, retrieved {formatDate(program.retrievedOn)}.
        </li>
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-5 py-3 sm:px-6">
        <p className="text-caption text-muted-foreground">Different curriculum for your batch?</p>
        <div className="flex flex-wrap items-center gap-x-4">
          <ReportButton
            className="inline-flex min-h-11 items-center gap-1.5 text-caption text-muted-foreground hover:text-foreground"
            spec={{
              title: 'Report a study plan error',
              subject: `BELaude: study plan error (${program.name})`,
              facts: [
                ['Program', program.name],
                ['Curriculum', program.curriculum ? yearRanges(program.curriculum) : 'Not listed'],
                ['Units BELaude uses', String(programGwaUnits(program))],
              ],
              noteLabel: 'What’s wrong?',
              notePlaceholder: 'For example: 4th year, 2nd sem should be 15 units, not 12.',
              noteRequired: true,
            }}
          >
            <Flag aria-hidden className="size-3.5" />
            <span className="link-draw">Report an error</span>
            <span className="sr-only"> in this study plan</span>
          </ReportButton>
          <Button variant="outline" size="sm" onClick={onEdit}>
            <PencilSimple aria-hidden /> Use my own numbers
          </Button>
        </div>
      </div>
    </section>
  )
}

const SITUATIONS: { id: StudentType; label: string; detail: string }[] = [
  { id: 'regular', label: 'Regular student', detail: 'Following one UP program from first year.' },
  { id: 'transferee-t2', label: 'Transferee from outside UP (T2)', detail: 'Credited units from another school reduce your UP units; outside grades do not enter your UP GWA.' },
  { id: 'shiftee', label: 'Shiftee or UP-to-UP transferee (S1/S2/T1)', detail: 'Honors use your Curriculum Weighted Average (CWA): only UP courses credited to your new curriculum count.' },
  { id: 'irregular', label: 'Irregular, delayed, or retaking a subject', detail: 'Extra years do not disqualify you, and failed (5.00) courses count alongside retakes automatically.' },
]

function StudentSituation({
  studentType,
  creditedUnits,
  curriculumUnits,
  creditedError,
  nudgeKey,
  onTypeChange,
  onCreditedChange,
}: {
  studentType: StudentType
  creditedUnits: string
  curriculumUnits: number | null
  creditedError?: string
  nudgeKey: number
  onTypeChange: (t: StudentType) => void
  onCreditedChange: (v: string) => void
}) {
  const credited = parseNumber(creditedUnits) ?? 0
  const residentUnits = curriculumUnits !== null && credited > 0 ? Math.max(0, curriculumUnits - credited) : null
  const minResident = curriculumUnits !== null ? Math.ceil(curriculumUnits * rules.residency.minUnitRatio - 1e-9) : null
  const ratio = residentUnits !== null && curriculumUnits ? residentUnits / curriculumUnits : null
  const residencyOk = ratio !== null ? ratio >= rules.residency.minUnitRatio - 1e-9 : true

  return (
    <div className="border-t border-border pt-6">
      <Field id="student-type" label="Your enrollment path">
        <NativeSelect id="student-type" value={studentType} onChange={(e) => onTypeChange(e.target.value as StudentType)}>
          {SITUATIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <p className="mt-2 max-w-[60ch] text-caption text-muted-foreground">
        {SITUATIONS.find((o) => o.id === studentType)?.detail}
      </p>

      {studentType === 'transferee-t2' && (
        <div className="mt-5 space-y-3 rounded-lg border border-border bg-surface-alt p-4 sm:p-5">
          <Field
            id="credited-units"
            label="Credited units from your previous school"
            hint="Enter only validated academic units credited to your UP checklist (exclude PE and NSTP). Leave blank or 0 if none."
            error={creditedError}
            nudgeKey={nudgeKey}
          >
            <Input
              id="credited-units"
              inputMode="decimal"
              placeholder="e.g. 24"
              className="max-w-44 bg-background tabular"
              value={creditedUnits}
              aria-invalid={!!creditedError}
              onChange={(e) => onCreditedChange(e.target.value)}
            />
          </Field>
          {residentUnits !== null && ratio !== null && minResident !== null && !creditedError && (
            <p className={`flex items-start gap-2 text-caption ${residencyOk ? 'text-up-green' : 'text-gold-ink'}`}>
              {residencyOk ? (
                <CheckCircle aria-hidden weight="fill" className="mt-0.5 size-4 shrink-0" />
              ) : (
                <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
              )}
              {residencyOk
                ? `${residentUnits} of ${curriculumUnits} units taken in UP (${Math.round(ratio * 100)}%). Meets UP’s 75% residency rule (Revised UP Code Art. 412). You must also be in residence for at least ${rules.residency.minYears} years before graduation.`
                : `${residentUnits} of ${curriculumUnits} units in UP (${Math.round(ratio * 100)}%) is below UP’s 75% residency rule (needs at least ${minResident} units in UP, plus ${rules.residency.minYears} years in residence) for Latin honors.`}
            </p>
          )}
        </div>
      )}

      {studentType === 'shiftee' && (
        <p className="mt-4 flex gap-2.5 rounded-lg bg-surface-alt p-4 text-caption text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-foreground" />
          In the Grades step, enter only the UP courses credited to your new curriculum (GEs, required courses, and approved electives), plus any failed attempts of those prescribed courses. Request a Certification of Subjects Credited from your College Secretary to confirm which courses count.
        </p>
      )}

      {studentType === 'irregular' && (
        <p className="mt-4 flex gap-2.5 rounded-lg bg-surface-alt p-4 text-caption text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-foreground" />
          In UP, both a failing 5.00 and its passing retake count in your GWA. Enter each course (or enter the failed units in GWA mode) and BELaude will adjust your total GWA units automatically. Your final graduating semester is also exempt from the 15-unit underload rule.
        </p>
      )}
    </div>
  )
}
