import { classifyCourse, type CourseInput, type CourseTreatment } from './rules'
import { newId, parseNumber } from './state'

export interface QuickCourse {
  id: string
  code: string
  units: string
  grade: string
  expectedGrade: string
}

export interface QuickTerm {
  id: string
  name: string
  kind: 'regular' | 'midyear'
  mode: 'courses' | 'gwa'
  gwa: string
  units: string
  courses: QuickCourse[]
}

export const QUICK_GWA_STORAGE_KEY = 'belaude:quick-gwa:v1'

export function blankQuickCourse(): QuickCourse {
  return { id: newId('qc'), code: '', units: '3', grade: '', expectedGrade: '' }
}

export function makeQuickTerm(index: number, kind: 'regular' | 'midyear' = 'regular'): QuickTerm {
  return {
    id: newId('qt'),
    name: kind === 'midyear' ? 'Midyear term' : `Semester ${index}`,
    kind,
    mode: 'courses',
    gwa: '',
    units: '',
    courses: Array.from({ length: kind === 'midyear' ? 2 : 5 }, blankQuickCourse),
  }
}

/** Adds a term whose name is not on the page yet, even after an earlier one was removed. */
export function addQuickTerm(list: QuickTerm[], kind: QuickTerm['kind']): QuickTerm[] {
  const names = new Set(list.map((t) => t.name))
  let n = kind === 'midyear' ? 1 : list.filter((t) => t.kind === 'regular').length + 1
  const term = makeQuickTerm(n, kind)
  while (names.has(term.name)) {
    n += 1
    term.name = kind === 'midyear' ? `Midyear term ${n}` : `Semester ${n}`
  }
  return [...list, term]
}

/** Something the student typed that would be lost with the term. */
export function quickTermHasData(t: QuickTerm): boolean {
  return t.gwa.trim() !== '' || t.units.trim() !== '' || t.courses.some((c) => c.code.trim() !== '' || c.grade !== '')
}

/** A row as the GWA math reads it. Units over 40 are a typo (300 for 3.00), so the row is left out. */
export function quickCourseInput(c: QuickCourse): CourseInput {
  const units = parseNumber(c.units)
  return { code: c.code, units: units !== null && units > 40 ? null : units, grade: c.grade, expectedGrade: c.expectedGrade }
}

export function quickCourseTreatment(c: QuickCourse): CourseTreatment {
  const t = classifyCourse(quickCourseInput(c))
  return t.kind === 'invalid' && (parseNumber(c.units) ?? 0) > 40 ? { kind: 'invalid', message: 'Units must be at most 40' } : t
}

/** Problems with a typed semester GWA or units. Empty fields are fine: the student is still typing. */
export function quickTermErrors(term: QuickTerm): { gwa?: string; units?: string } {
  const errors: { gwa?: string; units?: string } = {}
  if (term.mode !== 'gwa') return errors
  const gwa = parseNumber(term.gwa)
  const units = parseNumber(term.units)
  if (term.gwa.trim() !== '' && (gwa === null || gwa < 1 || gwa > 5)) errors.gwa = 'A GWA is between 1.00 and 5.00.'
  if (term.units.trim() !== '' && (units === null || units <= 0 || units > 40)) errors.units = 'Units must be more than 0 (and at most 40).'
  return errors
}

export function initialQuickTerms(): QuickTerm[] {
  return [makeQuickTerm(1, 'regular')]
}

function asText(value: unknown, fallback = ''): string {
  return value === null || value === undefined ? fallback : String(value)
}

function sanitizeCourse(raw: unknown): QuickCourse {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : newId('qc'),
    code: asText(obj.code),
    units: asText(obj.units, '3'),
    grade: asText(obj.grade),
    expectedGrade: asText(obj.expectedGrade),
  }
}

function sanitizeTerm(raw: unknown, index: number): QuickTerm {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const kind = obj.kind === 'midyear' ? 'midyear' : 'regular'
  const mode = obj.mode === 'gwa' ? 'gwa' : 'courses'
  const rawCourses = Array.isArray(obj.courses) ? obj.courses : []
  const courses = rawCourses.length > 0 ? rawCourses.map(sanitizeCourse) : [blankQuickCourse()]
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : newId('qt'),
    name: asText(obj.name, kind === 'midyear' ? 'Midyear term' : `Semester ${index + 1}`),
    kind,
    mode,
    gwa: asText(obj.gwa),
    units: asText(obj.units),
    courses,
  }
}

/**
 * Safely parses stored Quick GWA terms from localStorage. Tolerates missing fields,
 * numeric values where text is expected, or corrupt data without crashing.
 */
export function parseQuickTerms(raw: string | null): QuickTerm[] {
  if (!raw) return initialQuickTerms()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return initialQuickTerms()
    return parsed.map((item, idx) => sanitizeTerm(item, idx))
  } catch {
    return initialQuickTerms()
  }
}

export function loadQuickTerms(): QuickTerm[] {
  try {
    return parseQuickTerms(localStorage.getItem(QUICK_GWA_STORAGE_KEY))
  } catch {
    return initialQuickTerms()
  }
}
