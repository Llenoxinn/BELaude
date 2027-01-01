import { useEffect, useRef, type ReactNode } from 'react'
import { SITUATIONS } from '@/lib/copy'
import { activeProgram, OTHER_CAMPUS, semesterLabel, totalUnits, type AppState } from '@/lib/state'

/** What the calculator holds, or is about to hold, from a grade file, for the student to check. */
export function ImportSummary({
  data,
  school,
  course,
  year,
  notes,
  children,
}: {
  data: AppState
  /** As the file names them, shown when the app has no matching campus or study plan. */
  school?: string
  course?: string
  /** Replaces the year started, when the student has to pick it. */
  year?: ReactNode
  notes: string[]
  /** The buttons. */
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const units = totalUnits(data)
  const details: [string, ReactNode][] = [
    ['Campus', data.campusId === OTHER_CAMPUS ? school || 'Other campus' : 'UP Cebu'],
    ['Program', activeProgram(data)?.name ?? (course || (units ? 'Your own numbers' : 'Not found in the file'))],
    ['Year started', year ?? data.batchYear],
    ['Enrollment path', SITUATIONS.find((o) => o.id === data.studentType)?.label],
    ['Units in your GWA', units ?? 'Not found in the file'],
  ]

  return (
    <section aria-labelledby="import-check" className="mt-3 rounded-lg bg-surface-alt p-4">
      <h2 id="import-check" ref={heading} tabIndex={-1} className="text-body-sm font-medium">
        Check your details
      </h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-caption">
        {details.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted-foreground">{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {data.semesters
        .filter((s) => s.status === 'done')
        .map((s) => (
          <table key={s.id} className="mt-4 w-full text-left text-caption">
            <caption className="mb-1 text-left font-medium">{semesterLabel(s)}</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="font-normal">Course</th>
                <th scope="col" className="w-14 text-right font-normal">Units</th>
                <th scope="col" className="w-14 text-right font-normal">{s.mode === 'gwa' ? 'GWA' : 'Grade'}</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {s.mode === 'gwa' ? (
                <tr className="border-t border-border">
                  <td className="py-1">Semester average</td>
                  <td className="text-right">{s.units}</td>
                  <td className="text-right">{s.gwa}</td>
                </tr>
              ) : (
                s.courses.map((c) => (
                  <tr key={c.id} className="border-t border-border align-top">
                    <td className="py-1 pr-2">
                      {c.code}
                      {c.title && <span className="block text-muted-foreground">{c.title}</span>}
                    </td>
                    <td className="py-1 text-right">{c.units || '–'}</td>
                    <td className="py-1 text-right">{c.grade || '–'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ))}

      {notes.length > 0 && (
        <ul className="mt-4 space-y-1 text-caption text-up-maroon">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2">{children}</div>
    </section>
  )
}
