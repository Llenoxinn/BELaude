import { DownloadSimple, Info } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useStore } from '@/lib/store'
import { downloadBlob } from '@/lib/utils'

/**
 * Shown when saved localStorage data exists on this device but cannot be parsed.
 * BELaude refuses to silently overwrite it until the student either exports the raw
 * contents or chooses to start fresh.
 */
export function StorageNotice() {
  const { corruptRaw, clearCorrupt } = useStore()
  if (corruptRaw === null) return null

  const saveRaw = () => {
    downloadBlob(new Blob([corruptRaw], { type: 'text/plain;charset=utf-8' }), `belaude-unreadable-${new Date().toISOString().slice(0, 10)}.txt`)
  }

  return (
    <div role="alert" className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
      <div className="flex flex-col gap-4 rounded-lg border border-up-gold/40 bg-gold-tint p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-body-sm">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-gold-ink" />
          <div>
            <p className="font-medium text-foreground">Saved data on this device couldn’t be read.</p>
            <p className="mt-0.5 text-caption text-muted-foreground">
              BELaude hasn’t overwritten it yet. Download the raw text if you want to check it, or start fresh to enable autosave again.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={saveRaw} className="min-h-11 bg-background">
            <DownloadSimple aria-hidden className="size-4" />
            Download raw copy
          </Button>
          <Button size="sm" onClick={clearCorrupt} className="min-h-11">
            Start fresh
          </Button>
        </div>
      </div>
    </div>
  )
}
