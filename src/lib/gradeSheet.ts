/**
 * Reads a student's grade spreadsheet (.xlsx) on this device and turns it into calculator state.
 * No fixed layout: columns are found by their headers or their contents, and what the file leaves out
 * is filled from the study plans. An .xlsx is a zip of XML files, which the browser can unpack without a library.
 */
import { campuses, type Program } from './programs'
import { ALL_GRADES, NUMERIC_GRADES, excludedByCode } from './rules'
import { MAX_COURSES_PER_SEMESTER, safeParseImport } from './security'
import {
  OTHER_CAMPUS,
  activeProgram,
  blankSemester,
  buildSemesters,
  currentTerm,
  newId,
  sortSemesters,
  termKey,
  yearLabelFor,
  type AppState,
  type Course,
  type Semester,
  type Term,
} from './state'

export const MAX_SHEET_BYTES = 2 * 1024 * 1024
/** Cap on one unpacked file, so a crafted zip can't fill the memory. */
const MAX_ENTRY_BYTES = 5 * 1024 * 1024

type SheetCourse = Pick<Course, 'code' | 'title' | 'units' | 'grade'>

/** A course row and whatever the file says about when it was taken. */
export interface SheetRow extends SheetCourse {
  ay: number | null
  /** Year of study, for files that say "2nd year" or list semesters without a calendar year. */
  level: number | null
  term: Term | null
}

export interface GradeSheet {
  course: string
  school: string
  scholarship: string
  /** From a UP student number, if the file has one. */
  studentYear: number | null
  rows: SheetRow[]
  /** Grade cells that hold something other than a UP grade; their rows are left blank. */
  unread: number
}

export interface SheetPlan {
  program: Program | null
  batch: number
  /** The file gave no academic year, so `batch` is a best guess. */
  batchAssumed: boolean
  terms: { ay: number; term: Term; courses: SheetCourse[] }[]
  /** Courses whose units are neither in the file nor in a study plan. */
  noUnits: number
  /** Courses whose semester had to be assumed. */
  unplaced: number
}

const NOT_A_SHEET = 'BELaude couldn’t find any courses in this file. Check that it shows your subjects and grades.'

// ---------- zip ----------

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.length
    if (size > MAX_ENTRY_BYTES) throw new Error('This file is too large to read.')
    text += decoder.decode(value, { stream: true })
  }
}

/** The files in the zip whose names pass `wanted`, as text. */
async function unzip(buffer: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  // The end record is the last thing in the file, before an optional comment of up to 64 KB
  let end = bytes.length - 22
  while (end >= 0 && end > bytes.length - 65_558 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new Error(NOT_A_SHEET)

  const files = new Map<string, string>()
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  for (let i = 0; i < count; i++) {
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength))
    const local = view.getUint32(at + 42, true)
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
    if (!wanted(name)) continue
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = bytes.slice(start, start + size)
    if (method === 8) files.set(name, await inflate(data))
    else if (method === 0 && size <= MAX_ENTRY_BYTES) files.set(name, new TextDecoder().decode(data))
    else throw new Error(NOT_A_SHEET)
  }
  return files
}

// ---------- worksheet XML ----------

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const unescapeXml = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, e: string) => {
    if (e[0] !== '#') return ENTITIES[e] ?? whole
    const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })

/** All the text runs inside a piece of XML. */
const textOf = (xml: string) => [...xml.matchAll(/<t\b[^>]*?(?<!\/)>([\s\S]*?)<\/t>/g)].map((m) => unescapeXml(m[1])).join('')

export type Rows = Map<number, Map<number, string>>

/** Filled cells as rows[row][column], column 0 being A. */
function cellsOf(sheet: string, shared: string[]): Rows {
  const rows: Rows = new Map()
  for (const [, attrs, body = ''] of sheet.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = attrs.match(/\br="([A-Z]+)(\d+)"/)
    if (!ref) continue
    const type = attrs.match(/\bt="(\w+)"/)?.[1]
    const raw = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1]
    const value = type === 'inlineStr' ? textOf(body) : raw === undefined ? '' : type === 's' ? (shared[Number(raw)] ?? '') : unescapeXml(raw)
    if (!value.trim()) continue
    const column = [...ref[1]].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1
    const row = Number(ref[2])
    if (!rows.has(row)) rows.set(row, new Map())
    rows.get(row)!.set(column, value.trim())
  }
  return rows
}

// ---------- what the app already knows ----------

const upc = () => campuses.find((c) => c.campusId === 'upc')?.programs ?? []

const codeKey = (code: string) => code.toUpperCase().replace(/[^A-Z0-9.]/g, '')
const titleKey = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** "BACHELOR OF SCIENCE IN COMPUTER SCIENCE" and "BS Computer Science" both become "bs computer science". */
const courseKey = (name: string) =>
  name
    .toLowerCase()
    .replace('bachelor of science', 'bs')
    .replace('bachelor of arts', 'ba')
    .replace('bachelor of fine arts', 'bfa')
    .replace('associate in arts', 'aa')
    .replace('bachelor of', 'b')
    .replace(/\b(in|of|minor)\b/g, ' ')
    .replace(/[^a-z]+/g, ' ')
    .trim()

const programNamed = (name: string) => (name ? upc().find((p) => courseKey(p.name) === courseKey(name)) : undefined)

interface Known {
  code: string
  title: string
  units: number
}

/** Study plan courses by code and by title. `first` wins where plans disagree. */
function catalogue(first?: Program | null): Map<string, Known> {
  const known = new Map<string, Known>()
  for (const program of first ? [first, ...upc()] : upc()) {
    for (const c of program.semesters.flatMap((s) => s.courses ?? [])) {
      const entry = { code: c.code, title: c.title ?? '', units: c.units }
      for (const key of [codeKey(c.code), titleKey(c.title ?? '')]) if (key && !known.has(key)) known.set(key, entry)
    }
  }
  return known
}

// ---------- reading cells ----------

const GRADE_WORDS: Record<string, string> = { INCOMPLETE: 'INC', DROP: 'DRP', DROPPED: 'DRP', DRPD: 'DRP', PASSED: 'P', FAILED: 'F' }

/** '2.0' to '2.00'; '' when empty; null when it isn't a UP grade. */
function readGrade(raw: string): string | null {
  if (!raw) return ''
  const n = Number(raw)
  if (Number.isFinite(n)) {
    const fixed = n.toFixed(2)
    return NUMERIC_GRADES.includes(fixed) && Math.abs(n - Number(fixed)) < 1e-9 ? fixed : null
  }
  const word = raw.toUpperCase().replace(/[.*\s]+$/, '')
  const upper = GRADE_WORDS[word] ?? word
  return ALL_GRADES.includes(upper) ? upper : null
}

const asUnits = (raw: string) => (Number(raw) > 0 && Number(raw) <= 12 ? String(Number(raw)) : '')

/** "CMSC 11: Intro", "Math 53 Elementary Analysis", "BA 99.1", "CMSC 190-2". */
const CODE = /^((?:[A-Za-z][A-Za-z&.]*\s+){0,2}[A-Za-z&]+\.?\s*\d{1,3}(?:\.\d+)?[A-Za-z]?(?:-\d+)?)(?![\w.])\s*(?:[:–—-]\s*)?([\s\S]*)$/
export const NOT_A_CODE = /^(semester|sem|year|term|ay|batch|page|total|average|gwa|grade|room|section|number|no|summer|midyear|units?)\b/i
const NOT_A_COURSE = /\b(average|total|gwa|gpa)\b|^(prepared|noted|remarks)\b|:$/i

const codeIn = (text: string) => (NOT_A_CODE.test(text) ? null : CODE.exec(text))

function yearIn(text: string): number | null {
  const range = text.match(/\b((?:19|20)\d{2})\s*[-–—/]\s*(?:20|19)?(\d{2})\b/)
  if (range && Number(range[2]) === (Number(range[1]) + 1) % 100) return Number(range[1])
  const labelled = text.match(/(?:\bA\.?Y\.?|\bS\.?Y\.?|academic year|school year)\s*:?\s*((?:19|20)\d{2})\b/i)
  return labelled ? Number(labelled[1]) : null
}

function termIn(text: string): Term | null {
  if (/\b(1st|first)[\s-]*(sem(ester)?|term)\b|\bsem(ester)?\s*(1|I)\b/i.test(text)) return 1
  if (/\b(2nd|second)[\s-]*(sem(ester)?|term)\b|\bsem(ester)?\s*(2|II)\b/i.test(text)) return 2
  return /\b(mid-?year|summer)\b/i.test(text) ? 3 : null
}

const ORDINALS = ['1st', 'first', '2nd', 'second', '3rd', 'third', '4th', 'fourth', '5th', 'fifth']

function levelIn(text: string): number | null {
  const word = text.match(/\b(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth)[\s-]+year\b/i)?.[1]
  if (word) return Math.floor(ORDINALS.indexOf(word.toLowerCase()) / 2) + 1
  const n = text.match(/\byear\s*([1-5])\b/i)?.[1]
  return n ? Number(n) : null
}

// ---------- finding the columns ----------

type Role = 'code' | 'title' | 'units' | 'grade' | 'ay' | 'sem'

const HEADERS: [Role, RegExp][] = [
  ['code', /^((course|subject|class)\s*(code|no\.?|number)|code|subjects?|courses?)$/i],
  ['title', /^((course|subject|descriptive)\s*)?(title|description|name)$/i],
  ['units', /^(no\.? of )?(credit )?(units?|credits?)( earned)?$/i],
  ['grade', /^(final )?(grades?|rating)$/i],
  ['ay', /^(a\.?y\.?|academic year|school year)$/i],
  ['sem', /^(sem(ester)?|term)$/i],
]

/** One list of courses across the page: its columns, and where it begins and ends. */
type Block = { start: number; end: number } & Partial<Record<Role, number>> & { subject: number }

/** The blocks a header row describes, or null if the row isn't one. */
function headerBlocks(row: [number, string][]): Block[] | null {
  const roles = row.flatMap(([column, v]) => {
    const role = HEADERS.find(([, pattern]) => pattern.test(v))?.[0]
    return role ? [{ column, role }] : []
  })
  if (!roles.some((r) => r.role === 'grade' || r.role === 'units')) return null
  const of = (role: Role) => roles.filter((r) => r.role === role).map((r) => r.column)
  const subjects = of('code').length ? of('code') : of('title')
  if (!subjects.length) return null
  return subjects.map((subject, i) => {
    const start = i ? subject : 0
    const end = subjects[i + 1] ?? Infinity
    const block: Block = { start, end, subject }
    for (const role of ['title', 'units', 'grade', 'ay', 'sem'] as const) {
      const before = role === 'ay' || role === 'sem'
      block[role] = of(role).find((c) => c !== subject && c < end && c >= (before ? start : subject))
    }
    return block
  })
}

/** For rows with no headers: subject columns hold course codes, and the numbers beside them say the rest. */
function guessBlocks(rows: Rows, known: Map<string, Known>): Block[] {
  const columns = new Set<number>()
  for (const cells of rows.values()) for (const [column, v] of cells) if (codeIn(v)) columns.add(column)
  // A title such as "Calculus 2" next to its code is not a second list
  const subjects = [...columns].sort((a, b) => a - b).filter((c) => !columns.has(c - 1))

  return subjects.map((subject, i) => {
    const end = subjects[i + 1] ?? Infinity
    const stats = new Map<number, { column: number; grades: number; surelyGrade: number; asPlanned: number; text: number }>()
    let knownRows = 0
    for (const cells of rows.values()) {
      const match = codeIn(cells.get(subject) ?? '')
      if (!match) continue
      const planned = known.get(codeKey(match[1]))
      if (planned) knownRows++
      for (const [column, v] of cells) {
        if (column <= subject || column >= end || column > subject + 6) continue
        const s = stats.get(column) ?? { column, grades: 0, surelyGrade: 0, asPlanned: 0, text: 0 }
        stats.set(column, s)
        const grade = readGrade(v)
        if (grade) s.grades++
        // 1.25 or INC can only be a grade; 3 could be units
        if (grade && !Number.isInteger(Number(v))) s.surelyGrade++
        if (planned && Number(v) === planned.units) s.asPlanned++
        if (!grade && !asUnits(v)) s.text++
      }
    }
    const all = [...stats.values()]
    const numeric = all.filter((s) => s.text === 0).sort((a, b) => a.column - b.column)
    const title = all.find((s) => s.text > 0)?.column
    let units: number | undefined
    let grade: number | undefined
    if (numeric.length === 1) {
      const [only] = numeric
      if (!only.surelyGrade && knownRows > 0 && only.asPlanned === knownRows) units = only.column
      else grade = only.column
    } else if (numeric.length > 1) {
      // Units usually come first; the study plan and the decimals overrule that
      const unitsColumn = [...numeric].sort((a, b) => a.surelyGrade - b.surelyGrade || b.asPlanned - a.asPlanned || a.column - b.column)[0]
      units = unitsColumn.column
      grade = numeric.filter((s) => s !== unitsColumn).sort((a, b) => b.surelyGrade - a.surelyGrade || b.grades - a.grades)[0].column
    }
    return { start: i ? subject : 0, end, subject, title, units, grade }
  })
}

// ---------- one tab ----------

/** The course in this block of the row: null if there is none, 'excluded' for PE and NSTP. */
function courseIn(cells: Map<number, string>, block: Block, known: Map<string, Known>) {
  const cell = (column?: number) => (column === undefined ? '' : (cells.get(column) ?? ''))
  const text = cell(block.subject)
  if (!text || NOT_A_COURSE.test(text)) return null
  const match = codeIn(text)
  const head = text.split(':')[0]
  if (excludedByCode(head) || (match && excludedByCode(match[1]))) return 'excluded' as const
  const title = cell(block.title) || match?.[2] || ''
  const plan = (match && known.get(codeKey(match[1]))) || known.get(titleKey(match ? title : text))
  const units = asUnits(cell(block.units)) || (plan ? String(plan.units) : '')
  const raw = cell(block.grade)
  const grade = readGrade(raw)
  if (!plan && !units && !grade && !(match && raw)) return null
  return {
    code: (match?.[1] ?? plan?.code ?? text).trim().slice(0, 40),
    title: (match ? title || plan?.title || '' : plan ? text : '').trim(),
    units,
    grade: grade ?? '',
    unread: grade === null,
  }
}

/** Reads one tab top to bottom, carrying the year and semester headings down to the rows under them. */
function readTab(rows: Rows, name: string, known: Map<string, Known>): { rows: SheetRow[]; unread: number } {
  const found: SheetRow[] = []
  let unread = 0
  let ay = yearIn(name)
  let level = levelIn(name)
  let headings: { column: number; term: Term }[] = termIn(name) ? [{ column: 0, term: termIn(name)! }] : []
  let blocks = guessBlocks(rows, known)

  for (const [, cells] of [...rows].sort(([a], [b]) => a - b)) {
    const row = [...cells].sort(([a], [b]) => a - b)
    const header = headerBlocks(row)
    if (header) {
      blocks = header
      continue
    }

    let isCourseRow = false
    for (const block of blocks) {
      const course = courseIn(cells, block, known)
      if (!course) continue
      isCourseRow = true
      if (course === 'excluded') continue
      const { unread: bad, ...rest } = course
      if (bad) unread++
      const inBlock = headings.find((h) => h.column >= block.start - 1 && h.column < block.end - 1)
      const yearCell = block.ay === undefined ? '' : (cells.get(block.ay) ?? '')
      const semCell = block.sem === undefined ? '' : (cells.get(block.sem) ?? '')
      found.push({
        ...rest,
        ay: yearIn(yearCell) ?? (/^(19|20)\d{2}$/.test(yearCell) ? Number(yearCell) : ay),
        level,
        term: termIn(semCell) ?? (/^[123]$/.test(semCell) ? (Number(semCell) as Term) : (inBlock ?? (headings.length === 1 ? headings[0] : undefined))?.term ?? null),
      })
    }
    if (isCourseRow) continue

    const terms: { column: number; term: Term }[] = []
    for (const [column, v] of row) {
      if (v.length > 60) continue
      const year = yearIn(v)
      if (year !== null) {
        if (year !== ay) headings = []
        ay = year
      }
      level = levelIn(v) ?? level
      const term = termIn(v)
      if (term) terms.push({ column, term })
    }
    if (terms.length) {
      // With no calendar years, "1st sem" coming round again means the next year of study
      if (ay === null && headings.length && Math.min(...terms.map((t) => t.term)) <= Math.max(...headings.map((t) => t.term))) level = (level ?? 1) + 1
      headings = terms
    }
  }
  return { rows: found, unread }
}

/** Course, school and scholarship, from labels ("COURSE : …") or from cells that name one outright. */
function readNames(tabs: Rows[]) {
  const text = tabs.flatMap((rows) => [...rows.values()].map((cells) => [...cells].sort(([a], [b]) => a - b).map(([, v]) => v)))
  const labelled = (label: RegExp) => {
    for (const row of text) {
      for (const [i, v] of row.entries()) {
        const match = v.match(label)
        const value = match && (match[match.length - 1].trim() || row[i + 1])
        if (value) return value
      }
    }
    return ''
  }
  const any = text.flat()
  const studentYear = any.map((v) => v.match(/\b(20\d{2})-\d{5}\b/)?.[1]).find(Boolean)
  return {
    course: labelled(/^(degree program|degree|course|program)\s*:(.*)$/i) || (any.find((v) => programNamed(v)) ?? ''),
    school:
      labelled(/^(school|university|campus)\s*:(.*)$/i) ||
      (any.find((v) => isCebu(v)) ?? any.find((v) => /university of|\bU\.?P\.? (diliman|los|manila|visayas|mindanao|baguio)/i.test(v)) ?? ''),
    scholarship: labelled(/^scholarship( program)?\s*:(.*)$/i),
    studentYear: studentYear ? Number(studentYear) : null,
  }
}

const isCebu = (school: string) => /(university of the philippines|\bU\.?P\.?)\W*cebu/i.test(school)

/** Tab names by worksheet file, since a tab may be named after its semester. */
function tabNames(files: Map<string, string>): Map<string, string> {
  const targets = new Map(
    [...(files.get('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\b[^>]*>/g)].map(([tag]) => [
      tag.match(/\bId="([^"]+)"/)?.[1],
      tag.match(/\bTarget="(?:\/?xl\/)?([^"]+)"/)?.[1],
    ]),
  )
  return new Map(
    [...(files.get('xl/workbook.xml') ?? '').matchAll(/<sheet\b[^>]*>/g)].map(([tag]) => [
      `xl/${targets.get(tag.match(/\br:id="([^"]+)"/)?.[1])}`,
      unescapeXml(tag.match(/\bname="([^"]*)"/)?.[1] ?? ''),
    ]),
  )
}

export async function readGradeSheet(buffer: ArrayBuffer): Promise<GradeSheet> {
  if (buffer.byteLength > MAX_SHEET_BYTES) throw new Error('This file is too large to be a grade sheet (max 2 MB).')
  const files = await unzip(buffer, (name) => /^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(name))
  const shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')))
  const names = tabNames(files)
  const tabs = [...files]
    .filter(([file]) => file.startsWith('xl/worksheets/'))
    .map(([file, xml]) => ({ name: names.get(file) ?? '', cells: cellsOf(xml, shared) }))
  return sheetFromTabs(tabs)
}

/** Merges the tabs of a workbook, or the screenshots picked together, into one sheet. */
export function sheetFromTabs(tabs: { name: string; cells: Rows }[]): GradeSheet {
  const labels = readNames(tabs.map((t) => t.cells))
  const known = catalogue(programNamed(labels.course))
  const sheet: GradeSheet = { ...labels, rows: [], unread: 0 }
  const seen = new Set<string>()
  const key = (r: SheetRow) => `${r.ay}|${r.level}|${r.term}|${codeKey(r.code)}`
  for (const tab of tabs) {
    const { rows, unread } = readTab(tab.cells, tab.name, known)
    // A summary tab repeats rows; the same course twice within one tab is the student's own
    sheet.rows.push(...rows.filter((r) => !seen.has(key(r))))
    rows.forEach((r) => seen.add(key(r)))
    sheet.unread += unread
  }
  const dated = new Set(sheet.rows.filter((r) => r.ay !== null || r.term !== null).map((r) => codeKey(r.code)))
  sheet.rows = sheet.rows.filter((r) => r.ay !== null || r.term !== null || !dated.has(codeKey(r.code)))
  if (!sheet.rows.length) throw new Error(NOT_A_SHEET)
  return sheet
}

// ---------- into the calculator ----------

const unnamed = (sheet: GradeSheet) => !sheet.course && !sheet.school

/** The plan with the most of these courses, if one clearly has more than the rest. */
function programTaking(rows: SheetRow[]): Program | null {
  const codes = new Set(rows.map((r) => codeKey(r.code)))
  const ranked = upc()
    .map((program) => ({ program, hits: program.semesters.flatMap((s) => s.courses ?? []).filter((c) => codes.has(codeKey(c.code))).length }))
    .sort((a, b) => b.hits - a.hits)
  return ranked[0] && ranked[0].hits >= 3 && ranked[0].hits > (ranked[1]?.hits ?? 0) ? ranked[0].program : null
}

/** The study plan the sheet names or its courses point to; a choice already made is kept for a sheet that names none. */
function programFor(sheet: GradeSheet, state: AppState): Program | null {
  if (unnamed(sheet)) return state.campusId === OTHER_CAMPUS ? null : (activeProgram(state) ?? programTaking(sheet.rows))
  if (sheet.school && !isCebu(sheet.school)) return null
  return programNamed(sheet.course) ?? programTaking(sheet.rows)
}

/** Where the study plan puts a course: year of study and term. */
function planSlot(program: Program | null, code: string): { level: number; term: Term } | null {
  const sem = program?.semesters.find((s) => s.courses?.some((c) => codeKey(c.code) === codeKey(code)))
  const level = parseInt(sem?.label ?? '', 10)
  return sem && level ? { level, term: sem.kind === 'midyear' ? 3 : /2nd sem/i.test(sem.label) ? 2 : 1 } : null
}

/** Works out the program, the batch and which semester each course belongs to. */
export function planGradeSheet(state: AppState, sheet: GradeSheet, now = new Date()): SheetPlan {
  const program = programFor(sheet, state)
  const rows = sheet.rows.map((r) => ({ ...r, slot: planSlot(program, r.code) }))
  const years = rows.flatMap((r) => (r.ay === null ? [] : [r.ay]))
  // JLSS awards start in third year, so the sheet's first year is not the year the scholar entered
  let batch = years.length ? Math.min(...years) - (/JLSS|JUNIOR LEVEL/i.test(sheet.scholarship) ? 2 : 0) : Number(state.batchYear) || sheet.studentYear || 0
  const batchAssumed = !years.length && !sheet.studentYear
  if (!batch) {
    // Assume the last graded semester is about the most recent one to finish
    const last = Math.max(11, ...rows.filter((r) => r.grade).map((r) => (r.level ?? r.slot?.level ?? 1) * 10 + (r.term ?? r.slot?.term ?? 1)))
    const current = currentTerm(now)
    const finished = current.term === 1 ? { ay: current.ay - 1, term: 2 } : { ay: current.ay, term: current.term - 1 }
    batch = finished.ay - (Math.floor(last / 10) - 1) - (last % 10 > finished.term ? 1 : 0)
  }

  const terms = new Map<number, SheetPlan['terms'][number]>()
  let unplaced = 0
  for (const { ay, level, term, slot, code, title, units, grade } of rows) {
    const year = ay ?? batch + (level ?? slot?.level ?? 1) - 1
    const fromPlan = slot && (ay === null || batch + slot.level - 1 === ay) ? slot.term : null
    let at = { ay: year, term: term ?? fromPlan ?? (1 as Term) }
    if (term === null && fromPlan === null) unplaced++
    // A long undated list spills into the following semesters rather than losing courses
    while ((terms.get(termKey(at.ay, at.term))?.courses.length ?? 0) >= MAX_COURSES_PER_SEMESTER) {
      at = at.term === 1 ? { ay: at.ay, term: 2 } : { ay: at.ay + 1, term: 1 }
    }
    const key = termKey(at.ay, at.term)
    if (!terms.has(key)) terms.set(key, { ...at, courses: [] })
    terms.get(key)!.courses.push({ code, title, units, grade })
  }

  return {
    program,
    batch,
    batchAssumed: batchAssumed && !Number(state.batchYear),
    terms: [...terms.values()].sort((a, b) => termKey(a.ay, a.term) - termKey(b.ay, b.term)),
    noUnits: rows.filter((r) => !r.units).length,
    unplaced,
  }
}

/**
 * Replaces the semester list with the sheet's. With a matching study plan the result opens on the
 * grades step; without one, on the program step so the student can pick or type theirs.
 */
export function applyGradeSheet(state: AppState, sheet: GradeSheet, now = new Date()): AppState {
  const { program, batch, terms } = planGradeSheet(state, sheet, now)
  const base: AppState = {
    ...state,
    step: program ? 2 : 0,
    campusId: program ? 'upc' : unnamed(sheet) ? state.campusId : !sheet.school || isCebu(sheet.school) ? 'upc' : OTHER_CAMPUS,
    programId: program?.id ?? '',
    batchYear: String(batch),
    semesters: [],
    removed: null,
    graduated: null,
    officialGwa: '',
    focusTier: '',
  }

  const planned = program ? buildSemesters(base, now) : []
  const byTerm = new Map<number, Semester>(planned.map((s) => [termKey(s.ay, s.term), s]))
  const graded = terms.filter((t) => t.courses.some((c) => c.grade))
  const lastGraded = Math.max(0, ...graded.map((t) => termKey(t.ay, t.term)))
  // Nothing in the sheet after the last graded term: not done yet, even if the calendar says it ended
  for (const [key, s] of byTerm) if (key > lastGraded) byTerm.set(key, { ...s, status: 'upcoming' })

  for (const t of terms) {
    const key = termKey(t.ay, t.term)
    const semester = byTerm.get(key) ?? blankSemester(t.ay, t.term, now, { extra: true, yearLabel: yearLabelFor(t.ay, t.term, batch) })
    byTerm.set(key, {
      ...semester,
      status: t.courses.some((c) => c.grade) ? 'done' : 'upcoming',
      mode: 'courses',
      courses: t.courses.map((c) => ({ ...c, id: newId('c'), expectedGrade: '' })),
      // Unset, not false: these are the student's own rows, so no "from your study plan" note, and a rebuild keeps them
      coursesAuto: undefined,
      plannedUnits: String(t.courses.reduce((sum, c) => sum + Number(c.units), 0)),
      plannedAuto: false,
    })
  }

  // The same checks a backup goes through, so what is saved can always be loaded again
  return safeParseImport(JSON.stringify({ ...base, semesters: sortSemesters([...byTerm.values()]) }))
}
