import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Intro } from '@/components/Intro'
import { RouteFallback } from '@/components/RouteFallback'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { StorageNotice } from '@/components/StorageNotice'
import { WhatsNew } from '@/components/WhatsNew'
import { MotionProvider } from '@/lib/motion'
import { useRouteMatch, type Route } from '@/lib/router'
import { StoreProvider } from '@/lib/store'
import { Landing } from '@/pages/Landing'
import { NotFound } from '@/pages/NotFound'

// Split off the tools so the landing page loads fast on mobile data.
const Calculator = lazy(() => import('@/pages/Calculator').then((m) => ({ default: m.Calculator })))
const GradeCalculator = lazy(() => import('@/pages/GradeCalculator').then((m) => ({ default: m.GradeCalculator })))

const TITLES: Record<Route, string> = {
  '/': 'BELaude: UP GWA calculator and Latin honors roadmap',
  '/gwa': 'Grade calculator · BELaude',
  '/calculator': 'Check my standing · BELaude',
  '/404': 'Page not found · BELaude',
}

export default function App() {
  const { route, unknownPath } = useRouteMatch()
  const [introOver, setIntroOver] = useState(false)
  const onIntroDone = useCallback(() => setIntroOver(true), [])

  // On a route change, update the title and move focus to the new view (client routing resets nothing).
  const firstRender = useRef(true)
  useEffect(() => {
    document.title = TITLES[route]
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (route !== '/') window.scrollTo({ top: 0 })
    requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: route === '/' }))
  }, [route, unknownPath])

  return (
    <MotionProvider>
      <StoreProvider>
        <a
          href="#main"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('main')?.focus()
          }}
          className="sr-only rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to content
        </a>
        <SiteHeader route={route} />
        <StorageNotice />
        <ErrorBoundary resetKey={`${route}:${unknownPath ?? ''}`}>
          {route === '/' && <Landing />}
          {route === '/404' && <NotFound path={unknownPath} />}
          <Suspense fallback={<RouteFallback />}>
            {route === '/gwa' && <GradeCalculator />}
            {route === '/calculator' && <Calculator />}
          </Suspense>
        </ErrorBoundary>
        <SiteFooter />
        <Intro onDone={onIntroDone} />
        <WhatsNew ready={introOver} />
      </StoreProvider>
    </MotionProvider>
  )
}
