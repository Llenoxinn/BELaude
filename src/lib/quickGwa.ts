import { newId } from './state'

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
