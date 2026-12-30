import { useCallback, useId, useMemo, useState } from 'react'
import { CardDialog, CardToggle } from '@/components/CardDialog'
import { NativeSelect } from '@/components/ui/native-select'
import type { CardOptions } from '@/lib/card'
import { cardData, cardTerms, drawCard } from '@/lib/gradeCard'
import type { QuickTerm } from '@/lib/quickGwa'

/** Turns the semester into an image to post, print or keep. */
export function GradeCardDialog({ open, onClose, terms }: { open: boolean; onClose: () => void; terms: QuickTerm[] }) {
  const uid = useId()
  const [termId, setTermId] = useState('')
  const [showRows, setShowRows] = useState(false)

  const usable = useMemo(() => cardTerms(terms), [terms])
  const picked = usable.find((t) => t.id === termId)
  const data = useMemo(() => cardData(picked ? [picked] : usable), [picked, usable])
  const draw = useCallback(
    (canvas: HTMLCanvasElement, opt: CardOptions, flower: HTMLImageElement | null) => {
      if (data) drawCard(canvas, data, { ...opt, showRows }, flower)
    },
    [data, showRows],
  )

  if (!data) return null
  return (
    <CardDialog
      open={open}
      onClose={onClose}
      kind="grades"
      summary={`${data.title}, ${data.gwaLabel} ${data.gwa}, ${data.units}${data.standing ? `, ${data.standing}` : ''}`}
      messageHint="e.g. Survived hell week"
      draw={draw}
      before={
        usable.length > 1 && (
          <div>
            <label htmlFor={`${uid}-term`} className="mb-1.5 block text-body-sm font-medium">
              Semester
            </label>
            <NativeSelect id={`${uid}-term`} value={picked?.id ?? ''} onChange={(e) => setTermId(e.target.value)}>
              <option value="">All semesters</option>
              {usable.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || 'Unnamed semester'}
                </option>
              ))}
            </NativeSelect>
          </div>
        )
      }
      after={
        data.rows.length > 0 && (
          <CardToggle checked={showRows} onChange={setShowRows}>
            Show my {data.rowsLabel}
          </CardToggle>
        )
      }
    />
  )
}
