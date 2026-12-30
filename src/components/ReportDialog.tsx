import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isValidEmail } from '@/lib/security'
import { REPORT_KEY } from '@/lib/site'

type Phase = 'idle' | 'sending' | 'sent' | 'failed' | 'timeout' | 'unset'

const SUBMIT_TIMEOUT_MS = 15_000

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  return online
}

export interface ReportSpec {
  title: string
  /** Email subject the developer sees. */
  subject: string
  /** Shown to the student as "What gets sent", and sent as-is. Never grades. */
  facts: [string, string][]
  noteLabel: string
  notePlaceholder: string
  /** A report that is only the note (feedback, a study plan error) can't be sent empty. */
  noteRequired?: boolean
}

/** Sends a report to the developer through Web3Forms, showing exactly what goes before it goes. */
export function ReportDialog({ open, onClose, spec }: { open: boolean; onClose: () => void; spec: ReportSpec }) {
  const [note, setNote] = useState('')
  const [email, setEmail] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [noteError, setNoteError] = useState(false)
  const [emailError, setEmailError] = useState(false)
  const online = useOnline()
  const controllerRef = useRef<AbortController | null>(null)
  // Several report buttons can be on one page, each with its own dialog: ids must not collide.
  const uid = useId()
  const ids = { note: `${uid}-note`, noteError: `${uid}-note-error`, email: `${uid}-email`, emailError: `${uid}-email-error` }

  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  const close = () => {
    controllerRef.current?.abort()
    controllerRef.current = null
    if (phase === 'sending') setPhase('idle')
    onClose()
    if (phase === 'sent') {
      setPhase('idle')
      setNote('')
      setEmail('')
      setEmailError(false)
      setNoteError(false)
    }
  }

  const send = async () => {
    const missingNote = Boolean(spec.noteRequired && !note.trim())
    const badEmail = Boolean(email.trim() && !isValidEmail(email))
    setNoteError(missingNote)
    setEmailError(badEmail)
    if (missingNote) {
      document.getElementById(ids.note)?.focus()
      return
    }
    if (badEmail) {
      document.getElementById(ids.email)?.focus()
      return
    }
    if (!online) return
    if (!REPORT_KEY) {
      setPhase('unset')
      return
    }
    setPhase('sending')
    const controller = new AbortController()
    controllerRef.current = controller
    const timer = window.setTimeout(() => controller.abort('timeout'), SUBMIT_TIMEOUT_MS)
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          access_key: REPORT_KEY,
          subject: spec.subject,
          from_name: 'BELaude report',
          botcheck: '',
          ...Object.fromEntries(spec.facts),
          Note: note.trim() || '(none)',
          ...(email.trim() ? { email: email.trim() } : {}),
        }),
      })
      const data = (await res.json()) as { success?: boolean }
      setPhase(res.ok && data.success ? 'sent' : 'failed')
    } catch {
      setPhase(controller.signal.reason === 'timeout' ? 'timeout' : 'failed')
    } finally {
      window.clearTimeout(timer)
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={phase === 'sent' ? 'Report sent' : spec.title}
      description={
        phase === 'sent'
          ? 'Thank you. The developer reads every report.'
          : 'This goes to the developer of BELaude. Your grades are not included.'
      }
    >
      {phase === 'sent' ? (
        <div className="mt-6 flex justify-end">
          <Button autoFocus onClick={close}>
            Done
          </Button>
        </div>
      ) : (
        <form
          className="mt-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (phase !== 'sending' && online) void send()
          }}
        >
          {spec.facts.length > 0 && (
            <>
              <p className="text-caption font-medium">What gets sent</p>
              <dl className="mt-2 mb-5 divide-y divide-border rounded-md border border-border text-caption">
                {spec.facts.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-3 py-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right tabular">{v}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          <Label htmlFor={ids.note} className="block">
            {spec.noteLabel} {!spec.noteRequired && <span className="font-normal text-muted-foreground">(optional)</span>}
          </Label>
          <textarea
            id={ids.note}
            name="note"
            rows={3}
            maxLength={1000}
            value={note}
            aria-invalid={noteError || undefined}
            aria-describedby={noteError ? ids.noteError : undefined}
            onChange={(e) => {
              setNote(e.target.value)
              if (noteError) setNoteError(false)
            }}
            placeholder={spec.notePlaceholder}
            className="mt-1.5 w-full rounded-[6px] border border-input bg-background px-3 py-2 text-base placeholder:text-faint focus-visible:border-up-maroon focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-up-maroon aria-invalid:border-up-maroon sm:text-body-sm"
          />
          {noteError && (
            <p id={ids.noteError} className="mt-1.5 flex items-start gap-1.5 text-caption text-up-maroon">
              <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
              Write a few words about what’s wrong.
            </p>
          )}

          <Label htmlFor={ids.email} className="mt-4 block">
            Email for a reply <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id={ids.email}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            className="mt-1.5"
            value={email}
            aria-invalid={emailError || undefined}
            aria-describedby={emailError ? ids.emailError : undefined}
            onChange={(e) => {
              setEmail(e.target.value)
              if (emailError) setEmailError(false)
            }}
          />
          {emailError && (
            <p id={ids.emailError} className="mt-1.5 flex items-start gap-1.5 text-caption text-up-maroon">
              <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
              Enter a valid email address, or leave it blank.
            </p>
          )}

          {/* Rendered empty first so a failure or offline notice is announced when it appears */}
          <div role="status" className="mt-3 text-caption">
            {!online && (
              <p className="flex items-start gap-1.5 text-gold-ink">
                <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                You appear to be offline. Reconnect to send a report. The calculator still works offline.
              </p>
            )}
            {online && (phase === 'failed' || phase === 'timeout' || phase === 'unset') && (
              <p className="flex items-start gap-1.5 text-up-maroon">
                <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                {phase === 'timeout'
                  ? 'The request timed out. Check your connection and try again.'
                  : phase === 'failed'
                    ? 'The report didn’t go through. Check your connection and try again.'
                    : import.meta.env.DEV
                      ? 'Reports can’t be sent yet: add VITE_WEB3FORMS_KEY to .env.local and restart the dev server.'
                      : 'Reports can’t be sent right now. Please try again later.'}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!online} aria-disabled={phase === 'sending' || !online || undefined}>
              {phase === 'sending' ? 'Sending…' : 'Send report'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}

/** A button that opens the report popup. Reports always stay on the site, never on GitHub. */
export function ReportButton({ spec, children, className }: { spec: ReportSpec; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <ReportDialog open={open} onClose={() => setOpen(false)} spec={spec} />
    </>
  )
}
