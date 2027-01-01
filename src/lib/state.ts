import { findProgram, programGwaUnits, semesterGwaUnits, type Program, type ProgramCourse } from './programs'
import { rules, type TierId } from './rules'
import { localDate } from './utils'

export type Term = 1 | 2 | 3 // 3 = midyear

export type StudentType = 'regular' | 'transferee-t2' | 'shiftee' | 'irregular'

export interface Course {
  id: string
  code: string
  title: string
  units: string
  grade: string
  expectedGrade: string
  /** Set from prospectus data. */
  countsInGWA?: boolean
}

export interface Semester {
  id: string
  ay: number
  term: Term
  /** Prospectus label such as "2nd year, 1st sem". */
  yearLabel: string
  status: 'done' | 'upcoming'
  mode: 'gwa' | 'courses'
  /** Option A: the semester GWA and its GWA-counted units. */
  gwa: string
  units: string
  /** Optional failed (5.00) units included inside `units` when entering by semester GWA. */
  failedUnits?: string
  courses: Course[]
  /** For upcoming semesters: expected GWA-counted units, and an optional planned GWA (what-if). */
  plannedUnits: string
  plannedGwa: string
  /** True when a light regular semester (< 15 units) has an approved underload permit. */
  underloadExcused?: boolean
  /** True while `units` / `plannedUnits` hold BELaude's fill-in rather than what the student typed:
   *  a rebuild may replace them (for example with the study plan's units). */
  unitsAuto?: boolean
  plannedAuto?: boolean
  /** True while `courses` is the study plan's untouched list; false once the student changes it. Unset: never prefilled. */
  coursesAuto?: boolean
  /** Added by the student (extra year, midyear), so it is kept when the list is rebuilt. */
  extra?: boolean
}

export interface AppState {
  version: 1
  step: number
  campusId: string
  programId: string
  custom: { totalUnits: string; semesters: string }
  /** Student pathway for UP rules: regular, T2 transferee (external), shiftee/T1, or irregular/delayed. */
  studentType: StudentType
  /** Credited academic units from outside UP (T2 transferees only; excluded from UP GWA). */
  creditedUnits: string
  batchYear: string
  /** Asked only when every semester in the study plan is already past. */
  graduated: boolean | null
  /** A graduate's GWA from their transcript, to check BELaude's math against. */
  officialGwa: string
  semesters: Semester[]
  /** Study plan terms the student removed (as `termKey`), and the plan they were removed from. */
  removed: { plan: string; terms: number[] } | null
  focusTier: TierId | ''
}

export const OTHER_CAMPUS = 'other'
export const STORAGE_KEY = 'belaude:v1'

export const initialState: AppState = {
  version: 1,
  step: 0,
  campusId: 'upc',
  programId: '',
  custom: { totalUnits: '', semesters: '8' },
  studentType: 'regular',
  creditedUnits: '',
  batchYear: '',
  graduated: null,
  officialGwa: '',
  semesters: [],
  removed: null,
  focusTier: '',
}

let idCounter = 0
export function newId(prefix = 'id'): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 6)}`
}

// ---------- terms ----------

export function termKey(ay: number, term: Term): number {
  return ay * 10 + term
}

/**
 * The term in progress on a date or, between terms, the next one (`started` is false until classes begin).
 * A term is over the day after its last final exam.
 */
export function currentTerm(now: Date): { ay: number; term: Term; started: boolean } {
  const { firstSem, secondSem, midyear } = rules.academicCalendar
  const y = now.getFullYear()
  const day = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  if (day > firstSem.end) return { ay: y, term: 2, started: false }
  if (day <= secondSem.end) return { ay: y - 1, term: 2, started: day >= secondSem.start }
  if (day <= midyear.end) return { ay: y - 1, term: 3, started: day >= midyear.start }
  return { ay: y, term: 1, started: day >= firstSem.start }
}

/** Over by the calendar but still marked as not done: grades may be pending, so the student decides. */
export function endedNotDone(s: Semester, now: Date): boolean {
  const cur = currentTerm(now)
  return s.status !== 'done' && termKey(s.ay, s.term) < termKey(cur.ay, cur.term)
}

export function termName(term: Term): string {
  return term === 1 ? '1st sem' : term === 2 ? '2nd sem' : 'Midyear'
}

export function ayLabel(ay: number): string {
  return `AY ${ay}–${String((ay + 1) % 100).padStart(2, '0')}`
}

export function semesterLabel(s: Pick<Semester, 'ay' | 'term'>): string {
  return `${termName(s.term)}, ${ayLabel(s.ay)}`
}

export function sortSemesters(list: Semester[]): Semester[] {
  return [...list].sort((a, b) => termKey(a.ay, a.term) - termKey(b.ay, b.term))
}

// ---------- program ----------

export function activeProgram(state: AppState): Program | null {
  return state.campusId === OTHER_CAMPUS || !state.programId ? null : findProgram(state.campusId, state.programId)
}

export function parseNumber(value: string): number | null {
  if (value.trim() === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** Total GWA-counted units of the degree (T). */
export function totalUnits(state: AppState): number | null {
  const program = activeProgram(state)
  if (program) return programGwaUnits(program)
  const t = parseNumber(state.custom.totalUnits)
  return t !== null && t > 0 ? t : null
}

interface Slot {
  ay: number
  term: Term
  yearLabel: string
  nominalUnits: number | null
  courses: ProgramCourse[]
  /** True when the units are a guess (own numbers), not read from a study plan. */
  estimated: boolean
}

function programSlots(state: AppState, batch: number): Slot[] {
  const program = activeProgram(state)
  if (program) {
    const slots: Slot[] = []
    let ay = batch
    let nextRegular: 1 | 2 = 1
    for (const sem of program.semesters) {
      let term: Term
      if (sem.kind === 'midyear') {
        term = 3
      } else {
        term = nextRegular
        nextRegular = nextRegular === 1 ? 2 : 1
      }
      slots.push({
        ay,
        term,
        yearLabel: sem.label,
        nominalUnits: semesterGwaUnits(sem),
        courses: sem.courses ?? [],
        estimated: false,
      })
      if (term === 3 || (term === 2 && program.semesters[slots.length]?.kind !== 'midyear')) ay += 1
    }
    return slots
  }
  const count = Math.max(1, Math.min(20, Math.round(parseNumber(state.custom.semesters) ?? 8)))
  const t = totalUnits(state)
  // Whole units only: 155 over 8 semesters is five 19s and three 20s (the extra ones last), never 19.38.
  const whole = t ? Math.round(t) : null
  const base = whole ? Math.floor(whole / count) : 0
  const extra = whole ? whole - base * count : 0
  return Array.from({ length: count }, (_, i) => ({
    ay: batch + Math.floor(i / 2),
    term: (i % 2 === 0 ? 1 : 2) as Term,
    yearLabel: `${ordinal(Math.floor(i / 2) + 1)} year, ${termName((i % 2 === 0 ? 1 : 2) as Term)}`,
    nominalUnits: whole ? base + (i >= count - extra ? 1 : 0) : null,
    courses: [],
    estimated: true,
  }))
}

/** Year of study from the batch: for batch 2022, AY 2026–27 is the 5th year. */
export function yearLabelFor(ay: number, term: Term, batch: number | null): string {
  if (batch === null || ay < batch) return ''
  return `${ordinal(ay - batch + 1)} year, ${termName(term)}`
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export function blankSemester(ay: number, term: Term, now: Date, extra: Partial<Semester> = {}): Semester {
  const cur = currentTerm(now)
  return {
    id: newId('s'),
    ay,
    term,
    yearLabel: '',
    status: termKey(ay, term) < termKey(cur.ay, cur.term) ? 'done' : 'upcoming',
    mode: 'gwa',
    gwa: '',
    units: '',
    courses: [],
    plannedUnits: '',
    plannedGwa: '',
    ...extra,
  }
}

/** The study plan's courses as rows waiting for a grade. */
function planCourses(slot: Slot): Pick<Semester, 'courses' | 'coursesAuto'> {
  return {
    courses: slot.courses.map((c) => ({
      id: newId('c'),
      code: c.code,
      title: c.title ?? '',
      units: String(c.units),
      grade: '',
      expectedGrade: '',
      ...(c.countsInGWA !== undefined ? { countsInGWA: c.countsInGWA } : {}),
    })),
    coursesAuto: slot.courses.length ? true : undefined,
  }
}

function hasData(s: Semester): boolean {
  return s.gwa !== '' || s.courses.some((c) => c.grade !== '') || s.plannedGwa !== ''
}

/**
 * Builds the semester list from the program and batch year. Semesters the student already
 * filled in are kept (matched by term), as are extra ones they added themselves.
 */
export function buildSemesters(state: AppState, now = new Date()): Semester[] {
  const batch = parseNumber(state.batchYear)
  if (batch === null) return state.semesters
  const existing = new Map(state.semesters.map((s) => [termKey(s.ay, s.term), s]))
  const used = new Set<number>()
  const slots = programSlots(state, batch)
  const removed = removedTerms(state)
  const wanted = slots.filter((slot) => !removed.includes(termKey(slot.ay, slot.term)))
  // With every term removed there would be no list to work with, so the plan starts over.
  const built = (wanted.length || state.semesters.length ? wanted : slots).map((slot) => {
    const key = termKey(slot.ay, slot.term)
    const prev = existing.get(key)
    const units = slot.nominalUnits !== null ? String(slot.nominalUnits) : ''
    // A guessed load is fine for planning ahead, but a finished semester needs its real units.
    const doneUnits = slot.estimated ? '' : units
    if (prev) {
      used.add(key)
      // Units the student typed are kept; BELaude's own fill-ins follow the current plan.
      const keepUnits = prev.units !== '' && !prev.unitsAuto
      const keepPlanned = prev.plannedUnits !== '' && !prev.plannedAuto
      // An emptied list (false) stays empty; a list typed before prefilling existed (unset) stays too.
      const keepCourses = prev.coursesAuto === false || (!prev.coursesAuto && prev.courses.length > 0)
      return {
        ...prev,
        ...(keepCourses ? {} : planCourses(slot)),
        yearLabel: slot.yearLabel,
        units: keepUnits ? prev.units : doneUnits,
        unitsAuto: keepUnits ? prev.unitsAuto : doneUnits !== '',
        plannedUnits: keepPlanned ? prev.plannedUnits : units,
        plannedAuto: keepPlanned ? prev.plannedAuto : units !== '',
      }
    }
    // Semester GWA and units are the default; entering each course is optional.
    return blankSemester(slot.ay, slot.term, now, {
      ...planCourses(slot),
      yearLabel: slot.yearLabel,
      units: doneUnits,
      unitsAuto: doneUnits !== '',
      plannedUnits: units,
      plannedAuto: units !== '',
    })
  })
  // Kept semesters outside the plan get their year from this batch, not from an earlier one. Anything
  // before the batch year can't be real (a corrected typo in the year), so it goes.
  const kept = state.semesters
    .filter((s) => s.ay >= batch && !used.has(termKey(s.ay, s.term)) && (hasData(s) || s.extra))
    .map((s) => ({ ...s, yearLabel: yearLabelFor(s.ay, s.term, batch) }))
  return sortSemesters([...built, ...kept])
}

/** Removals only hold for the program and batch they were made in; in another plan those terms are different. */
function planId(s: AppState): string {
  return [s.campusId, s.programId, s.batchYear.trim(), s.programId ? '' : s.custom.semesters.trim()].join('|')
}

/** Terms the student removed from the current plan and has not added again. */
export function removedTerms(state: AppState): number[] {
  if (state.removed?.plan !== planId(state)) return []
  const listed = new Set(state.semesters.map((s) => termKey(s.ay, s.term)))
  return state.removed.terms.filter((key) => !listed.has(key))
}

/** Removes a semester for good: rebuilding the list does not bring it back, `restoreSemesters` does. */
export function removeSemester(state: AppState, id: string, now = new Date()): AppState {
  const gone = state.semesters.find((s) => s.id === id)
  if (!gone) return state
  const next = { ...state, semesters: state.semesters.filter((s) => s.id !== id) }
  const key = termKey(gone.ay, gone.term)
  // One the student added is not in the plan, so there is nothing to remember.
  if (!buildSemesters(next, now).some((s) => termKey(s.ay, s.term) === key)) return next
  return { ...next, removed: { plan: planId(state), terms: [...removedTerms(state), key] } }
}

export function restoreSemesters(state: AppState, now = new Date()): AppState {
  const next = { ...state, removed: null }
  return { ...next, semesters: buildSemesters(next, now) }
}

/**
 * Brings a saved list up to date with the study plan (fill-ins, prefilled courses) without
 * putting back semesters the student removed.
 */
export function refreshSemesters(state: AppState, now = new Date()): AppState {
  const rebuilt = new Map(buildSemesters(state, now).map((s) => [s.id, s]))
  return { ...state, semesters: state.semesters.map((s) => rebuilt.get(s.id) ?? s) }
}

/**
 * Applies the answer to "Have you graduated?". A graduate keeps only semesters already taken; a
 * student still studying gets the term in progress (or the next regular one) as a semester ahead.
 */
export function applyGraduated(list: Semester[], graduated: boolean, batch: number | null, now = new Date()): Semester[] {
  if (graduated) return list.filter((s) => s.status === 'done' || hasData(s))
  if (list.some((s) => s.status === 'upcoming')) return list
  const cur = currentTerm(now)
  const ahead = cur.term === 3 ? { ay: cur.ay + 1, term: 1 as Term } : cur
  if (list.some((s) => termKey(s.ay, s.term) === termKey(ahead.ay, ahead.term))) return list
  return sortSemesters([...list, blankSemester(ahead.ay, ahead.term, now, { status: 'upcoming', extra: true, yearLabel: yearLabelFor(ahead.ay, ahead.term, batch) })])
}

/** Next free term after the last semester, for "add a semester". */
export function nextTerm(list: Semester[], midyear: boolean): { ay: number; term: Term } {
  const sorted = sortSemesters(list)
  const last = sorted[sorted.length - 1]
  if (!last) return { ay: new Date().getFullYear(), term: 1 }
  const taken = new Set(list.map((s) => termKey(s.ay, s.term)))
  if (midyear) {
    for (let ay = sorted[0].ay; ay <= last.ay + 1; ay++) {
      if (!taken.has(termKey(ay, 3))) return { ay, term: 3 }
    }
  }
  if (last.term === 1) return { ay: last.ay, term: 2 }
  return { ay: last.ay + 1, term: 1 }
}

// ---------- persistence ----------

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    // Saves from before fill-ins were tracked may hold a guess like 19.38, or no course list.
    return refreshSemesters(parseImport(raw))
  } catch {
    return null
  }
}

export function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage blocked; nothing to clear
  }
}

/** Validates an exported JSON file. Throws with a readable message when it isn’t one. */
export function parseImport(text: string): AppState {
  const data = JSON.parse(text) as Partial<AppState>
  if (!data || data.version !== 1 || !Array.isArray(data.semesters)) {
    throw new Error('This file is not a BELaude backup.')
  }
  const validTypes: StudentType[] = ['regular', 'transferee-t2', 'shiftee', 'irregular']
  return {
    ...initialState,
    ...data,
    studentType: validTypes.includes(data.studentType as StudentType) ? (data.studentType as StudentType) : 'regular',
    creditedUnits: asText(data.creditedUnits),
    batchYear: asText(data.batchYear),
    officialGwa: asText(data.officialGwa),
    custom: { totalUnits: asText(data.custom?.totalUnits), semesters: asText(data.custom?.semesters ?? initialState.custom.semesters) },
    semesters: data.semesters.map((s) => ({
      ...blankSemester(s.ay, s.term, new Date()),
      ...s,
      // A hand-edited file may hold numbers where the form keeps text.
      gwa: asText(s.gwa),
      units: asText(s.units),
      failedUnits: asText(s.failedUnits),
      plannedUnits: asText(s.plannedUnits),
      plannedGwa: asText(s.plannedGwa),
      underloadExcused: Boolean(s.underloadExcused),
      // Older saves have no flags. Units are whole or half numbers, so a value like 19.38 was BELaude's guess.
      unitsAuto: s.unitsAuto ?? notUnits(asText(s.units)),
      plannedAuto: s.plannedAuto ?? notUnits(asText(s.plannedUnits)),
      courses: (s.courses ?? []).map((c) => ({
        ...c,
        code: asText(c.code),
        title: asText(c.title),
        units: asText(c.units),
        grade: asText(c.grade),
        expectedGrade: asText(c.expectedGrade),
      })),
    })),
  }
}

function asText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

function notUnits(value: string | undefined): boolean {
  const n = Number(value)
  return !!value && Number.isFinite(n) && !Number.isInteger(n * 2)
}

export function exportFileName(): string {
  return `belaude-backup-${localDate()}.json`
}
