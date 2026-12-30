import { MARK } from '@/components/logo-mark'

/** A leaf on the stem. Units are the logo's own: the bloom is 64 across and centred on 0, 0. */
export interface Leaf {
  at: number
  dir: 1 | -1
  size: number
  /** Coloured in when the semester is finished, bare line work while it is ahead. */
  done: boolean
}

const GREENS = ['#7d9638', '#6f8a33', '#8aa142']
const BARE = '#f4ecd4'
const OFF = 'translate(.5 .35)' // the colour plate, a hair off the line plate, as on the petals
const n = (v: number) => v.toFixed(2)

/** Same leaves for the same card, so the plant doesn't change while a name is typed. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const sway = (y: number) => Math.sin(y / 27) * 1.5
const thick = (y: number) => 1.25 + Math.min(0.5, y / 400) // half the stem's width

function leafArt(leaf: Leaf, rnd: () => number): string {
  const s = leaf.size
  const vary = (v: number) => (rnd() * 2 - 1) * v
  const p = (x: number, y: number) => `${n(x * s)} ${n(y * s)}`
  const up = 0.33 * (1 + vary(0.12))
  const low = 0.31 * (1 + vary(0.12))
  // Heart-shaped and pointed, like a real sunflower leaf
  const shape = `M${p(0, 0)}C${p(-0.07, -up * 0.7)} ${p(0.1, -up * 1.12)} ${p(0.32, -up)}C${p(0.58, -up * 0.9)} ${p(0.78, -0.1)} ${p(1, 0.03)}C${p(0.8, 0.13)} ${p(0.56, low * 0.95)} ${p(0.3, low)}C${p(0.08, low * 1.1)} ${p(-0.07, low * 0.65)} ${p(0, 0)}Z`
  let veins = `M${p(0, 0)}Q${p(0.5, -0.035)} ${p(0.93, 0.02)}`
  for (let i = 0; i < 5; i++) {
    const t = 0.1 + i * 0.16 + vary(0.02)
    const reach = (1 - t) * 0.92
    veins += `M${p(t, -0.01)}Q${p(t + 0.1, -up * reach * 0.6)} ${p(t + 0.2, -up * reach * 0.86)}`
    veins += `M${p(t, 0)}Q${p(t + 0.1, low * reach * 0.6)} ${p(t + 0.19, low * reach * 0.86)}`
  }
  // The underside is turned from the light, so it carries more lines
  let shade = ''
  for (let i = 0; i < 9; i++) {
    const t = 0.12 + i * 0.075 + vary(0.02)
    const reach = low * (1 - t) * 1.02
    shade += `M${p(t + 0.1, reach * (0.5 + rnd() * 0.2))}L${p(t + 0.15, reach * 0.95)}`
  }
  const stalk = 0.16 * s + thick(leaf.at)
  const place = `translate(${n(sway(leaf.at))} ${n(leaf.at)})scale(${leaf.dir} 1)rotate(${n(-24 + vary(7))})`
  const fill = leaf.done ? GREENS[Math.floor(rnd() * GREENS.length)] : BARE
  return (
    `<g transform="${place}"><path d="M0 0Q${n(stalk * 0.5)} ${n(stalk * 0.12)} ${n(stalk + 0.4)} 0" stroke-width="1.7"/><path d="M0 0Q${n(stalk * 0.5)} ${n(stalk * 0.12)} ${n(stalk + 0.4)} 0" stroke="${GREENS[1]}" stroke-width=".8"/>` +
    `<g transform="translate(${n(stalk)} 0)"><path transform="${OFF}" d="${shape}" fill="${fill}" stroke="none"/><path d="${veins}" stroke-width=".34"/><path d="${shade}" stroke-width=".28"/><path d="${shape}" stroke-width=".62"/></g></g>`
  )
}

function stemArt(length: number, rnd: () => number): string {
  const left: string[] = []
  const right: string[] = []
  for (let y = 0; y <= length; y += 3) {
    left.push(`${n(sway(y) - thick(y) + (rnd() - 0.5) * 0.14)} ${n(y)}`)
    right.unshift(`${n(sway(y) + thick(y) + (rnd() - 0.5) * 0.14)} ${n(y)}`)
  }
  const shape = `M${left.join('L')}L${right.join('L')}Z`
  let hatch = ''
  for (let y = 16; y < length; y += 0.75 + rnd() * 0.5) {
    // Across the whole stem in the bloom's shadow, then only on the dark side
    const reach = y < 33 ? 1.9 - (y - 16) * 0.05 : 0.45 + rnd() * 0.45
    const x = sway(y) + thick(y)
    hatch += `M${n(x)} ${n(y)}l${n(-reach * thick(y))} ${n(0.5 + rnd() * 0.3)}`
  }
  return `<path transform="${OFF}" d="${shape}" fill="${GREENS[1]}" stroke="none"/><path d="${hatch}" stroke-width=".3"/><path d="${shape}" stroke-width=".62"/>`
}

/**
 * The logo's sunflower with a stem and leaves, drawn inside the logo's own print filter, so one worn-ink
 * texture runs over the whole plant. `half` is the half-width and `length` the reach below the bloom's centre.
 */
export function plantSvg(leaves: Leaf[], length: number, half: number, scale: number): string {
  const rnd = random(17)
  // Leaves first: their stalks grow from behind the stem
  const art = leaves.map((l) => leafArt(l, rnd)).join('') + stemArt(length, rnd)
  const mark = MARK.replace(/<g transform="translate\(32 32\)"[^>]*>/, (g) => g + art)
  const [w, h] = [half * 2, length + 32]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * scale)}" height="${Math.round(h * scale)}" viewBox="${n(32 - half)} 0 ${n(w)} ${n(h)}">${mark}</svg>`
}

let last: { svg: string; img: Promise<HTMLImageElement | null> } | null = null

/** Keeps the latest plant: typing a message redraws the card on every key, and the print filter is slow. */
export function plantImage(svg: string): Promise<HTMLImageElement | null> {
  if (last?.svg === svg) return last.img
  const img = new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => resolve(null) // the card still reads without it
    el.src = `data:image/svg+xml,${encodeURIComponent(svg)}`
  })
  last = { svg, img }
  return img
}
