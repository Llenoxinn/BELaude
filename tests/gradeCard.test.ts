import { describe, expect, it } from 'vitest'
import { jpegToPdf } from '@/lib/card'
import { cardData, cardTerms } from '@/lib/gradeCard'
import { blankQuickCourse, makeQuickTerm, type QuickCourse, type QuickTerm } from '@/lib/quickGwa'

const course = (code: string, grade: string, extra: Partial<QuickCourse> = {}): QuickCourse => ({ ...blankQuickCourse(), code, grade, ...extra })
const term = (n: number, courses: QuickCourse[], extra: Partial<QuickTerm> = {}): QuickTerm => ({ ...makeQuickTerm(n), courses, ...extra })
const five = (grade: string) => Array.from({ length: 5 }, (_, i) => course(`SUBJ ${i}`, grade))

describe('cardData', () => {
  it('is null without a GWA, and leaves empty semesters out of the choices', () => {
    expect(cardData([])).toBeNull()
    expect(cardData([term(1, [course('PE 1', '1.00')])])).toBeNull()
    expect(cardTerms([term(1, five('1.25')), makeQuickTerm(2)])).toHaveLength(1)
  })

  it('shows one semester with its standing and course grades', () => {
    const d = cardData([term(1, five('1.25'))])!
    expect(d).toMatchObject({ title: 'Semester 1', gwaLabel: 'Semester GWA', gwa: '1.2500', units: '15 units', standing: 'University Scholar' })
    expect(d.rows).toHaveLength(5)
  })

  it('never claims a scholar standing with a failing grade, a pending INC or an expected one', () => {
    expect(cardData([term(1, [...five('1.00'), course('X', '5.00')])])!.standing).toBeNull()
    expect(cardData([term(1, [...five('1.00'), course('X', 'INC')])])!.standing).toBeNull()
    const guess = cardData([term(1, [...five('1.00'), course('X', 'INC', { expectedGrade: '1.00' })])])!
    expect(guess).toMatchObject({ standing: null, gwaLabel: 'Estimated GWA' })
  })

  it('combines several semesters without a standing', () => {
    const d = cardData([term(1, five('1.00')), term(2, five('2.00'))])!
    expect(d).toMatchObject({ gwaLabel: 'Cumulative GWA', gwa: '1.5000', standing: null, rowsLabel: 'semester GWAs' })
    expect(d.rows.map((r) => r.value)).toEqual(['1.0000', '2.0000'])
  })

  it('shows the removal result that the GWA used for a 4.00', () => {
    expect(cardData([term(1, [course('X', '4.00', { expectedGrade: '3.00' })])])).toMatchObject({ gwa: '3.0000', rows: [{ label: 'X', value: '3.00' }] })
  })
})

describe('jpegToPdf', () => {
  it('points every cross-reference at its object and keeps the image bytes', () => {
    const pdf = jpegToPdf(new Uint8Array([0xff, 0xd8, 0x80, 0xff, 0xd9]), 1800, 1200, 6)
    const s = new TextDecoder('latin1').decode(pdf)
    expect(s).toContain('/MediaBox [0 0 432 288]')
    expect(s).toContain('\xff\xd8')
    const xref = Number(s.match(/startxref\n(\d+)/)![1])
    expect(s.slice(xref, xref + 4)).toBe('xref')
    const offsets = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(5)
    offsets.forEach((o, i) => expect(s.slice(o, o + 7)).toBe(`${i + 1} 0 obj`))
  })
})
