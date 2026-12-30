/**
 * Layout-matching skeleton shown while a lazy-loaded route chunk downloads.
 * Mirrors the calculator's 4-step progress bar and card container. Motion is
 * gated behind motion-safe and silenced automatically under html[data-motion="reduce"].
 */
export function RouteFallback() {
  return (
    <main
      id="main"
      tabIndex={-1}
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      className="mx-auto min-h-[60vh] max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12"
    >
      <span className="sr-only">Loading page…</span>

      {/* Stepper skeleton */}
      <div aria-hidden className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-2 py-2">
            <div className="h-1 w-full rounded-full bg-neutral-tint motion-safe:animate-pulse" />
            <div className="h-3 w-14 rounded-sm bg-neutral-tint motion-safe:animate-pulse" />
          </div>
        ))}
      </div>

      {/* Card skeleton */}
      <div aria-hidden className="mt-8 rounded-lg border border-border bg-background p-6 sm:mt-10 sm:p-8">
        <div className="h-7 w-56 max-w-full rounded-sm bg-neutral-tint motion-safe:animate-pulse" />
        <div className="mt-2.5 h-4 w-80 max-w-full rounded-sm bg-surface-alt motion-safe:animate-pulse" />

        <div className="mt-8 space-y-6">
          <div>
            <div className="h-4 w-20 rounded-sm bg-surface-alt motion-safe:animate-pulse" />
            <div className="mt-2 h-11 w-full rounded-[6px] bg-surface-alt motion-safe:animate-pulse sm:h-10" />
          </div>
          <div>
            <div className="h-4 w-32 rounded-sm bg-surface-alt motion-safe:animate-pulse" />
            <div className="mt-2 h-11 w-full rounded-[6px] bg-surface-alt motion-safe:animate-pulse sm:h-10" />
          </div>
        </div>

        <div className="mt-10 flex justify-end border-t border-border pt-6">
          <div className="h-11 w-28 rounded-[6px] bg-neutral-tint motion-safe:animate-pulse sm:h-10" />
        </div>
      </div>
    </main>
  )
}
