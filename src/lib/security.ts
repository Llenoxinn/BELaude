import { initialState, newId, parseImport, type AppState, type Semester } from './state'

/** Upper bounds on imported backup files to prevent browser memory/storage DoS. */
export const MAX_BACKUP_BYTES = 512 * 1024 // 512 KB
export const MAX_SEMESTERS = 60
export const MAX_COURSES_PER_SEMESTER = 40
export const MAX_TEXT_LENGTH = 200

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const VALID_TIERS = new Set(['', 'summa', 'magna', 'cum'])
const VALID_STUDENT_TYPES = new Set(['regular', 'transferee-t2', 'shiftee', 'irregular'])
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function clampText(value: unknown, max = MAX_TEXT_LENGTH): string {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return ''
  const s = String(value)
  return s.length > max ? s.slice(0, max) : s
}

function safeId(raw: unknown, prefix: string, seen: Set<string>): string {
  const candidate = typeof raw === 'string' && SAFE_ID_RE.test(raw) ? raw : newId(prefix)
  if (!seen.has(candidate)) {
    seen.add(candidate)
    return candidate
  }
  const fresh = newId(prefix)
  seen.add(fresh)
  return fresh
}

function hasForbiddenKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || typeof value !== 'object' || value === null) return false
  if (Array.isArray(value)) return value.some((item) => hasForbiddenKeys(item, depth + 1))
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) return true
    if (hasForbiddenKeys((value as Record<string, unknown>)[key], depth + 1)) return true
  }
  return false
}

/** Allows only http(s) URLs for external links loaded from data files. */
export function safeExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null
  } catch {
    return null
  }
}

/** Lightweight email format check for the optional reply-to field in reports. */
export function isValidEmail(email: string): boolean {
  const trimmed = email.trim()
  return trimmed.length > 0 && trimmed.length <= 254 && EMAIL_RE.test(trimmed)
}

/**
 * Strictly validates and sanitizes a JSON backup string before delegating to `parseImport`.
 * Guards against oversized files, malformed arrays/null items, out-of-range fields,
 * prototype-pollution keys, and DOM-selector-breaking semester/course IDs.
 */
export function safeParseImport(text: string): AppState {
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('This file is empty.')
  }
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) {
    throw new Error('This file is too large to be a BELaude backup (max 512 KB).')
  }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON.')
  }

  if (!isPlainObject(raw) || raw.version !== 1 || !Array.isArray(raw.semesters)) {
    throw new Error('This file is not a BELaude backup.')
  }
  if (hasForbiddenKeys(raw)) {
    throw new Error('This file contains unsupported keys and was rejected.')
  }
  if (raw.semesters.length > MAX_SEMESTERS) {
    throw new Error(`This file has too many semesters (max ${MAX_SEMESTERS}).`)
  }

  const seenSemIds = new Set<string>()
  const cleanSemesters = raw.semesters.map((item) => {
    if (!isPlainObject(item)) {
      throw new Error('This file is not a BELaude backup.')
    }
    const ay = Number(item.ay)
    const term = Number(item.term)
    if (!Number.isInteger(ay) || ay < 1950 || ay > 2150) {
      throw new Error('This file has an invalid academic year.')
    }
    if (term !== 1 && term !== 2 && term !== 3) {
      throw new Error('This file has an invalid semester term.')
    }
    if (item.courses !== undefined && !Array.isArray(item.courses)) {
      throw new Error('This file has an invalid course list.')
    }
    const rawCourses = (item.courses as unknown[] | undefined) ?? []
    if (rawCourses.length > MAX_COURSES_PER_SEMESTER) {
      throw new Error(`A semester in this file has too many courses (max ${MAX_COURSES_PER_SEMESTER}).`)
    }

    const seenCourseIds = new Set<string>()
    const courses = rawCourses.map((c) => {
      if (!isPlainObject(c)) {
        throw new Error('This file has an invalid course entry.')
      }
      return {
        id: safeId(c.id, 'c', seenCourseIds),
        code: clampText(c.code, 40),
        title: clampText(c.title, 120),
        units: clampText(c.units, 16),
        grade: clampText(c.grade, 16),
        expectedGrade: clampText(c.expectedGrade, 16),
        ...(typeof c.countsInGWA === 'boolean' ? { countsInGWA: c.countsInGWA } : {}),
      }
    })

    const status: Semester['status'] = item.status === 'done' || item.status === 'upcoming' ? item.status : 'upcoming'
    const mode: Semester['mode'] = item.mode === 'courses' ? 'courses' : 'gwa'

    return {
      id: safeId(item.id, 's', seenSemIds),
      ay,
      term: term as 1 | 2 | 3,
      yearLabel: clampText(item.yearLabel, 60),
      status,
      mode,
      gwa: clampText(item.gwa, 16),
      units: clampText(item.units, 16),
      failedUnits: clampText(item.failedUnits, 16),
      courses,
      plannedUnits: clampText(item.plannedUnits, 16),
      plannedGwa: clampText(item.plannedGwa, 16),
      ...(typeof item.underloadExcused === 'boolean' ? { underloadExcused: item.underloadExcused } : {}),
      ...(typeof item.unitsAuto === 'boolean' ? { unitsAuto: item.unitsAuto } : {}),
      ...(typeof item.plannedAuto === 'boolean' ? { plannedAuto: item.plannedAuto } : {}),
      ...(typeof item.coursesAuto === 'boolean' ? { coursesAuto: item.coursesAuto } : {}),
      ...(typeof item.extra === 'boolean' ? { extra: item.extra } : {}),
    }
  })

  const customRaw = isPlainObject(raw.custom) ? raw.custom : {}
  const stepNum = Number(raw.step)
  const step = Number.isInteger(stepNum) ? Math.max(0, Math.min(3, stepNum)) : 0
  const removedRaw = isPlainObject(raw.removed) && Array.isArray(raw.removed.terms) ? raw.removed : null
  const removed = removedRaw && {
    plan: clampText(removedRaw.plan),
    terms: (removedRaw.terms as unknown[]).filter((t): t is number => Number.isInteger(t)).slice(0, MAX_SEMESTERS),
  }
  const focusTier = typeof raw.focusTier === 'string' && VALID_TIERS.has(raw.focusTier) ? raw.focusTier : ''
  const studentType = typeof raw.studentType === 'string' && VALID_STUDENT_TYPES.has(raw.studentType) ? raw.studentType : 'regular'
  const graduated = typeof raw.graduated === 'boolean' ? raw.graduated : null

  // Whitelisted v1 payload passed through parseImport to preserve legacy unitsAuto/plannedAuto normalization.
  const sanitized = {
    version: 1 as const,
    step,
    campusId: clampText(raw.campusId, 40) || initialState.campusId,
    programId: clampText(raw.programId, 80),
    custom: {
      totalUnits: clampText(customRaw.totalUnits, 16),
      semesters: clampText(customRaw.semesters ?? initialState.custom.semesters, 16),
    },
    studentType,
    creditedUnits: clampText(raw.creditedUnits, 16),
    batchYear: clampText(raw.batchYear, 16),
    graduated,
    officialGwa: clampText(raw.officialGwa, 16),
    semesters: cleanSemesters,
    removed,
    focusTier,
  }

  return parseImport(JSON.stringify(sanitized))
}
