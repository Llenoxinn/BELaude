import { useEffect, useState } from 'react'

export type Route = '/' | '/gwa' | '/calculator' | '/404'
export type KnownRoute = Exclude<Route, '/404'>

const ROUTES: KnownRoute[] = ['/', '/gwa', '/calculator']

export interface RouteMatch {
  route: Route
  /** The unrecognized hash path when route is '/404', otherwise null. */
  unknownPath: string | null
}

/** Hash routes ("#/calculator", "#/gwa") so the static build works on any host. Plain "#faq" anchors stay on the landing page. */
export function parseRoute(hash: string): RouteMatch {
  if (!hash.startsWith('#/')) return { route: '/', unknownPath: null }
  const raw = hash.slice(1)
  const withoutQuery = raw.split('?')[0] ?? raw
  const normalized = withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, '') : withoutQuery
  if (ROUTES.includes(normalized as KnownRoute)) {
    return { route: normalized as KnownRoute, unknownPath: null }
  }
  return { route: '/404', unknownPath: raw }
}

export function useRouteMatch(): RouteMatch {
  const [match, setMatch] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const onChange = () => setMatch(parseRoute(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return match
}

export function useRoute(): Route {
  return useRouteMatch().route
}

export function href(route: KnownRoute): string {
  return `#${route}`
}
