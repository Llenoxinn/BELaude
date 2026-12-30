import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ArrowCounterClockwise, ArrowLeft, WarningCircle } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { clearState } from '@/lib/state'

interface Props {
  /** Resets the boundary whenever the user navigates to a new route. */
  resetKey: string
  children: ReactNode
}

interface State {
  error: Error | null
  confirmReset: boolean
}

function isChunkError(err: Error): boolean {
  const msg = `${err.name} ${err.message}`
  return /ChunkLoadError|dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg)
}

/**
 * Catches unexpected runtime errors and offline lazy-chunk load failures so the user never
 * hits a blank white screen. Keeps recovery calm and preserves saved grades unless cleared.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, confirmReset: false }

  static getDerivedStateFromError(error: Error): State {
    return { error, confirmReset: false }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Pure browser-only app (P1): never ship error telemetry off-device.
  }

  componentDidUpdate(prevProps: Props) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, confirmReset: false })
    }
  }

  private retry = () => {
    this.setState({ error: null, confirmReset: false })
  }

  private goHome = () => {
    this.setState({ error: null, confirmReset: false })
    window.location.hash = '#/'
  }

  private clearAndReload = () => {
    clearState()
    window.location.hash = '#/'
    window.location.reload()
  }

  render() {
    const { error, confirmReset } = this.state
    if (!error) return this.props.children

    const chunk = isChunkError(error)
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false

    return (
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pt-14 pb-20 sm:px-6 sm:pt-24">
        <div role="alert" className="rounded-xl border border-border bg-background p-6 sm:p-10">
          <Badge tone={chunk || offline ? 'gold' : 'neutral'}>
            {offline ? 'Offline' : chunk ? 'Page couldn’t load' : 'Unexpected error'}
          </Badge>

          <h1 className="mt-5 text-[2rem] leading-[1.1] tracking-[-0.03em] sm:text-[2.5rem]">
            {offline
              ? 'You appear to be offline.'
              : chunk
                ? 'This page couldn’t finish loading.'
                : 'BELaude ran into an unexpected error.'}
          </h1>

          <p className="mt-4 max-w-[54ch] text-lead text-muted-foreground">
            {offline
              ? 'This part of BELaude needs a connection the first time it opens. Reconnect and reload to continue. Your saved grades on this device are safe.'
              : chunk
                ? 'A newer version of BELaude may have been published, or your connection dropped briefly. Reloading usually fixes it.'
                : 'Nothing was sent anywhere, and your saved grades on this device were not deleted. Try reloading this view or returning home.'}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {chunk || offline ? (
              <Button size="lg" variant="accent" onClick={() => window.location.reload()}>
                <ArrowCounterClockwise aria-hidden className="size-4" />
                Reload page
              </Button>
            ) : (
              <Button size="lg" variant="accent" onClick={this.retry}>
                <ArrowCounterClockwise aria-hidden className="size-4" />
                Try again
              </Button>
            )}
            <Button size="lg" variant="outline" onClick={this.goHome}>
              <ArrowLeft aria-hidden className="size-4" />
              Back to home
            </Button>
          </div>

          {!chunk && !offline && (
            <div className="mt-8 border-t border-border pt-6">
              {!confirmReset ? (
                <p className="text-caption text-muted-foreground">
                  If this keeps happening right after opening the calculator, saved data on this device may be out of sync.{' '}
                  <button
                    type="button"
                    onClick={() => this.setState({ confirmReset: true })}
                    className="inline-flex min-h-11 items-center font-medium text-up-maroon underline decoration-up-maroon/40 underline-offset-[3px] hover:decoration-up-maroon"
                  >
                    Clear saved data on this device
                  </button>
                </p>
              ) : (
                <div className="rounded-lg bg-maroon-tint/50 p-4">
                  <p className="flex items-start gap-2 text-body-sm font-medium text-up-maroon">
                    <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                    Clear your saved program, batch, and grades on this device?
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className="min-h-11" onClick={() => this.setState({ confirmReset: false })}>
                      Keep saved data
                    </Button>
                    <Button size="sm" variant="accent" className="min-h-11" onClick={this.clearAndReload}>
                      Clear and reload
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <details className="mt-6 text-caption text-muted-foreground">
            <summary className="inline-flex min-h-11 cursor-pointer items-center hover:text-foreground">Technical details</summary>
            <p className="mt-2 break-words rounded-md bg-surface-alt px-3 py-2 text-foreground tabular">
              {error.name || 'Error'}: {error.message || 'Unknown error'}
            </p>
          </details>
        </div>
      </main>
    )
  }
}
