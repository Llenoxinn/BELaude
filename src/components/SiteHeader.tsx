import { ArrowRight, GithubLogo } from '@phosphor-icons/react'
import { LogoMark } from '@/components/LogoMark'
import { Button } from '@/components/ui/button'
import { useInView } from '@/lib/motion'
import { href, type Route } from '@/lib/router'
import { REPO_URL } from '@/lib/site'
import { cn } from '@/lib/utils'

/** Sticky single-line header: logo | direct links to both tools, section links on landing, and source link. */
export function SiteHeader({ route }: { route: Route }) {
  const [sentinel, atTop] = useInView<HTMLDivElement>(false, '0px')

  return (
    <>
      <div ref={sentinel} aria-hidden className="absolute top-0 h-px w-full" />
      <header
        className={cn(
          'sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] transition-[background-color,border-color] duration-200',
          atTop ? 'border-transparent bg-background' : 'border-border bg-background/90 backdrop-blur-md',
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-1.5 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:gap-5 sm:px-6">
          <a
            href={href('/')}
            aria-label="BELaude home"
            aria-current={route === '/' ? 'page' : undefined}
            className="group mr-auto inline-flex min-h-11 shrink-0 items-center gap-2 rounded-sm sm:gap-2.5"
          >
            {/* The logo lifts slightly on hover */}
            <LogoMark className="size-7 transition-transform duration-500 ease-[var(--ease-out)] group-hover:-translate-y-0.5 sm:size-8 [html[data-motion=reduce]_&]:transition-none" />
            <span className="font-serif text-[1.375rem] leading-none tracking-[-0.01em] sm:text-[1.5rem]">BELaude</span>
          </a>

          <nav aria-label="Main" className="flex shrink-0 items-center gap-1 sm:gap-5">
            {route === '/' && (
              <>
                <a href="#rules" className="hidden min-h-11 items-center text-sm text-muted-foreground hover:text-foreground lg:inline-flex">
                  <span className="link-draw">UP rules</span>
                </a>
                <a href="#faq" className="hidden min-h-11 items-center text-sm text-muted-foreground hover:text-foreground lg:inline-flex">
                  <span className="link-draw">FAQ</span>
                </a>
              </>
            )}

            <a
              href={href('/gwa')}
              aria-current={route === '/gwa' ? 'page' : undefined}
              className={cn(
                'relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-sm transition-colors duration-150 sm:px-1',
                route === '/gwa' ? 'font-semibold text-up-maroon' : 'text-foreground hover:text-up-maroon',
              )}
            >
              <span className={cn('sm:hidden', route === '/gwa' ? '' : 'link-draw')}>GWA</span>
              <span className={cn('hidden sm:inline', route === '/gwa' ? '' : 'link-draw')}>Grade calculator</span>
              {route === '/gwa' && <span aria-hidden className="absolute inset-x-1 bottom-2 h-0.5 bg-up-maroon" />}
            </a>

            {route === '/calculator' ? (
              <span
                aria-current="page"
                className="relative inline-flex min-h-11 items-center px-2 text-sm font-semibold text-up-maroon sm:px-1"
              >
                Standings
                <span aria-hidden className="absolute inset-x-1 bottom-2 h-0.5 bg-up-maroon" />
              </span>
            ) : (
              <Button variant="accent" size="sm" className="group" asChild>
                <a href={href('/calculator')}>
                  <span className="sm:hidden">Standings</span>
                  <span className="hidden sm:inline">Check my standing</span>
                  <ArrowRight aria-hidden className="cta-arrow size-3.5" />
                </a>
              </Button>
            )}

            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:text-foreground sm:inline-flex"
            >
              <GithubLogo aria-hidden className="size-5" />
              <span className="sr-only">BELaude source on GitHub (opens in a new tab)</span>
            </a>
          </nav>
        </div>
      </header>
    </>
  )
}
