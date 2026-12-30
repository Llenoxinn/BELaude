import { semesterTotals } from './gwa'
import { computeResults } from './results'
import { classifyCourse } from './rules'
import { parseNumber, totalUnits, type AppState, type Semester } from './state'

export function programErrors(state: AppState): { totalUnits?: string; semesters?: string; creditedUnits?: string } {
  const errors: { totalUnits?: string; semesters?: string; creditedUnits?: string } = {}
  const total = totalUnits(state)
  if (total === null) errors.totalUnits = 'Enter the total units counted in your GWA (a number above 0).'
  const sems = parseNumber(state.custom.semesters)
  if (!state.programId && (sems === null || sems < 1 || sems > 20 || !Number.isInteger(sems))) {
    errors.semesters = 'Enter how many regular semesters your program has (1 to 20).'
  }
  if (state.studentType === 'transferee-t2' && state.creditedUnits.trim() !== '') {
    const credited = parseNumber(state.creditedUnits)
    if (credited === null || credited < 0) errors.creditedUnits = 'Enter 0 or a positive number of credited units.'
    else if (total !== null && credited >= total) errors.creditedUnits = `Must be fewer than your program’s ${total} units.`
  }
  return errors
}

export function batchError(state: AppState, now = new Date()): string | null {
  const year = parseNumber(state.batchYear)
  if (year === null || !Number.isInteger(year) || year < 1950 || year > now.getFullYear() + 1) {
    return `Enter the year you entered UP, for example ${now.getFullYear() - 2}.`
  }
  return null
}

const MAX_SEMESTER_UNITS = 40

/** Courses that would count in the GWA but have no grade yet. */
export function ungradedCourses(s: Semester): number {
  return s.courses.filter((c) => {
    const t = classifyCourse({ code: c.code, units: parseNumber(c.units), grade: c.grade, countsInGWA: c.countsInGWA })
    return t.kind === 'pending' && t.reason === 'blank'
  }).length
}

export interface SemesterIssues {
  gwa?: string
  units?: string
  failed?: string
  general?: string
  courses?: Record<string, string>
}

export function semesterIssues(s: Semester): SemesterIssues | null {
  const issues: SemesterIssues = {}
  if (s.status === 'upcoming') {
    const u = parseNumber(s.plannedUnits)
    if (s.plannedUnits.trim() !== '' && (u === null || u < 0 || u > 40)) issues.units = 'Units must be between 0 and 40.'
  } else if (s.mode === 'gwa') {
    const g = parseNumber(s.gwa)
    const u = parseNumber(s.units)
    if (g === null) issues.gwa = 'Enter your semester GWA, or mark this semester as not done yet.'
    else if (g < 1 || g > 5) issues.gwa = 'A GWA is between 1.00 and 5.00.'
    if (u === null) issues.units = 'Enter the units counted in your GWA.'
    else if (u <= 0 || u > 40) issues.units = 'Units must be more than 0 (and at most 40).'
    if (s.failedUnits?.trim() && g !== null && u !== null && u > 0) {
      const f = parseNumber(s.failedUnits)
      if (f === null || f < 0 || f > u) issues.failed = `Failed units must be between 0 and ${u}.`
      // Best possible: every other unit at 1.00. The 0.01 allows for a GWA typed with two decimals.
      else if (g < (5 * f + (u - f)) / u - 0.01) {
        issues.failed = `With ${f} failed units, this GWA can’t be better than ${((5 * f + (u - f)) / u).toFixed(2)}. Check both numbers.`
      }
    }
  } else {
    const courses: Record<string, string> = {}
    let graded = 0
    for (const c of s.courses) {
      if (!c.grade) continue
      graded += 1
      const t = classifyCourse({ code: c.code, units: parseNumber(c.units), grade: c.grade, expectedGrade: c.expectedGrade, countsInGWA: c.countsInGWA })
      if (t.kind === 'invalid') courses[c.id] = t.message
    }
    if (Object.keys(courses).length) issues.courses = courses
    if (graded === 0) issues.general = 'Add a grade for at least one course, or switch to entering your GWA.'
    else {
      // A blank row would drop out of the GWA unnoticed, most of all for graduates, whose units aren't tallied.
      const blank = ungradedCourses(s)
      if (blank) issues.general = `${blank === 1 ? '1 course has' : `${blank} courses have`} no grade yet. Pick a grade, or remove any you didn’t take.`
      else {
        const { units } = semesterTotals({ mode: 'courses', courses: s.courses.map((c) => ({ ...c, units: parseNumber(c.units) })) })
        if (units > MAX_SEMESTER_UNITS) issues.general = `These courses add up to ${units} units, but a semester can have at most ${MAX_SEMESTER_UNITS}. Check the units for a typo.`
      }
    }
  }
  return Object.keys(issues).length ? issues : null
}

export function gradesIssues(state: AppState): Record<string, SemesterIssues> {
  const out: Record<string, SemesterIssues> = {}
  for (const s of state.semesters) {
    const issues = semesterIssues(s)
    if (issues) out[s.id] = issues
  }
  return out
}

/** A graduate's final GWA needs at least one numeric grade: all DRP, INC or P would show "n/a". */
export function finalGwaError(state: AppState): string | null {
  if (state.graduated !== true || state.semesters.some((s) => s.status === 'upcoming')) return null
  return computeResults(state).cumulativeGwa === null
    ? 'None of these grades count toward a GWA. Enter at least one numeric grade (1.00 to 5.00) to see your result.'
    : null
}

/** The furthest step the student can open from the stepper. */
export function maxStep(state: AppState): number {
  if (Object.keys(programErrors(state)).length) return 0
  if (batchError(state) || state.semesters.length === 0) return 1
  if (Object.keys(gradesIssues(state)).length || finalGwaError(state)) return 2
  return 3
}
