import { useRef, useState } from 'react'
import { UploadSimple, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { readGradeImages } from '@/lib/gradeImage'
import { MAX_SHEET_BYTES, applyGradeSheet, planGradeSheet, readGradeSheet, type GradeSheet } from '@/lib/gradeSheet'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Asks whether the student has their grades as a file or picture and, if so, fills the calculator from it. */
export function SheetImport({ hasFile, onAnswer }: { hasFile: boolean | null; onAnswer: (v: boolean) => void }) {
  const { state, replace } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<(GradeSheet & { fromPicture: boolean }) | null>(null)
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null)

  const plan = found && planGradeSheet(state, found)
  const hasGrades = state.semesters.some((s) => s.gwa !== '' || s.plannedGwa !== '' || s.courses.some((c) => c.grade !== ''))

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
      setStatus(null)
      setFound({ ...sheet, fromPicture })
    } catch (e) {
      fail(e)
    }
    setReading(false)
    // Lets the same file be picked again after fixing it
    if (file.current) file.current.value = ''
  }

  const load = () => {
    if (!found) return
    setFound(null)
    try {
      const next = applyGradeSheet(state, found)
      replace(next)
      if (next.step === 0) setStatus({ error: false, text: 'Grades imported. Now choose your program below, or enter your total units.' })
      window.scrollTo({ top: 0 })
    } catch (e) {
      fail(e)
    }
  }

  return (
    <fieldset className={cn(hasFile !== null && 'border-b border-border pb-6')}>
      <legend className="mb-2 text-body-sm font-medium">Do you have an Excel file or screenshot of your grades?</legend>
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

      {hasFile && (
        <div className="mt-3 rounded-lg bg-surface-alt p-4">
          <p className="max-w-[60ch] text-caption text-muted-foreground">
            Import it in any layout. BELaude works out your semesters, courses and grades, and fills what’s missing from its
            study plans. It’s read on this device and never uploaded.
          </p>
          <Button variant="outline" size="sm" className="mt-3" disabled={reading} onClick={() => file.current?.click()}>
            <UploadSimple aria-hidden /> Import spreadsheet or screenshots
          </Button>
          <input
            ref={file}
            type="file"
            accept=".xlsx,image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => void pick([...(e.target.files ?? [])])}
          />
        </div>
      )}

      {/* Rendered before it has text, so screen readers announce each update */}
      <div role="status" className="mt-2 text-caption empty:mt-0">
        {status && (
          <p className={cn('flex items-start gap-1.5', status.error ? 'text-up-maroon' : 'text-up-green')}>
            {status.error && <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />}
            {status.text}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={found !== null}
        title="Import these grades?"
        description={
          found && plan && (
            <>
              {plan.program?.name ?? (found.course || 'Your grades')}, batch {plan.batch}:{' '}
              {count(plan.terms.reduce((a, t) => a + t.courses.length, 0), 'course')} in {count(plan.terms.length, 'semester')}.
              PE and NSTP are left out.
              {found.fromPicture && ' This was read from a picture, so check every course and grade on the next step.'}
              {plan.batchAssumed && ` Your file doesn’t say when you started, so batch ${plan.batch} is a guess. To change it, set it on the Batch step and import again.`}
              {plan.unplaced > 0 && ` The semester of ${count(plan.unplaced, 'course')} is a guess.`}
              {plan.noUnits > 0 && ` ${count(plan.noUnits, 'course')} had no units; add them on the next step.`}
              {found.unread > 0 && ` ${count(found.unread, 'grade')} couldn’t be read and will be blank.`}
              {!plan.program && ' You’ll choose your program or enter your total units next.'}
              {hasGrades && ' This replaces the semesters you already entered.'}
            </>
          )
        }
        confirmLabel="Import"
        onCancel={() => setFound(null)}
        onConfirm={load}
      />
    </fieldset>
  )
}
