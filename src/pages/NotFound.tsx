import { ArrowLeft, ArrowRight } from '@phosphor-icons/react'
import { GrowthSunflower } from '@/components/ascii'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { href } from '@/lib/router'

/**
 * In-app 404 for unknown hash routes (for example "#/typo").
 * Calm UP editorial layout: neutral badge, clear copy, and direct paths back to the app.
 */
export function NotFound({ path }: { path?: string | null }) {
  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-4xl px-4 pt-14 pb-20 sm:px-6 sm:pt-24">
      <div className="grid items-center gap-12 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16">
        <div>
          <Badge tone="neutral">404 · Page not found</Badge>
          <h1 className="mt-5 max-w-[18ch] text-[2.25rem] leading-[1.08] tracking-[-0.035em] sm:text-[3rem]">
            This page isn’t on the study plan.
          </h1>
          <p className="mt-4 max-w-[48ch] text-lead text-muted-foreground">
            The link may have been mistyped or moved. Your saved grades on this device are untouched.
          </p>
          {path && (
            <p className="mt-4 text-caption text-muted-foreground">
              Requested path:{' '}
              <bdi className="inline-block max-w-full break-all rounded-sm border border-border bg-surface-alt px-2 py-0.5 text-foreground tabular">
                {path}
              </bdi>
            </p>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" variant="accent" asChild>
              <a href={href('/')}>
                <ArrowLeft aria-hidden className="size-4" />
                Back to home
              </a>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href={href('/calculator')}>
                Check my standing
                <ArrowRight aria-hidden className="size-4" />
              </a>
            </Button>
          </div>

          <nav aria-label="Helpful sections" className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6 text-body-sm">
            <a href={href('/gwa')} className="inline-flex min-h-11 items-center text-muted-foreground transition-colors duration-150 hover:text-foreground">
              <span className="link-draw">Grade calculator</span>
            </a>
            <a href="#rules" className="inline-flex min-h-11 items-center text-muted-foreground transition-colors duration-150 hover:text-foreground">
              <span className="link-draw">UP rules and cutoffs</span>
            </a>
            <a href="#faq" className="inline-flex min-h-11 items-center text-muted-foreground transition-colors duration-150 hover:text-foreground">
              <span className="link-draw">FAQ</span>
            </a>
          </nav>
        </div>

        <div className="flex justify-center md:justify-end">
          <GrowthSunflower progress={0.1} label="Small sunflower seedling" skip />
        </div>
      </div>
    </main>
  )
}
