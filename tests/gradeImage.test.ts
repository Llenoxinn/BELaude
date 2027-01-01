import { describe, expect, it } from 'vitest'
import { tableFromLines, type Word } from '@/lib/gradeImage'
import { planGradeSheet, sheetFromTabs } from '@/lib/gradeSheet'
import { initialState } from '@/lib/state'

/** Words as the recogniser reports them; "@600" starts the next one at that position. */
function line(text: string): Word[] {
  let x = 0
  return text.split(' ').flatMap((t) => {
    if (t.startsWith('@')) {
      x = Number(t.slice(1))
      return []
    }
    const word = { text: t, x0: x, x1: x + t.length * 10, h: 20 }
    x = word.x1 + 8
    return [word]
  })
}

const read = (...lines: string[]) => {
  const sheet = sheetFromTabs([{ name: '', cells: tableFromLines(lines.map(line)) }])
  const plan = planGradeSheet(initialState, sheet, new Date('2027-01-01T00:00:00'))
  return plan.terms.map((t) => [t.ay, t.term, t.courses.map((c) => `${c.code} ${c.units} ${c.grade}`)])
}

describe('grades read from a screenshot', () => {
  it('reads side-by-side semesters under one year heading', () => {
    expect(
      read(
        'ACADEMIC YEAR 2025 - 2026',
        'FIRST SEMESTER @600 SECOND SEMESTER',
        'SUBJECT @400 UNIT @480 GRADE @600 SUBJECT @1000 UNIT @1080 GRADE',
        'CMSC 11: Introduction to Computer Science @400 3.0 @480 2.0 @600 MATH 54: Elementary Analysis II @1000 5.0 @1080 1.25',
        'Semestral Average: @480 2.0000',
      ),
    ).toEqual([
      [2025, 1, ['CMSC 11 3 2.00']],
      [2025, 2, ['MATH 54 5 1.25']],
    ])
  })

  it('copes with a class list: leading numbers, sections, table lines and a lost decimal point', () => {
    expect(
      read(
        '1st Semester AY 2025-2026',
        'Class @300 Units @400 Grade',
        '12345 CMSC 11 WFX-1 | @300 3.0 | @400 125',
        '12346 MATH 53 THR @300 5,0 @400 1,75 @500 Passed',
        'Total @300 8.0',
      ),
    ).toEqual([[2025, 1, ['CMSC 11 3 1.25', 'MATH 53 5 1.75']]])
  })

  it('restores a decimal point dropped from the units, keeping the title', () => {
    const table = tableFromLines([line('CMSC 11: Introduction to Computing @400 30 @480 1.25')])
    expect([...table.get(1)!.values()]).toEqual(['CMSC 11: Introduction to Computing', '3.0', '1.25'])
  })

  it('takes a lone number after a code as the grade, and a number in a title as part of it', () => {
    expect(read('1st Sem 2025-2026', 'XYZ 1 Mathematics 1 @300 3.0 @400 1.5', 'XYZ 2 @400 2.25')).toEqual([[2025, 1, ['XYZ 1 3 1.50', 'XYZ 2  2.25']]])
    expect(read('1st Sem 2025-2026', 'CMSC 11 @300 2.0')).toEqual([[2025, 1, ['CMSC 11 3 2.00']]])
  })
})
