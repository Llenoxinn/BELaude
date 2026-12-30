import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { DownloadSimple, ShareNetwork } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import {
  CARD_SIZES,
  CARD_STYLES,
  cardData,
  cardFile,
  cardTerms,
  drawCard,
  loadCardAssets,
  type CardFormat,
  type CardOptions,
  type CardSize,
  type CardStyle,
} from '@/lib/gradeCard'
import type { QuickTerm } from '@/lib/quickGwa'
import { cn, downloadBlob } from '@/lib/utils'

const FORMATS: CardFormat[] = ['png', 'jpg', 'pdf']

function Choice({ pressed, onClick, children, className }: { pressed: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex min-h-11 items-center justify-center gap-2 rounded-[6px] border px-2 py-1.5 text-caption transition-colors duration-150',
        pressed ? 'border-foreground bg-foreground text-background' : 'border-border-strong hover:border-foreground',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Turns the semester into an image to post, print or keep. Drawn on this device; nothing is uploaded. */
export function GradeCardDialog({ open, onClose, terms }: { open: boolean; onClose: () => void; terms: QuickTerm[] }) {
  const uid = useId()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [termId, setTermId] = useState('')
  const [opt, setOpt] = useState<CardOptions>({ size: 'story', style: 'paper', name: '', message: '', showRows: false })
  const [format, setFormat] = useState<CardFormat>('png')
  const [failed, setFailed] = useState(false)
  const set = (p: Partial<CardOptions>) => setOpt((o) => ({ ...o, ...p }))

  const usable = useMemo(() => cardTerms(terms), [terms])
  const picked = usable.find((t) => t.id === termId)
  const data = useMemo(() => cardData(picked ? [picked] : usable), [picked, usable])

  useEffect(() => {
    if (!open || !data) return
    let alive = true
    void loadCardAssets().then((flower) => {
      if (alive && canvas.current) drawCard(canvas.current, data, opt, flower)
    })
    return () => {
      alive = false
    }
  }, [open, data, opt])

  const canShareFiles = useMemo(() => {
    try {
      return !!navigator.canShare?.({ files: [new File([''], 'card.png', { type: 'image/png' })] })
    } catch {
      return false
    }
  }, [])

  const exportCard = async (share: boolean) => {
    setFailed(false)
    try {
      const file = canvas.current && (await cardFile(canvas.current, opt.size, format))
      if (!file) return setFailed(true)
      if (share && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] })
      else downloadBlob(file, file.name)
    } catch (e) {
      // Closing the share sheet is not an error
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true)
    }
  }

  const { w, h } = CARD_SIZES[opt.size]
  return (
    <Dialog open={open} onClose={onClose} title="Make a card" description="Made on your device. Nothing is uploaded." className="max-w-3xl max-sm:[@media(min-height:640px)]:scroll-pt-[34dvh]">
      {data && (
        <div className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="z-10 flex h-[32dvh] items-center justify-center rounded-lg bg-surface-alt p-3 [@media(min-height:640px)]:sticky [@media(min-height:640px)]:top-0 sm:h-[26rem] sm:[@media(min-height:640px)]:top-6">
            <canvas
              ref={canvas}
              width={w}
              height={h}
              role="img"
              aria-label={`Card preview: ${data.title}, ${data.gwaLabel} ${data.gwa}, ${data.units}${data.standing ? `, ${data.standing}` : ''}`}
              className="size-full min-h-0 min-w-0 object-contain drop-shadow-md"
            />
          </div>

          <div className="space-y-5">
            {usable.length > 1 && (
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
            )}

            <fieldset>
              <legend className="mb-1.5 text-body-sm font-medium">Size</legend>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(CARD_SIZES) as CardSize[]).map((k) => (
                  <Choice key={k} pressed={opt.size === k} onClick={() => set({ size: k })}>
                    {CARD_SIZES[k].label} <span className="tabular opacity-80">{CARD_SIZES[k].hint}</span>
                  </Choice>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1.5 text-body-sm font-medium">Color</legend>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(CARD_STYLES) as CardStyle[]).map((k) => (
                  <Choice key={k} pressed={opt.style === k} onClick={() => set({ style: k })}>
                    <span aria-hidden className="size-4 rounded-full border border-border-strong" style={{ background: CARD_STYLES[k].bg }} />
                    {CARD_STYLES[k].label}
                  </Choice>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor={`${uid}-name`} className="mb-1.5 block text-body-sm font-medium">
                Name <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Input id={`${uid}-name`} maxLength={60} autoComplete="off" value={opt.name} onChange={(e) => set({ name: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`${uid}-msg`} className="mb-1.5 block text-body-sm font-medium">
                Message <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Input
                id={`${uid}-msg`}
                maxLength={90}
                autoComplete="off"
                placeholder="e.g. Survived hell week"
                value={opt.message}
                onChange={(e) => set({ message: e.target.value })}
              />
            </div>

            {data.rows.length > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-sm">
                <input
                  type="checkbox"
                  checked={opt.showRows}
                  onChange={(e) => set({ showRows: e.target.checked })}
                  className="size-5 accent-up-green"
                />
                Show my {data.rowsLabel}
              </label>
            )}

            <fieldset>
              <legend className="mb-1.5 text-body-sm font-medium">File type</legend>
              <div className="grid grid-cols-3 gap-2">
                {FORMATS.map((f) => (
                  <Choice key={f} pressed={format === f} onClick={() => setFormat(f)}>
                    {f.toUpperCase()}
                  </Choice>
                ))}
              </div>
            </fieldset>

            <p role="status" className={cn('text-caption text-up-maroon', !failed && 'sr-only')}>
              {failed ? 'The card couldn’t be saved. If you opened BELaude inside another app, open it in your browser and try again.' : ''}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant={canShareFiles ? 'outline' : 'accent'} className="flex-1" onClick={() => void exportCard(false)}>
                <DownloadSimple aria-hidden className="size-4" />
                Save
              </Button>
              {canShareFiles && (
                <Button variant="accent" className="flex-1" onClick={() => void exportCard(true)}>
                  <ShareNetwork aria-hidden className="size-4" />
                  Share
                </Button>
              )}
            </div>
            <Button variant="ghost" className="w-full" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
