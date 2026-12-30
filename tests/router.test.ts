import { describe, expect, it } from 'vitest'
import { parseRoute } from '@/lib/router'

describe('parseRoute', () => {
  it('maps empty hash and section anchors to the landing route', () => {
    expect(parseRoute('')).toEqual({ route: '/', unknownPath: null })
    expect(parseRoute('#')).toEqual({ route: '/', unknownPath: null })
    expect(parseRoute('#faq')).toEqual({ route: '/', unknownPath: null })
    expect(parseRoute('#how')).toEqual({ route: '/', unknownPath: null })
    expect(parseRoute('#/')).toEqual({ route: '/', unknownPath: null })
  })

  it('recognizes known hash routes including trailing slashes and query strings', () => {
    expect(parseRoute('#/gwa')).toEqual({ route: '/gwa', unknownPath: null })
    expect(parseRoute('#/gwa/')).toEqual({ route: '/gwa', unknownPath: null })
    expect(parseRoute('#/calculator')).toEqual({ route: '/calculator', unknownPath: null })
    expect(parseRoute('#/calculator/')).toEqual({ route: '/calculator', unknownPath: null })
    expect(parseRoute('#/calculator?from=home')).toEqual({ route: '/calculator', unknownPath: null })
  })

  it('returns /404 with the raw path for unknown hash routes', () => {
    expect(parseRoute('#/does-not-exist')).toEqual({ route: '/404', unknownPath: '/does-not-exist' })
    expect(parseRoute('#/calculator/extra')).toEqual({ route: '/404', unknownPath: '/calculator/extra' })
  })
})
