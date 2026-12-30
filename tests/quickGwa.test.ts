import { describe, expect, it } from 'vitest'
import { cumulative, semestralStanding, semesterTotals } from '@/lib/gwa'
import { addQuickTerm, blankQuickCourse, initialQuickTerms, makeQuickTerm, parseQuickTerms, quickTermHasData } from '@/lib/quickGwa'
import { parseNumber } from '@/lib/state'

describe('parseQuickTerms (standalone Grade Calculator storage)', () => {
  it('returns one default regular semester with 5 course rows when empty or invalid', () => {
    expect(parseQuickTerms(null)).toHaveLength(1)
    expect(parseQuickTerms(null)[0].courses).toHaveLength(5)
    expect(parseQuickTerms('not json')).toHaveLength(1)
    expect(parseQuickTerms('[]')).toHaveLength(1)
    expect(parseQuickTerms('{}')).toHaveLength(1)
  })

  it('sanitizes partial objects and numeric fields without losing valid grades', () => {
    const raw = JSON.stringify([
      {
        name: '1st Sem',
        kind: 'regular',
        mode: 'courses',
        courses: [
          { code: 'CMSC 11', units: 3, grade: '1.25' },
          { code: 'PE 2', units: 2, grade: '1.00' },
        ],
      },
      {
        kind: 'midyear',
        mode: 'gwa',
        gwa: 1.5,
        units: 6,
      },
    ])
    const terms = parseQuickTerms(raw)
    expect(terms).toHaveLength(2)
    expect(terms[0].courses[0]).toMatchObject({ code: 'CMSC 11', units: '3', grade: '1.25', expectedGrade: '' })
    expect(terms[0].id).toBeTruthy()
    expect(terms[1]).toMatchObject({ name: 'Midyear term', kind: 'midyear', mode: 'gwa', gwa: '1.5', units: '6' })
  })

  it('integrates cleanly with multi-semester UP GWA math (exclusions, 4.00 removal, thesis S, and standing)', () => {
    const raw = JSON.stringify([
      {
        name: 'Sem 1',
        kind: 'regular',
        mode: 'courses',
        courses: [
          { code: 'CMSC 11', units: '3', grade: '1.25' },
          { code: 'MATH 21', units: '5', grade: '1.50' },
          { code: 'GE 1', units: '3', grade: '1.25' },
          { code: 'STAT 101', units: '3', grade: '1.50' },
          { code: 'COMM 10', units: '3', grade: '1.25' },
          { code: 'PATHFit 1', units: '2', grade: '1.00' },
          { code: 'CWTS 1', units: '3', grade: '1.00' },
          { code: 'CMSC 200', units: '3', grade: 'S' },
        ],
      },
      {
        name: 'Sem 2',
        kind: 'regular',
        mode: 'courses',
        courses: [
          { code: 'CMSC 200', units: '3', grade: '1.25' },
          { code: 'CMSC 21', units: '3', grade: '4.00', expectedGrade: '3.00' },
        ],
      },
    ])
    const terms = parseQuickTerms(raw)
    const s1 = semesterTotals({
      mode: 'courses',
      courses: terms[0].courses.map((c) => ({
        code: c.code,
        units: parseNumber(c.units),
        grade: c.grade,
        expectedGrade: c.expectedGrade,
      })),
    })
    const s2 = semesterTotals({
      mode: 'courses',
      courses: terms[1].courses.map((c) => ({
        code: c.code,
        units: parseNumber(c.units),
        grade: c.grade,
        expectedGrade: c.expectedGrade,
      })),
    })
    // Sem 1 excludes PATHFit and CWTS; CMSC 200 S is deferred
    expect(s1.units).toBe(17)
    expect(semestralStanding(s1.gwa, s1.units, 'regular', false)).toBe('University Scholar')
    // Cumulative resolves 3u CMSC 200 S at 1.25 -> total 17 + 3 (S) + 3 (CMSC 200) + 3 (removed 4.00 -> 3.00) = 26u
    const cum = cumulative([s1, s2])
    expect(cum.units).toBe(26)
    expect(cum.unresolvedThesisUnits).toBe(0)
  })
})

describe('adding and removing semesters', () => {
  it('never reuses a name that is still on the page', () => {
    const [first, second] = addQuickTerm(initialQuickTerms(), 'regular')
    expect([first.name, second.name]).toEqual(['Semester 1', 'Semester 2'])
    expect(addQuickTerm([second], 'regular').map((t) => t.name)).toEqual(['Semester 2', 'Semester 3'])
    const midyears = addQuickTerm(addQuickTerm([first], 'midyear'), 'midyear')
    expect(midyears.map((t) => t.name)).toEqual(['Semester 1', 'Midyear term', 'Midyear term 2'])
  })

  it('knows when a semester holds something worth asking about', () => {
    const term = makeQuickTerm(1)
    expect(quickTermHasData(term)).toBe(false)
    expect(quickTermHasData({ ...term, gwa: '1.5' })).toBe(true)
    expect(quickTermHasData({ ...term, courses: [{ ...blankQuickCourse(), grade: '1.25' }] })).toBe(true)
  })
})
