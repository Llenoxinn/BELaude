import { fmt } from './copy'
import { cumulative, semestralStanding, semesterTotals } from './gwa'
import { quickCourseInput, quickTermErrors, type QuickTerm } from './quickGwa'
import { isFailingGrade, rules } from './rules'
import { parseNumber } from './state'

/** Pixels. Postcard is 6 x 4 inches at 300 dpi. */
export const CARD_SIZES = {
  story: { label: 'Story', hint: '9:16', w: 1080, h: 1920 },
  post: { label: 'Post', hint: '4:5', w: 1080, h: 1350 },
  square: { label: 'Square', hint: '1:1', w: 1080, h: 1080 },
  postcard: { label: 'Postcard', hint: '6 × 4 in', w: 1800, h: 1200 },
} as const
export type CardSize = keyof typeof CARD_SIZES

export const CARD_STYLES = {
  paper: { label: 'Paper', bg: '#fcfcfa', ink: '#1f2a24', soft: '#5c625d', number: '#8b1335', line: '#cfcdc8' },
  green: { label: 'Green', bg: '#00573f', ink: '#ffffff', soft: '#d3e3dc', number: '#f5b21a', line: '#3f8170' },
  maroon: { label: 'Maroon', bg: '#8b1335', ink: '#ffffff', soft: '#f3dbe1', number: '#f5b21a', line: '#b25a73' },
  sunflower: { label: 'Sunflower', bg: '#f5b21a', ink: '#1f2a24', soft: '#3a3a20', number: '#1f2a24', line: '#b98411' },
} as const
export type CardStyle = keyof typeof CARD_STYLES

export interface CardData {
  title: string
  gwaLabel: string
  gwa: string
  units: string
  /** University or College Scholar. Never a Latin honor: a semester or a running average can't promise one. */
  standing: string | null
  /** Course grades of one semester, or the GWA of each when the card covers several. */
  rowsLabel: 'course grades' | 'semester GWAs'
  rows: { label: string; value: string }[]
}

export interface CardOptions {
  size: CardSize
  style: CardStyle
  name: string
  message: string
  showRows: boolean
}

function totalsOf(term: QuickTerm) {
  if (term.mode === 'courses') return semesterTotals({ mode: 'courses', courses: term.courses.map(quickCourseInput) })
  const errors = quickTermErrors(term)
  return semesterTotals({
    mode: 'gwa',
    gwa: errors.gwa ? null : parseNumber(term.gwa),
    units: errors.units ? null : parseNumber(term.units),
  })
}

/** Terms that have a GWA, so a card can be made for them. */
export function cardTerms(terms: QuickTerm[]): QuickTerm[] {
  return terms.filter((t) => totalsOf(t).gwa !== null)
}

/** What the card says, for one semester or (with several terms) all of them together. Null without a GWA. */
export function cardData(terms: QuickTerm[]): CardData | null {
  const totals = terms.map(totalsOf)
  const all = cumulative(totals)
  if (all.gwa === null) return null
  // An expected INC grade is a guess, so the card says so.
  const estimate = terms.some((t) => t.mode === 'courses' && t.courses.some((c) => c.grade === 'INC' && c.expectedGrade !== ''))
  const base = { gwa: fmt.gwa(all.gwa), units: `${fmt.units(all.units)} units` }
  if (terms.length > 1) {
    return {
      ...base,
      title: 'My grades so far',
      gwaLabel: estimate ? 'Estimated GWA' : 'Cumulative GWA',
      standing: null,
      rowsLabel: 'semester GWAs',
      rows: terms.flatMap((t, i) => {
        const gwa = totals[i].gwa
        return gwa === null ? [] : [{ label: t.name.trim() || `Semester ${i + 1}`, value: fmt.gwa(gwa) }]
      }),
    }
  }
  const [term] = terms
  const failing = term.mode === 'courses' && term.courses.some((c) => isFailingGrade(c.grade, rules, c.expectedGrade))
  return {
    ...base,
    title: term.name.trim() || 'My semester',
    gwaLabel: estimate ? 'Estimated GWA' : term.kind === 'midyear' ? 'Midyear GWA' : 'Semester GWA',
    standing: estimate
      ? null
      : semestralStanding(totals[0].gwa, totals[0].units, term.kind, failing, rules, { hasPendingInc: totals[0].pendingInc > 0 }),
    rowsLabel: 'course grades',
    rows:
      term.mode === 'courses'
        ? term.courses.flatMap((c, i) =>
            c.grade === '' ? [] : [{ label: c.code.trim() || `Course ${i + 1}`, value: c.grade === '4.00' && c.expectedGrade ? c.expectedGrade : c.grade }],
          )
        : [],
  }
}

const SANS = '"Geist Variable", "Helvetica Neue", sans-serif'
const SERIF = '"Young Serif", Georgia, serif'

/** Young Serif's old-style 1 reads as an I ("Ist sem"), so text with digits is set in Geist. */
const face = (t: string) => (/\d/.test(t) ? { weight: '600 ', family: SANS } : { weight: '', family: SERIF })

let flower: Promise<HTMLImageElement | null> | null = null
function loadFlower() {
  flower ??= new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => {
      flower = null
      resolve(null) // the card still works without it
    }
    img.src = './favicon.svg'
  })
  return flower
}

/** Call before drawing: canvas text falls back to a system font when the web font is not loaded yet. */
export async function loadCardAssets(): Promise<HTMLImageElement | null> {
  const fonts = [`600 60px ${SANS}`, `32px ${SANS}`, `60px ${SERIF}`].map((f) => document.fonts.load(f))
  const [img] = await Promise.all([loadFlower(), ...fonts.map((f) => f.catch(() => undefined))])
  return img
}

/** Draws the card. Everything is measured, so long names and 40 courses still fit. */
export function drawCard(canvas: HTMLCanvasElement, data: CardData, opt: CardOptions, flowerImg: HTMLImageElement | null) {
  const { w: W, h: H } = CARD_SIZES[opt.size]
  const S = CARD_STYLES[opt.style]
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const wide = W > H
  const M = 88
  const colW = wide ? 860 : W - M * 2
  const rows = opt.showRows ? data.rows : []

  const text = (t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(t, x, y)
  }
  const clip = (t: string, font: string, max: number) => {
    ctx.font = font
    if (ctx.measureText(t).width <= max) return t
    let s = [...t]
    while (s.length > 1 && ctx.measureText(`${s.join('').trimEnd()}…`).width > max) s = s.slice(0, -1)
    return `${s.join('').trimEnd()}…`
  }
  /** Largest size up to `px` at which `t` fits in `max`. */
  const fit = (t: string, weight: string, px: number, family: string, max: number, min = 40) => {
    ctx.font = `${weight} ${px}px ${family}`
    return Math.max(min, Math.min(px, Math.floor((px * max) / ctx.measureText(t).width)))
  }

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = S.bg
  ctx.fillRect(0, 0, W, H)

  // Which semester, and whose
  let y = M + 62
  const tf = face(data.title)
  const titleFont = `${tf.weight}${fit(data.title, tf.weight, 76, tf.family, colW, 48)}px ${tf.family}`
  text(clip(data.title, titleFont, colW), M, y, titleFont, S.ink)
  if (opt.name.trim()) {
    y += 60
    text(clip(opt.name.trim(), `38px ${SANS}`, colW), M, y, `38px ${SANS}`, S.soft)
  }

  // The GWA, as wide as the card allows
  const tight = !wide && H / W < 1.3
  const story = H / W > 1.5
  const numMax = tight && (rows.length > 0 || opt.message.trim()) ? 200 : 360
  const numPx = fit(data.gwa, '600', numMax, SANS, colW * 1.08) // the digits are then tightened
  y += (story ? 170 : tight ? 84 : 120) + 10
  text(data.gwaLabel, M, y, `36px ${SANS}`, S.soft)
  y += Math.round(numPx * 0.72) + 34
  ctx.letterSpacing = `${-numPx * 0.04}px`
  text(data.gwa, M - numPx * 0.05, y, `600 ${numPx}px ${SANS}`, S.number)
  ctx.letterSpacing = '0px'
  y += 72
  text(data.standing ? `${data.standing}, ${data.units}` : data.units, M, y, `600 36px ${SANS}`, S.ink)

  if (opt.message.trim()) {
    const mf = face(opt.message)
    const font = `${mf.weight}46px ${mf.family}`
    ctx.font = font
    const lines: string[] = []
    let line = ''
    for (const word of opt.message.trim().split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > colW) {
        lines.push(line)
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    lines.push(line)
    y += 32
    for (const l of lines.slice(0, 3)) {
      y += 60
      text(clip(l, font, colW), M, y, font, S.ink)
    }
  }

  // Rows go under the number, or in their own column on the postcard
  const footTop = H - M - 74
  const RX = wide ? M + colW + 90 : M
  const RW = W - M - RX
  let bottom = wide ? M : y
  if (rows.length) {
    const top = wide ? M : y + 44
    // The postcard's column runs the full height; elsewhere rows stop above the footer.
    const room = (wide ? H - M : footTop - 30) - top
    const cols = !wide && (rows.length > 6 || rows.length * 44 > room) ? 2 : 1
    const GAP = 56
    const cw = (RW - GAP * (cols - 1)) / cols
    const need = Math.ceil(rows.length / cols)
    const rowH = Math.max(44, Math.min(72, Math.floor(room / need)))
    const fits = Math.max(1, Math.floor(room / rowH)) * cols
    const shown = rows.length > fits ? rows.slice(0, fits - 1) : rows
    const perCol = Math.ceil((rows.length > fits ? fits : shown.length) / cols)
    const px = Math.round(rowH * 0.46)
    const cell = (i: number, label: string, value: string) => {
      const x = RX + Math.floor(i / perCol) * (cw + GAP)
      const ry = top + (i % perCol) * rowH
      ctx.fillStyle = S.line
      ctx.fillRect(x, ry, cw, 2)
      const base = ry + rowH / 2 + px * 0.36
      ctx.font = `600 ${px}px ${SANS}`
      const vw = ctx.measureText(value).width
      text(clip(label, `${px}px ${SANS}`, cw - vw - 24), x, base, `${px}px ${SANS}`, S.ink)
      text(value, x + cw, base, `600 ${px}px ${SANS}`, S.ink, 'right')
    }
    shown.forEach((r, i) => cell(i, r.label, r.value))
    if (shown.length < rows.length) cell(shown.length, `and ${rows.length - shown.length} more`, '')
    bottom = top + perCol * rowH
  }

  // The sunflower fills what is left of the bottom right corner, bleeding off both edges
  const left = wide ? RX - 40 : M + 470
  const d = Math.min((W - left) / 0.74, (H - bottom - 40) / 0.74, W)
  // On a tall card with room to spare, a bigger one sits above the footer instead
  const tall = Math.min(footTop - 70 - bottom, W * 1.05)
  if (flowerImg && !wide && tall > d * 1.15) ctx.drawImage(flowerImg, W - tall * 0.74, footTop - 30 - tall, tall, tall)
  else if (flowerImg && d > 170) ctx.drawImage(flowerImg, W - d * 0.74, H - d * 0.74, d, d)

  text('BELaude', M, H - M - 40, `40px ${SERIF}`, S.ink)
  text('Unofficial. belaude.vercel.app', M, H - M, `28px ${SANS}`, S.soft)
}

/** A one-page PDF holding the JPEG. Small enough to write by hand, so no PDF library is needed. */
export function jpegToPdf(jpeg: Uint8Array, w: number, h: number, widthInches: number): Uint8Array<ArrayBuffer> {
  const pw = Math.round(widthInches * 72)
  const ph = Math.round((pw * h) / w)
  const draw = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (p: Uint8Array | string) => {
    const bytes = typeof p === 'string' ? enc.encode(p) : p
    parts.push(bytes)
    length += bytes.length
  }
  const obj = (body: string) => {
    offsets.push(length)
    push(`${offsets.length} 0 obj\n${body}`)
  }
  push('%PDF-1.4\n')
  obj('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`)
  obj(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
  push(jpeg)
  push('\nendstream\nendobj\n')
  obj(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`)
  const xref = length
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`)
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(length)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

export type CardFormat = 'png' | 'jpg' | 'pdf'

export async function cardFile(canvas: HTMLCanvasElement, size: CardSize, format: CardFormat): Promise<File | null> {
  const type = format === 'png' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.94))
  if (!blob) return null
  const name = `belaude-${size}.${format}`
  if (format !== 'pdf') return new File([blob], name, { type })
  const { w, h } = CARD_SIZES[size]
  const pdf = jpegToPdf(new Uint8Array(await blob.arrayBuffer()), w, h, size === 'postcard' ? 6 : 5)
  return new File([pdf], name, { type: 'application/pdf' })
}
