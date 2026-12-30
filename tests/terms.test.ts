import { describe, expect, it } from 'vitest'
import { applyGraduated, blankSemester, buildSemesters, currentTerm, endedNotDone, initialState } from '@/lib/state'

describe('currentTerm (UP Cebu academic calendar)', () => {
  it.each([
    ['first day of 1st sem', new Date(2026, 7, 10), { ay: 2026, term: 1, started: true }],
    ['last day of 1st sem finals', new Date(2026, 11, 18, 23, 59), { ay: 2026, term: 1, started: true }],
    ['the day after finals', new Date(2026, 11, 19), { ay: 2026, term: 2, started: false }],
    ['Christmas break', new Date(2026, 11, 30), { ay: 2026, term: 2, started: false }],
    ['new year, before classes', new Date(2027, 0, 18), { ay: 2026, term: 2, started: false }],
    ['first day of 2nd sem', new Date(2027, 0, 19), { ay: 2026, term: 2, started: true }],
    ['last day of 2nd sem finals', new Date(2027, 5, 1), { ay: 2026, term: 2, started: true }],
    ['break before midyear', new Date(2027, 5, 2), { ay: 2026, term: 3, started: false }],
    ['first day of midyear', new Date(2027, 5, 11), { ay: 2026, term: 3, started: true }],
    ['last day of midyear finals', new Date(2027, 6, 21), { ay: 2026, term: 3, started: true }],
    ['break before the next year', new Date(2027, 6, 22), { ay: 2027, term: 1, started: false }],
  ])('%s', (_, date, expected) => {
    expect(currentTerm(date)).toEqual(expected)
  })
})

describe('buildSemesters over the Christmas break', () => {
  const base = { ...initialState, campusId: 'other', custom: { totalUnits: '150', semesters: '8' }, batchYear: '2025' }
  const doneCount = (list: { status: string }[]) => list.filter((s) => s.status === 'done').length

  it('counts the semester that just ended as done', () => {
    expect(doneCount(buildSemesters(base, new Date(2026, 11, 18)))).toBe(2)
    expect(doneCount(buildSemesters(base, new Date(2026, 11, 19)))).toBe(3)
  })

  it('never overrides a semester the student already has as not done', () => {
    const saved = buildSemesters(base, new Date(2026, 9, 31))
    expect(doneCount(buildSemesters({ ...base, semesters: saved }, new Date(2026, 11, 30)))).toBe(2)
  })
})

describe('endedNotDone', () => {
  const saved = blankSemester(2026, 1, new Date(2026, 9, 31))

  it('flags a saved semester only once its finals are over', () => {
    expect(endedNotDone(saved, new Date(2026, 11, 18))).toBe(false)
    expect(endedNotDone(saved, new Date(2026, 11, 19))).toBe(true)
  })

  it('leaves done semesters and the next one alone', () => {
    const now = new Date(2026, 11, 30)
    expect(endedNotDone({ ...saved, status: 'done' }, now)).toBe(false)
    expect(endedNotDone(blankSemester(2026, 2, now), now)).toBe(false)
  })
})

describe('applyGraduated between terms', () => {
  it.each([
    ['Christmas break', new Date(2026, 11, 30), { ay: 2026, term: 2 }],
    ['June break', new Date(2027, 5, 5), { ay: 2027, term: 1 }],
  ])('%s: a student still studying gets the next regular semester', (_, now, expected) => {
    const past = [blankSemester(2022, 1, now)]
    expect(applyGraduated(past, false, 2022, now)[1]).toMatchObject({ ...expected, status: 'upcoming' })
  })
})
