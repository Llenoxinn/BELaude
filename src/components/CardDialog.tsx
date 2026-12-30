import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { DownloadSimple, ShareNetwork } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { CARD_SIZES, CARD_STYLES, cardFile, loadCardFonts, type CardFormat, type CardOptions, type CardSize, type CardStyle } from '@/lib/card'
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

export function CardToggle({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-up-green" />
      {children}
    </label>
  )
}

interface Props {
  open: boolean
  onClose: () => void
  kind: 'grades' | 'roadmap'
  /** What the preview shows, for screen readers. */
  summary: string
  messageHint: string
  /** Memoize it: a new function redraws the card. */
  draw: (canvas: HTMLCanvasElement, opt: CardOptions) => Promise<void>
  /** Controls above the size choices, and below the message. */
  before?: ReactNode
  after?: ReactNode
}

/** Preview, options, save and share for a card. Drawn on this device; nothing is uploaded. */
export function CardDialog({ open, onClose, kind, summary, messageHint, draw, before, after }: Props) {
  const uid = useId()
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef<Promise<boolean>>(Promise.resolve(false)) // true once the card is drawn
  const [opt, setOpt] = useState<CardOptions>({ size: 'story', style: 'paper', name: '', message: '' })
  const [format, setFormat] = useState<CardFormat>('png')
  const [failed, setFailed] = useState(false)
  const [saved, setSaved] = useState(false)
  const set = (p: Partial<CardOptions>) => setOpt((o) => ({ ...o, ...p }))

  useEffect(() => {
    if (!open) return
    let alive = true
    // Drawn off screen first, so a slow drawing can't land on top of a newer one
    const next = document.createElement('canvas')
    drawing.current = loadCardFonts()
      .then(() => draw(next, opt))
      .then(() => {
        const shown = canvas.current
        if (!alive || !shown) return false
        shown.width = next.width
        shown.height = next.height
        shown.getContext('2d')?.drawImage(next, 0, 0)
        return true
      })
      .catch(() => {
        if (alive) setFailed(true)
        return false
      })
    return () => {
      alive = false
    }
  }, [open, draw, opt])

  const canShareFiles = useMemo(() => {
    try {
      return !!navigator.canShare?.({ files: [new File([''], 'card.png', { type: 'image/png' })] })
    } catch {
      return false
    }
  }, [])

  const exportCard = async (share: boolean) => {
    setFailed(false)
    setSaved(false)
    try {
      // A quick Save waits for the card as it is set now, and never saves a blank one
      if (!(await drawing.current)) return setFailed(true)
      const file = canvas.current && (await cardFile(canvas.current, kind, opt.size, format))
      if (!file) return setFailed(true)
      if (share && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] })
      else {
        downloadBlob(file, file.name)
        setSaved(true)
      }
    } catch (e) {
      // Closing the share sheet is not an error
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Make a card" description="Made on your device. Nothing is uploaded." className="max-w-3xl max-sm:[@media(min-height:640px)]:scroll-pt-[34dvh]">
      <div className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="z-10 flex h-[32dvh] items-center justify-center rounded-lg bg-surface-alt p-3 [@media(min-height:640px)]:sticky [@media(min-height:640px)]:top-0 sm:h-[26rem] sm:[@media(min-height:640px)]:top-6">
            <canvas
              ref={canvas}
              role="img"
              aria-label={`Card preview: ${summary}`}
              className="size-full min-h-0 min-w-0 object-contain drop-shadow-md"
            />
          </div>

          <div className="space-y-5">
            {before}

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
                placeholder={messageHint}
                value={opt.message}
                onChange={(e) => set({ message: e.target.value })}
              />
            </div>

            {after}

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
              {failed ? 'The card couldn’t be saved. If you opened BELaude inside another app, open it in your browser and try again.' : saved ? 'Card saved.' : ''}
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
    </Dialog>
  )
}
