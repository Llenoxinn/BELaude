import { describe, expect, it } from 'vitest'
import { computeResults } from '@/lib/results'
import { roadmapData, stemRows } from '@/lib/roadmapCard'
import { blankSemester, initialState, type AppState, type Semester } from '@/lib/state'

const sem = (ay: number, term: 1 | 2, extra: Partial<Semester>): Semester => ({ ...blankSemester(ay, term, new Date(2026, 11, 30)), ...extra })
const done = (ay: number, term: 1 | 2, gwa: string) => sem(ay, term, { status: 'done', mode: 'gwa', gwa, units: '18' })
const ahead = (ay: number, term: 1 | 2, plannedGwa = '') => sem(ay, term, { status: 'upcoming', plannedUnits: '18', plannedGwa })
const card = (semesters: Semester[]) => {
  const app: AppState = { ...initialState, campusId: 'other', custom: { totalUnits: '72', semesters: '4' }, batchYear: '2025', semesters }
  return roadmapData(computeResults(app))
}

describe('roadmapData', () => {
  it('shows the target, the semesters ahead and the past ones', () => {
    const d = card([done(2025, 1, '1.40'), done(2025, 2, '1.40'), ahead(2026, 1), ahead(2026, 2)])!
    expect(d).toMatchObject({ tier: 'Magna cum laude', cutoff: '1.45', big: '1.50', orBetter: true, sub: 'in each of my next 2 semesters' })
    expect(d.ahead.map((r) => r.value)).toEqual(['1.50', '1.50'])
    expect(d.past.map((r) => r.value)).toEqual(['1.4000', '1.4000'])
  })

  it('shows where a full what-if plan ends, without calling it a target', () => {
    const d = card([done(2025, 1, '1.40'), done(2025, 2, '1.40'), ahead(2026, 1, '1.5'), ahead(2026, 2, '1.5')])!
    expect(d).toMatchObject({ big: '1.4500', orBetter: false, sub: 'Inside the Magna cutoff of 1.45' })
  })

  it('is null when no honor is within reach', () => {
    expect(card([done(2025, 1, '3.00'), done(2025, 2, '3.00'), done(2026, 1, '3.00'), ahead(2026, 2)])).toBeNull()
  })
})

describe('stemRows', () => {
  const list = (p: string, n: number) => Array.from({ length: n }, (_, i) => ({ label: `${p}${i + 1}`, value: '' }))
  const labels = (a: number, p: number, room: number) => stemRows(list('a', a), list('p', p), room).map((r) => r.label)

  it('runs from the last semester down to the first', () => {
    expect(labels(2, 2, 9)).toEqual(['a2', 'a1', 'p2', 'p1'])
  })

  it('drops the oldest semesters first, then the farthest ahead, and says how many', () => {
    expect(labels(2, 4, 4)).toEqual(['a2', 'a1', 'p4', 'and 3 earlier'])
    expect(labels(5, 0, 3)).toEqual(['and 3 later', 'a2', 'a1'])
    expect(labels(5, 4, 3)).toEqual(['and 3 later', 'a2', 'a1'])
  })
})
