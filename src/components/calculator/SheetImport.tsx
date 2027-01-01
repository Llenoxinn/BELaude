import { useMemo, useRef, useState } from 'react'
import { UploadSimple, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { ImportSummary } from './ImportSummary'
import { readGradeImages } from '@/lib/gradeImage'
import { MAX_SHEET_BYTES, applyGradeSheet, planGradeSheet, readGradeSheet, type GradeSheet } from '@/lib/gradeSheet'
import { buildSemesters, currentTerm, totalUnits } from '@/lib/state'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Asks whether the student has their grades as a file or picture and, if so, fills the calculator from it. */
export function SheetImport({
  hasFile,
  editing,
  onEdit,
  onAnswer,
}: {
  hasFile: boolean | null
  /** The program fields are open, so the summary stays out of the way. */
  editing: boolean
  onEdit: () => void
  onAnswer: (v: boolean) => void
}) {
  const { state, update, replace } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<(GradeSheet & { fromPicture: boolean }) | null>(null)
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null)

  /** The year picked in the summary, for a file that doesn't give one. */
  const [year, setYear] = useState('')
  const pending = useMemo(() => {
    if (!found) return null
    const from = year ? { ...state, batchYear: year } : state
    return { plan: planGradeSheet(from, found), next: applyGradeSheet(from, found) }
  }, [found, state, year])

  const hasGrades = state.semesters.some((s) => s.gwa !== '' || s.plannedGwa !== '' || s.courses.some((c) => c.grade !== ''))
  // A file imported earlier, or details typed in: nothing left to ask for
  const filled =
    totalUnits(state) !== null &&
    state.batchYear !== '' &&
    state.semesters.some((s) => s.status === 'done' && (s.gwa !== '' || s.courses.some((c) => c.grade !== '')))

  const fail = (e: unknown) => {
    const text = e instanceof Error && /^(This file|BELaude|A semester)/.test(e.message) ? e.message : 'That file could not be read.'
    setStatus({ error: true, text })
  }

  const pick = async (files: File[]) => {
    if (!files.length) return
    const fromPicture = files.every((f) => f.type.startsWith('image/'))
    setStatus(fromPicture ? { error: false, text: 'Reading your picture. This can take a minute the first time.' } : null)
    setReading(true)
    try {
      if (!fromPicture && files.length > 1) throw new Error('This file pick is mixed. Choose one spreadsheet, or only pictures.')
      if (!fromPicture && files[0].size > MAX_SHEET_BYTES) throw new Error('This file is too large to be a grade sheet (max 2 MB).')
      const sheet = fromPicture ? await readGradeImages(files) : await readGradeSheet(await files[0].arrayBuffer())
      // Fails here, with a message, rather than while drawing the summary
      applyGradeSheet(state, sheet)
      setStatus(null)
      setYear('')
      setFound({ ...sheet, fromPicture })
    } catch (e) {
      fail(e)
    }
    setReading(false)
    // Lets the same file be picked again after fixing it
    if (file.current) file.current.value = ''
  }

  const use = (edit: boolean) => {
    if (!pending) return
    setFound(null)
    replace(edit ? { ...pending.next, step: 0 } : pending.next)
    if (edit) onEdit()
    else window.scrollTo({ top: 0 })
  }

  const toGrades = () => {
    update((s) => ({ ...s, step: 2, semesters: buildSemesters(s) }))
    window.scrollTo({ top: 0 })
  }

  const choose = () => file.current?.click()
  const another = (
    <Button variant="ghost" size="sm" disabled={reading} onClick={choose}>
      Choose another file
    </Button>
  )

  const notes: string[] = []
  if (found && pending) {
    const { plan } = pending
    if (found.fromPicture) notes.push('This was read from a picture, so check every course and grade.')
    if (plan.batchAssumed) notes.push('Your file doesn’t say what year you started, so check the year.')
    if (plan.unplaced > 0) notes.push(`The semester of ${count(plan.unplaced, 'course')} is a guess.`)
    if (plan.noUnits > 0) notes.push(`${count(plan.noUnits, 'course')} had no units. Add them on the Grades step.`)
    if (found.unread > 0) notes.push(`${count(found.unread, 'grade')} couldn’t be read and will be blank.`)
    if (hasGrades) notes.push('Using these replaces the semesters you already entered.')
  }
  const undated = found !== null && found.studentYear === null && found.rows.every((r) => r.ay === null)
  const thisYear = currentTerm(new Date()).ay
  const years = [...new Set([...Array.from({ length: 8 }, (_, i) => String(thisYear - i)), pending?.next.batchYear ?? String(thisYear)])].sort().reverse()
  const showSaved = !found && !editing && filled

  // The rule separates the question from the fields, when there are fields
  return (
    <fieldset className={cn((hasFile === false || editing) && 'border-b border-border pb-6')}>
      <legend className="mb-2 text-body-sm font-medium">Do you have an Excel file or an image of your grades?</legend>
      <div className="inline-flex rounded-[7px] border border-input p-0.5">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={hasFile === v}
            onClick={() => onAnswer(v)}
            className={cn(
              'min-h-11 min-w-16 rounded-[4px] px-3 text-caption transition-colors duration-150 sm:min-h-9 pointer-coarse:min-h-11',
              hasFile === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {v ? 'Yes' : 'No'}
          </button>
        ))}
      </div>

      {hasFile && !pending && !showSaved && (
        <div className="mt-3 rounded-lg bg-surface-alt p-4">
          <p className="max-w-[60ch] text-caption text-muted-foreground">
            Import it in any layout. BELaude works out your semesters, courses and grades, and fills what’s missing from its
            study plans. It’s read on this device and never uploaded.
          </p>
          <Button variant="outline" size="sm" className="mt-3" disabled={reading} onClick={choose}>
            <UploadSimple aria-hidden /> Import spreadsheet or images
          </Button>
        </div>
      )}

      {hasFile && found && pending && (
        <ImportSummary
          data={pending.next}
          school={found.school}
          course={found.course}
          notes={notes}
          year={
            undated ? (
              <NativeSelect aria-label="Year started" value={pending.next.batchYear} onChange={(e) => setYear(e.target.value)}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </NativeSelect>
            ) : undefined
          }
        >
          {pending.next.step === 2 ? (
            <>
              <Button size="sm" onClick={() => use(false)}>
                Looks right, continue
              </Button>
              <Button variant="outline" size="sm" onClick={() => use(true)}>
                Edit details
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => use(true)}>
              Add the missing details
            </Button>
          )}
          {another}
        </ImportSummary>
      )}

      {hasFile && showSaved && (
        <ImportSummary data={state} notes={[]}>
          <Button size="sm" onClick={toGrades}>
            Looks right, continue
          </Button>
          <Button variant="outline" size="sm" onClick={onEdit}>
            Edit details
          </Button>
          {another}
        </ImportSummary>
      )}

      <input
        ref={file}
        type="file"
        accept=".xlsx,image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => void pick([...(e.target.files ?? [])])}
      />

      {/* Rendered before it has text, so screen readers announce each update */}
      <div role="status" className="mt-2 text-caption empty:mt-0">
        {status && (
          <p className={cn('flex items-start gap-1.5', status.error ? 'text-up-maroon' : 'text-up-green')}>
            {status.error && <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />}
            {status.text}
          </p>
        )}
      </div>
    </fieldset>
  )
}
