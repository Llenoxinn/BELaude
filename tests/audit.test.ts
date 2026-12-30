import { describe, expect, it } from 'vitest'
import { statusCopy } from '@/lib/copy'
import { makeQuickTerm, quickCourseInput, quickCourseTreatment, quickTermErrors } from '@/lib/quickGwa'
import { computeResults, unitsTally } from '@/lib/results'
import { blankSemester, initialState, type AppState, type Semester } from '@/lib/state'
import { semesterIssues } from '@/lib/validate'

const now = new Date(2026, 11, 30)
const app = (total: number, semesters: Semester[]): AppState => ({
  ...initialState,
  campusId: 'other',
  custom: { totalUnits: String(total), semesters: '8' },
  semesters,
})
const course = (code: string, units: string, grade: string) => ({ id: code, code, title: '', units, grade, expectedGrade: '' })

describe('grade calculator input', () => {
  const direct = (gwa: string, units: string) => quickTermErrors({ ...makeQuickTerm(1), mode: 'gwa', gwa, units })

  it.each(['0.5', '-2', '0', '99', '1,5', 'abc'])('flags a GWA of %s', (gwa) => {
    expect(direct(gwa, '18').gwa).toBeTruthy()
  })
  it.each(['-18', '0', '9999', 'abc'])('flags %s units', (units) => {
    expect(direct('1.5', units).units).toBeTruthy()
  })
  it('stays quiet on good values and empty fields', () => {
    expect(direct('1.5', '18')).toEqual({})
    expect(direct('', '')).toEqual({})
  })
  it('rejects a course of more than 40 units', () => {
    const typo = { id: 'a', code: 'A', units: '999', grade: '5.00', expectedGrade: '' }
    expect(quickCourseTreatment(typo)).toEqual({ kind: 'invalid', message: 'Units must be at most 40' })
    expect(quickCourseInput(typo).units).toBeNull()
  })
})

describe('failed units', () => {
  const issue = (gwa: string, failedUnits: string) =>
    semesterIssues(blankSemester(2025, 1, now, { gwa, units: '18', failedUnits }))?.failed

  it.each(['-5', 'abc', '19'])('flags %s failed units out of 18', (failed) => {
    expect(issue('2.50', failed)).toBeTruthy()
  })
  it('flags a GWA that is impossible with that many failed units', () => {
    expect(issue('1.00', '3')).toBeTruthy()
    // 3 units of 5.00 and 15 of 1.00 is 1.6667, which a student may type as 1.67 or 1.66
    expect(issue('1.66', '3')).toBeUndefined()
    expect(issue('2.50', '')).toBeUndefined()
  })
})

describe('units tally', () => {
  it('counts the units of a finished semester before its GWA is typed', () => {
    const t = unitsTally(app(36, [
      blankSemester(2026, 1, now, { units: '18' }),
      blankSemester(2026, 2, now, { plannedUnits: '18' }),
    ]))
    expect(t).toMatchObject({ passedDone: 18, sum: 36, matches: true })
  })
})

it('units tally counts courses waiting for a grade, but not PE', () => {
  const t = unitsTally(app(36, [
    blankSemester(2026, 1, now, { mode: 'courses', courses: [course('A 1', '15', '1.50'), course('B 1', '3', ''), course('PE 1', '2', '')] }),
    blankSemester(2026, 2, now, { plannedUnits: '18' }),
  ]))
  expect(t).toMatchObject({ passedDone: 18, matches: true })
})

describe('INC and thesis S', () => {
  const rest = blankSemester(2026, 2, now, { plannedUnits: '18' })

  it.each([['INC', 'CMSC 11'], ['S', 'CMSC 200']])('%s units still count as load carried', (grade, code) => {
    const r = computeResults(app(36, [
      blankSemester(2026, 1, now, { mode: 'courses', courses: [course('A 1', '14', '1.50'), course(code, '4', grade)] }),
      rest,
    ]))
    expect(r.underload.done).toHaveLength(0)
  })

  it('a light semester of only INCs is still an underload', () => {
    const r = computeResults(app(36, [blankSemester(2026, 1, now, { mode: 'courses', courses: [course('A 1', '9', 'INC')] }), rest]))
    expect(r.underload.done).toHaveLength(1)
  })

  it('a dropped course does not count as load carried', () => {
    const r = computeResults(app(36, [
      blankSemester(2026, 1, now, { mode: 'courses', courses: [course('A 1', '14', '1.50'), course('B 1', '4', 'DRP')] }),
      rest,
    ]))
    expect(r.underload.done).toHaveLength(1)
  })

  it('asks for the pending grade, not another semester, when nothing is left to take', () => {
    const r = computeResults(app(18, [
      blankSemester(2026, 1, now, { mode: 'courses', courses: [course('A 1', '15', '1.50'), course('B 1', '3', 'INC')] }),
    ]))
    expect(r.errors.join()).toMatch(/waiting for a grade/)
    expect(r.errors.join()).not.toMatch(/no semesters ahead/)
  })
})

it('says "your last semester" when only one is left', () => {
  const r = computeResults(app(36, [
    blankSemester(2026, 1, now, { gwa: '1.50', units: '18' }),
    blankSemester(2026, 2, now, { plannedUnits: '18' }),
  ]))
  expect(statusCopy(r).body).toMatch(/in your last semester/)
})

describe('all units passed, but another semester is still listed', () => {
  const past = blankSemester(2026, 1, now, { gwa: '1.50', units: '18' })
  const ahead = blankSemester(2026, 2, now, { plannedUnits: '0' })

  it('does not call the GWA final', () => {
    const c = statusCopy(computeResults(app(18, [past, ahead])))
    expect(c.headline).toBe('You’ve passed all your units, within Cum laude range so far.')
    expect(c.body).not.toMatch(/final GWA/)
  })
  it('still calls it final when nothing is left', () => {
    expect(statusCopy(computeResults(app(18, [past]))).body).toMatch(/Your final GWA is 1\.5000/)
  })
})

it('labels the all-3.00 finish as the worst passing case, since a pace of 4.00 ends worse than that', () => {
  const r = computeResults(app(36, [blankSemester(2026, 1, now, { gwa: '4', units: '18' }), blankSemester(2026, 2, now, { plannedUnits: '18' })]))
  expect(r.scenarios.find((s) => s.id === 'worst')?.label).toBe('Worst passing case')
})
