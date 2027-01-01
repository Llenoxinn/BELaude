import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { applyGradeSheet, planGradeSheet, readGradeSheet } from '@/lib/gradeSheet'
import { computeResults } from '@/lib/results'
import { initialState, refreshSemesters } from '@/lib/state'
import { gradesIssues } from '@/lib/validate'

const now = new Date('2027-01-01T00:00:00')

/** A made-up student in the sheet's layout. Never put a real one here: the repository is public. */
const ROWS: Record<string, string | number> = {
  B9: 'NAME OF SCHOLAR   :', C9: 'JUAN DELA CRUZ', J9: 'SCHOLARSHIP PROGRAM :', K9: 'MERIT',
  B10: 'COURSE     :', C10: 'BACHELOR OF SCIENCE IN COMPUTER SCIENCE',
  B11: 'SCHOOL     :', C11: 'UNIVERSITY OF THE PHILIPPINES - CEBU',
  B13: 'ACADEMIC YEAR 2025 - 2026',
  B14: 'FIRST SEMESTER', F14: 'SECOND SEMESTER', J14: 'SUMMER',
  B15: 'SUBJECT', C15: 'UNIT', D15: 'GRADE', F15: 'SUBJECT', G15: 'UNIT', H15: 'GRADE', J15: 'SUBJECT', K15: 'UNIT', L15: 'GRADE',
  B17: 'CMSC 11: Introduction to Computer Science', C17: '3.0', D17: '2.0', F17: 'MATH 54: Elementary Analysis II', G17: 5, H17: 1.25,
  B18: 'MATH 53: Elementary Analysis I', C18: '5.0', D18: '1.5', F18: 'ARTS 1: Arts & Society', G18: '3.0', H18: 'INC',
  B19: 'PE2 BAD', D19: '1.0', F19: 'NSTP CWTS II', H19: '1.5',
  B29: 'Semestral Average:', F29: 'Semestral Average:',
  B31: 'ACADEMIC YEAR 2026 - 2027',
  B32: 'FIRST SEMESTER',
  B33: 'SUBJECT', C33: 'UNIT', D33: 'GRADE',
  B35: 'CMSC 123: Data Structures', C35: '4.0',
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Strings go in the shared table and numbers stay numbers, as Excel writes them. */
function xlsx(rows: Record<string, string | number>): ArrayBuffer {
  const strings = Object.values(rows).filter((v) => typeof v === 'string')
  const cells = Object.entries(rows).map(([ref, v]) =>
    typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="s"><v>${strings.indexOf(v)}</v></c>`,
  )
  return zip({
    'xl/sharedStrings.xml': `<sst>${strings.map((s) => `<si><t>${escape(s)}</t></si>`).join('')}</sst>`,
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData><c r="A1" s="1"/>${cells.join('')}</sheetData></worksheet>`,
  })
}

/** Just enough of the zip format; the checksums are left out because the reader doesn't use them. */
function zip(files: Record<string, string>): ArrayBuffer {
  const parts: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(text)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(8, 10)
    entry.writeUInt32LE(data.length, 20)
    entry.writeUInt16LE(name.length, 28)
    entry.writeUInt32LE(offset, 42)
    directory.push(entry, Buffer.from(name))
    parts.push(local, Buffer.from(name), data)
    offset += 30 + name.length + data.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...parts, ...directory, end])).buffer
}

describe('grade sheet import', () => {
  it('reads the student’s courses by term, without PE and NSTP', async () => {
    const sheet = await readGradeSheet(xlsx(ROWS))
    const plan = planGradeSheet(initialState, sheet, now)
    expect(plan.terms.map((t) => [t.ay, t.term, t.courses.map((c) => c.code)])).toEqual([
      [2025, 1, ['CMSC 11', 'MATH 53']],
      [2025, 2, ['MATH 54', 'ARTS 1']],
      [2026, 1, ['CMSC 123']],
    ])
    expect(plan.terms[0].courses[0]).toEqual({ code: 'CMSC 11', title: 'Introduction to Computer Science', units: '3', grade: '2.00' })
    expect(plan.terms[1].courses[1]).toMatchObject({ title: 'Arts & Society', grade: 'INC' })
    expect(sheet.unread).toBe(0)
    expect(plan).toMatchObject({ batch: 2025, batchAssumed: false, noUnits: 0, unplaced: 0 })
    expect(planGradeSheet(initialState, { ...sheet, scholarship: 'JLSS' }, now).batch).toBe(2023)
  })

  it('fills the calculator, leaving terms without grades as not done', async () => {
    const state = applyGradeSheet(initialState, await readGradeSheet(xlsx(ROWS)), now)
    expect(state).toMatchObject({ step: 2, campusId: 'upc', programId: 'bs-computer-science', batchYear: '2025' })
    const done = state.semesters.filter((s) => s.status === 'done')
    expect(done.map((s) => [s.ay, s.term])).toEqual([[2025, 1], [2025, 2]])
    // 2026 1st sem has ended by the calendar, but the sheet has no grade for it
    expect(state.semesters.find((s) => s.ay === 2026 && s.term === 1)).toMatchObject({ status: 'upcoming', plannedUnits: '4' })
    expect(gradesIssues(state)).toEqual({})
    expect(done[0].coursesAuto).toBeUndefined()
    // Reloading the page must keep the imported rows
    expect(refreshSemesters(state, now).semesters.slice(0, 3)).toEqual(state.semesters.slice(0, 3))
    // (3 × 2.00 + 5 × 1.50 + 5 × 1.25) ÷ 13
    expect(computeResults(state).cumulativeGwa).toBeCloseTo(19.75 / 13, 10)
  })

  it('opens on the program step when there is no study plan for the course', async () => {
    const sheet = await readGradeSheet(xlsx({ ...ROWS, C11: 'CEBU TECHNOLOGICAL UNIVERSITY' }))
    const state = applyGradeSheet(initialState, sheet, now)
    expect(state).toMatchObject({ step: 0, campusId: 'other', programId: '' })
    expect(state.semesters).toHaveLength(3)
  })

  it('keeps the chosen program when the sheet names no course or school', async () => {
    const sheet = await readGradeSheet(xlsx({ ...ROWS, C10: '', C11: '' }))
    const picked = { ...initialState, programId: 'bs-biology' }
    expect(applyGradeSheet(picked, sheet, now)).toMatchObject({ step: 2, campusId: 'upc', programId: 'bs-biology' })
  })

  it('counts grades it cannot read and leaves them blank', async () => {
    const sheet = await readGradeSheet(xlsx({ ...ROWS, D17: '1.3' }))
    expect(sheet.unread).toBe(1)
    expect(sheet.rows[0].grade).toBe('')
  })

  it('rejects other files', async () => {
    await expect(readGradeSheet(new TextEncoder().encode('not a zip').buffer as ArrayBuffer)).rejects.toThrow(/couldn’t find any courses/)
    await expect(readGradeSheet(xlsx({ A1: 'Budget' }))).rejects.toThrow(/couldn’t find any courses/)
  })
})

describe('sheets with no fixed layout', () => {
  const read = async (rows: Record<string, string | number>) => {
    const sheet = await readGradeSheet(xlsx(rows))
    const plan = planGradeSheet(initialState, sheet, now)
    const terms = plan.terms.map((t) => [t.ay, t.term, t.courses.map((c) => `${c.code} ${c.units} ${c.grade}`)])
    return { plan, terms }
  }

  it('places a bare list by the study plan and works out program, units and batch', async () => {
    // No headers, school, course, year, semester or units
    const { plan } = await read({
      A1: 'CMSC 11', B1: 2, A2: 'MATH 53', B2: 1.5, A3: 'CMSC 56', B3: 'Inc.', A4: 'CMSC 21', B4: '1.75',
    })
    expect(plan).toMatchObject({ batch: 2025, batchAssumed: true, noUnits: 0, unplaced: 0 })
    expect(plan.program?.id).toBe('bs-computer-science')
    expect(plan.terms.flatMap((t) => t.courses.map((c) => `${c.code} ${c.units} ${c.grade}`))).toEqual(
      expect.arrayContaining(['CMSC 11 3 2.00', 'MATH 53 5 1.50', 'CMSC 56 3 INC', 'CMSC 21 3 1.75']),
    )
  })

  it('reads other column names, and years and semesters given as columns', async () => {
    const { plan, terms } = await read({
      A1: 'School Year', B1: 'Term', C1: 'Course Code', D1: 'Descriptive Title', E1: 'Final Rating', F1: 'Credits',
      A2: '2024-2025', B2: '1st', C2: 'ABC 1', D2: 'Made Up Subject 1', E2: 1.25, F2: 3,
      A3: '2024-2025', B3: '2', C3: 'ABC 2', D3: 'Another Subject', E3: 3, F3: 2,
    })
    expect(terms).toEqual([
      [2024, 1, ['ABC 1 3 1.25']],
      [2024, 2, ['ABC 2 2 3.00']],
    ])
    expect(plan).toMatchObject({ program: null, batch: 2024, batchAssumed: false })
  })

  it('counts years from semester headings that give none', async () => {
    const { terms } = await read({
      A1: '1st Sem', A2: 'XYZ 1', B2: 3, C2: 1.25,
      A3: '2nd Sem', A4: 'XYZ 2', B4: 3, C4: 1.5,
      A5: '1st Sem', A6: 'XYZ 3', B6: 3, C6: 2.25,
    })
    expect(terms).toEqual([
      [2025, 1, ['XYZ 1 3 1.25']],
      [2025, 2, ['XYZ 2 3 1.50']],
      [2026, 1, ['XYZ 3 3 2.25']],
    ])
  })

  it('says how many units and semesters it could not work out', async () => {
    const { plan } = await read({ A1: 'QQQ 7', B1: 1.25 })
    expect(plan).toMatchObject({ noUnits: 1, unplaced: 1 })
  })
})
