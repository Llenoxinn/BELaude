import { describe, expect, it } from 'vitest'
import { safeParseImport } from '@/lib/security'
import { gradesIssues, maxStep } from '@/lib/validate'
import { buildSemesters, initialState, refreshSemesters, removedTerms, removeSemester, restoreSemesters, type AppState, type Semester } from '@/lib/state'

const now = new Date(2026, 11, 30)
const cs: AppState = { ...initialState, programId: 'bs-computer-science', batchYear: '2024' }
const built = (s: AppState) => ({ ...s, semesters: buildSemesters(s, now) })
const codes = (s: Semester) => s.courses.map((c) => c.code)
const editFirst = (s: AppState, p: Partial<Semester>) => ({ ...s, semesters: s.semesters.map((x, i) => (i === 0 ? { ...x, ...p } : x)) })

describe('courses prefilled from the study plan', () => {
  it('fills every semester with ungraded courses in the right term', () => {
    const { semesters } = built(cs)
    expect(codes(semesters[0])).toEqual(['SAS 1', 'KAS 1', 'CMSC 11', 'CMSC 56', 'MATH 53', 'STAT 123'])
    expect(codes(semesters.find((s) => s.term === 3)!)).toEqual(['CMSC 195'])
    expect(semesters.every((s) => s.courses.length > 0 && s.courses.every((c) => c.grade === ''))).toBe(true)
    expect(semesters[0].courses[4]).toMatchObject({ title: 'Elementary Analysis I', units: '5' })
    // Knowing the semester GWA is still the quickest way in.
    expect(semesters[0].mode).toBe('gwa')
  })

  it('swaps untouched courses when the program changes', () => {
    const next = built({ ...built(cs), programId: 'bs-biology' })
    expect(codes(next.semesters[0])).toContain('BIO 11')
    expect(codes(next.semesters[0])).not.toContain('CMSC 11')
  })

  it('clears untouched courses when the student switches to their own numbers', () => {
    const next = built({ ...built(cs), campusId: 'other', programId: '', custom: { totalUnits: '155', semesters: '8' } })
    expect(next.semesters[0].courses).toEqual([])
    expect(next.semesters[0].coursesAuto).toBeUndefined()
  })

  it('keeps a list the student changed, even an emptied one', () => {
    const start = built(cs)
    const graded = start.semesters[0].courses.map((c, i) => (i === 0 ? { ...c, grade: '1.25' } : c))
    expect(built(editFirst(start, { courses: graded, coursesAuto: false })).semesters[0].courses).toEqual(graded)
    expect(built(editFirst(start, { courses: [], coursesAuto: false })).semesters[0].courses).toEqual([])
  })

  it('fills older saves without a course list and leaves typed ones alone', () => {
    const start = built(cs)
    const old = editFirst(start, { courses: [], coursesAuto: undefined })
    expect(built(old).semesters[0].courses).toHaveLength(6)
    const typed = [{ id: 'c1', code: 'CMSC 11', title: '', units: '3', grade: '', expectedGrade: '' }]
    expect(built(editFirst(start, { courses: typed, coursesAuto: undefined })).semesters[0].courses).toEqual(typed)
  })

  it('keeps Results closed until every listed course has a grade, even for graduates', () => {
    const start = built({ ...cs, batchYear: '2018', graduated: true })
    const grade = (n: number) => ({
      ...start,
      semesters: start.semesters.map((s) => ({ ...s, mode: 'courses' as const, courses: s.courses.map((c, i) => ({ ...c, grade: i < n ? '1.50' : '' })) })),
    })
    expect(gradesIssues(grade(5))[start.semesters[0].id].general).toMatch(/^1 course has no grade yet/)
    expect(maxStep(grade(5))).toBe(2)
    expect(maxStep(grade(99))).toBe(3)
  })

  it('refreshes a saved list without bringing back removed semesters', () => {
    const start = built(cs)
    const old = { ...start, semesters: start.semesters.slice(1).map((s) => ({ ...s, courses: [], coursesAuto: undefined })) }
    const back = refreshSemesters(old, now)
    expect(back.semesters.map((s) => s.id)).toEqual(old.semesters.map((s) => s.id))
    expect(codes(back.semesters[0])).toContain('CMSC 21')
    // A hand-edited file may list a term twice: neither copy may replace the other.
    const twin = { ...start.semesters[0], id: 'twin', gwa: '1.25' }
    const both = refreshSemesters({ ...start, semesters: [twin, ...start.semesters] }, now).semesters
    expect(both.slice(0, 2).map((s) => [s.id, s.gwa])).toEqual([['twin', '1.25'], [start.semesters[0].id, '']])
    // A half-typed batch year must not empty the list.
    expect(refreshSemesters({ ...start, batchYear: '20' }, now).semesters).toHaveLength(start.semesters.length)
  })

  it('keeps a removed semester out when the list is rebuilt, until it is put back', () => {
    const start = built(cs)
    const gone = start.semesters[2]
    const cut = removeSemester(start, gone.id, now)
    const has = (s: AppState) => s.semesters.some((x) => x.ay === gone.ay && x.term === gone.term)
    expect(has(built(cut))).toBe(false)
    expect(built(cut).semesters).toHaveLength(8)
    expect(built(safeParseImport(JSON.stringify(cut))).semesters).toHaveLength(8)
    const back = restoreSemesters(cut, now)
    expect(has(back)).toBe(true)
    expect(removedTerms(back)).toEqual([])
  })

  it('forgets removals in another program or batch, and never leaves an empty list', () => {
    const start = built(cs)
    const cut = removeSemester(start, start.semesters[2].id, now)
    expect(built({ ...cut, programId: 'bs-biology' }).semesters).toHaveLength(8)
    expect(built({ ...cut, batchYear: '2023' }).semesters).toHaveLength(9)
    expect(built(cut).semesters).toHaveLength(8)
    const none = start.semesters.reduce((s, x) => removeSemester(s, x.id, now), start)
    expect(none.semesters).toEqual([])
    expect(built(none).semesters).toHaveLength(9)
  })

  it('does not remember removing a semester the student added', () => {
    const start = built(cs)
    const added = { ...start.semesters[8], id: 'extra', ay: 2030, extra: true }
    const cut = removeSemester({ ...start, semesters: [...start.semesters, added] }, 'extra', now)
    expect(removedTerms(cut)).toEqual([])
    expect(cut.semesters).toHaveLength(9)
  })

  it('stops a units typo and a final GWA with no numeric grade', () => {
    const start = built({ ...cs, batchYear: '2018', graduated: true })
    const all = (grade: string, units?: string) => ({
      ...start,
      semesters: start.semesters.map((s) => ({ ...s, mode: 'courses' as const, courses: s.courses.map((c, i) => ({ ...c, grade, units: i === 0 && units ? units : c.units })) })),
    })
    expect(gradesIssues(all('1.50', '999'))[start.semesters[0].id].general).toMatch(/at most 40/)
    expect(maxStep(all('DRP'))).toBe(2)
    expect(maxStep(all('INC'))).toBe(2)
    expect(maxStep(all('1.50'))).toBe(3)
  })

  it('survives a backup round trip', () => {
    const state = editFirst(built(cs), { coursesAuto: false })
    const back = safeParseImport(JSON.stringify(state))
    expect(back.semesters[0].coursesAuto).toBe(false)
    expect(back.semesters[1].coursesAuto).toBe(true)
    expect(back.semesters[0].courses).toEqual(state.semesters[0].courses)
  })
})
