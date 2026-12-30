/** What the grade card and the roadmap card share: sizes, colors, fonts, measured text and files. */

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

export interface CardOptions {
  size: CardSize
  style: CardStyle
  name: string
  message: string
}

export const SANS = '"Geist Variable", "Helvetica Neue", sans-serif'
export const SERIF = '"Young Serif", Georgia, serif'

/** Young Serif's old-style 1 reads as an I ("Ist sem"), so text with digits is set in Geist. */
export const face = (t: string) => (/\d/.test(t) ? { weight: '600 ', family: SANS } : { weight: '', family: SERIF })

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

/** Measured text on a canvas, so long names always fit. */
export function pen(ctx: CanvasRenderingContext2D) {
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
  /** Breaks `t` into at most `limit` lines. */
  const wrap = (t: string, font: string, max: number, limit = 3) => {
    ctx.font = font
    const lines: string[] = []
    let line = ''
    for (const word of t.trim().split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > max) {
        lines.push(line)
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    lines.push(line)
    // Words past the last line go back on it, so the cut shows as an ellipsis
    if (lines.length > limit) lines.push(lines.splice(limit - 1).join(' '))
    return lines.map((l) => clip(l, font, max))
  }
  return { text, clip, fit, wrap }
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

export async function cardFile(canvas: HTMLCanvasElement, kind: 'grades' | 'roadmap', size: CardSize, format: CardFormat): Promise<File | null> {
  const type = format === 'png' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.94))
  if (!blob) return null
  const name = `belaude-${kind}-${size}.${format}`
  if (format !== 'pdf') return new File([blob], name, { type })
  const { w, h } = CARD_SIZES[size]
  const pdf = jpegToPdf(new Uint8Array(await blob.arrayBuffer()), w, h, size === 'postcard' ? 6 : 5)
  return new File([pdf], name, { type: 'application/pdf' })
}
