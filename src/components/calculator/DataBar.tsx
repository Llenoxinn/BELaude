import { useRef, useState } from 'react'
import { ArrowCounterClockwise, CheckCircle, DownloadSimple, UploadSimple, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { MAX_BACKUP_BYTES, safeParseImport } from '@/lib/security'
import { exportFileName, refreshSemesters } from '@/lib/state'
import { useStore } from '@/lib/store'
import { cn, downloadBlob } from '@/lib/utils'

/** Autosave note plus Export / Import / Start over. Data lives only on this device, so backups matter. */
export function DataBar() {
  const { state, replace, savedTick, storageOk } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const exportData = () => {
    downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), exportFileName())
    setStatus({ kind: 'ok', text: 'Backup saved' })
  }

  const importData = async (f: File | undefined) => {
    if (!f) return
    try {
      if (f.size > MAX_BACKUP_BYTES) {
        throw new Error('This file is too large to be a BELaude backup (max 512 KB).')
      }
      replace(refreshSemesters(safeParseImport(await f.text())))
      setStatus({ kind: 'ok', text: 'Backup loaded' })
    } catch (e) {
      const msg = e instanceof Error && (e.message.startsWith('This file') || e.message.startsWith('A semester')) ? e.message : 'That file could not be read.'
      setStatus({ kind: 'error', text: msg })
    }
    if (file.current) file.current.value = ''
  }

  return (
    <div className="mt-10 rounded-lg bg-surface-alt p-5 text-sm print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">
          {storageOk ? 'Your data stays on this device. Back it up!' : "Couldn’t save on this device (private browsing?). Export a backup to keep your data."}
          <span aria-live="polite" className="ml-2 font-medium text-up-green">
            {savedTick > 0 && storageOk && (
              <span key={savedTick} className="flash inline-block">
                Saved on this device
              </span>
            )}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportData}>
            <DownloadSimple aria-hidden /> Export
          </Button>
          <Button variant="outline" size="sm" onClick={() => file.current?.click()}>
            <UploadSimple aria-hidden /> Import
          </Button>
          <StartOver />
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importData(e.target.files?.[0])} />
        </div>
      </div>
      {/* Rendered before it has text, so screen readers announce each update */}
      <div role="status" className="mt-2 text-caption empty:mt-0">
        {status && (
          <p className={cn('flex items-start gap-1.5', status.kind === 'error' ? 'text-up-maroon' : 'text-up-green')}>
            {status.kind === 'error' ? (
              <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
            ) : (
              <CheckCircle aria-hidden weight="fill" className="mt-0.5 size-4 shrink-0" />
            )}
            {status.text}
          </p>
        )}
      </div>
    </div>
  )
}

/** Clears everything entered on this device, after asking. Shown at the top of the calculator and in this bar. */
export function StartOver({ className, prominent = false }: { className?: string; prominent?: boolean }) {
  const { reset } = useStore()
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <Button variant={prominent ? 'outline' : 'ghost'} size="sm" className={cn(className)} onClick={() => setConfirming(true)}>
        <ArrowCounterClockwise aria-hidden /> Start over
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Start over?"
        description="This clears your program, batch and every grade you entered on this device. Export a backup first if you want to keep them."
        confirmLabel="Clear everything"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          reset()
          window.scrollTo({ top: 0 })
        }}
      />
    </>
  )
}
