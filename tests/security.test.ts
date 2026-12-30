import { describe, expect, it } from 'vitest'
import { isValidEmail, MAX_BACKUP_BYTES, MAX_COURSES_PER_SEMESTER, MAX_SEMESTERS, safeExternalUrl, safeParseImport } from '@/lib/security'
import { blankSemester, initialState } from '@/lib/state'

const now = new Date(2026, 9, 31)

describe('safeParseImport', () => {
  it('accepts a valid BELaude backup and preserves legacy 19.38 auto-unit detection', () => {
    const raw = {
      ...initialState,
      campusId: 'upc',
      programId: 'bs-biology',
      batchYear: '2024',
      semesters: [blankSemester(2024, 1, now, { status: 'done', units: '19.38', gwa: '1.50' })],
    }
    const parsed = safeParseImport(JSON.stringify(raw))
    expect(parsed.programId).toBe('bs-biology')
    expect(parsed.semesters).toHaveLength(1)
    expect(parsed.semesters[0].unitsAuto).toBe(true)
  })

  it('rejects oversized backup payloads', () => {
    const huge = 'a'.repeat(MAX_BACKUP_BYTES + 1)
    expect(() => safeParseImport(huge)).toThrow(/too large/i)
  })

  it('rejects invalid JSON, wrong version, and non-array semesters', () => {
    expect(() => safeParseImport('')).toThrow(/empty/i)
    expect(() => safeParseImport('{bad')).toThrow(/not valid JSON/i)
    expect(() => safeParseImport(JSON.stringify({ version: 2, semesters: [] }))).toThrow(/not a BELaude backup/i)
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: {} }))).toThrow(/not a BELaude backup/i)
  })

  it('rejects prototype-pollution keys anywhere in the payload', () => {
    const poisoned = '{"version":1,"__proto__":{"polluted":true},"semesters":[]}'
    expect(() => safeParseImport(poisoned)).toThrow(/unsupported keys/i)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('rejects null semesters, invalid AY/term, and non-array courses', () => {
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: [null] }))).toThrow(/not a BELaude backup/i)
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: [{ ay: 1800, term: 1 }] }))).toThrow(/academic year/i)
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: [{ ay: 2024, term: 4 }] }))).toThrow(/term/i)
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: [{ ay: 2024, term: 1, courses: 'nope' }] }))).toThrow(/course list/i)
  })

  it('enforces semester and course count ceilings', () => {
    const tooManySems = Array.from({ length: MAX_SEMESTERS + 1 }, (_, i) => ({ ay: 2000 + Math.floor(i / 2), term: (i % 2) + 1 }))
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: tooManySems }))).toThrow(/too many semesters/i)

    const tooManyCourses = Array.from({ length: MAX_COURSES_PER_SEMESTER + 1 }, (_, i) => ({ id: `c${i}`, code: 'CS 11', units: '3', grade: '1.00' }))
    expect(() => safeParseImport(JSON.stringify({ version: 1, semesters: [{ ay: 2024, term: 1, courses: tooManyCourses }] }))).toThrow(/too many courses/i)
  })

  it('sanitizes selector-breaking IDs, deduplicates duplicate IDs, and strips unknown top-level fields', () => {
    const payload = {
      version: 1,
      step: 99,
      focusTier: 'invalid-tier',
      evilExtra: 'drop-me',
      semesters: [
        { id: 'x] [aria-pressed="true"]', ay: 2024, term: 1, status: 'done', mode: 'gwa', gwa: '1.50', units: '18' },
        { id: 'dup-id', ay: 2024, term: 2, status: 'done', mode: 'gwa', gwa: '1.25', units: '18' },
        { id: 'dup-id', ay: 2025, term: 1, status: 'upcoming', plannedUnits: '18' },
      ],
    }
    const parsed = safeParseImport(JSON.stringify(payload))
    expect(parsed.step).toBe(3)
    expect(parsed.focusTier).toBe('')
    expect('evilExtra' in parsed).toBe(false)
    expect(parsed.semesters[0].id).toMatch(/^[a-zA-Z0-9_-]+$/)
    expect(parsed.semesters[1].id).not.toBe(parsed.semesters[2].id)
  })
})

describe('safeExternalUrl', () => {
  it('allows https and http URLs and blocks javascript/data/invalid URLs', () => {
    expect(safeExternalUrl('https://our.upcebu.edu.ph/study-plan.pdf')).toBe('https://our.upcebu.edu.ph/study-plan.pdf')
    expect(safeExternalUrl('http://example.com/a')).toBe('http://example.com/a')
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(safeExternalUrl('data:text/html,<h1>x</h1>')).toBeNull()
    expect(safeExternalUrl('not a url')).toBeNull()
  })
})

describe('isValidEmail', () => {
  it('validates reasonable email addresses and rejects malformed inputs', () => {
    expect(isValidEmail('student@up.edu.ph')).toBe(true)
    expect(isValidEmail('bad-email')).toBe(false)
    expect(isValidEmail('no@tld')).toBe(false)
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail(`${'a'.repeat(250)}@up.edu.ph`)).toBe(false)
  })
})
