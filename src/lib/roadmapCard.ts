import { CARD_SIZES, CARD_STYLES, face, pen, SANS, SERIF, type CardOptions } from './card'
import { fmt } from './copy'
import { meetsCutoff } from './gwa'
import { plantImage, plantSvg, type Leaf } from './plant'
import type { Results } from './results'

export interface RoadmapRow {
  label: string
  value: string
}

export interface RoadmapData {
  tier: string
  cutoff: string
  label: string
  big: string
  orBetter: boolean
  sub: string
  /** Both in calendar order. */
  ahead: RoadmapRow[]
  past: RoadmapRow[]
}

export function canShare(res: Results): boolean {
  const need = res.focus?.plan.required ?? null
  // A what-if plan that puts the goal out of reach has no target to share.
  if (need !== null && need < 1 - 1e-9) return false
  return !!res.focus && res.R > 0 && res.upcoming.length > 0 && ['reachable', 'stretch', 'locked'].includes(res.focus.status)
}

/** What the card says. Null when there is no goal within reach to show. */
export function roadmapData(res: Results): RoadmapData | null {
  const focus = res.focus
  if (!focus || !canShare(res)) return null
  // Null until every semester ahead has a what-if GWA: the card then shows where that plan ends.
  const planFinal = focus.plan.finalIfPlanned
  const required = focus.plan.required ?? focus.required
  const locked = planFinal === null && (focus.status === 'locked' || required > 5)
  const n = res.upcoming.filter((u) => u.planned === null).length
  const cutoff = focus.tier.maxGwa.toFixed(2)
  const base = {
    tier: focus.tier.name,
    cutoff,
    orBetter: planFinal === null && !locked,
    ahead: res.upcoming.map((u, i) => {
      const t = focus.plan.semesters[i]?.target
      return { label: u.label, value: t === undefined || !Number.isFinite(t) ? '' : t > 5 ? 'Any' : fmt.target(t) }
    }),
    past: res.done.flatMap((d) => (d.totals.gwa === null ? [] : [{ label: d.label, value: fmt.gwa(d.totals.gwa) }])),
  }
  if (planFinal !== null) {
    const inside = meetsCutoff(planFinal, focus.tier.maxGwa)
    return { ...base, label: 'Final GWA with my what-if plan', big: fmt.gwa(planFinal), sub: `${inside ? 'Inside' : 'Outside'} the ${focus.tier.short} cutoff of ${cutoff}` }
  }
  if (locked) return { ...base, label: 'Secured by the numbers', big: 'Secured', sub: `My final GWA stays ${cutoff} or better` }
  return {
    ...base,
    label: focus.status === 'stretch' ? 'Semester GWA to aim for, a stretch' : 'Semester GWA to aim for',
    big: fmt.target(required),
    sub:
      n < res.upcoming.length
        ? `in ${n === 1 ? 'the one semester' : `each of the ${n} semesters`} I haven’t planned`
        : n === 1
          ? 'in my last semester'
          : `in each of my next ${n} semesters`,
  }
}

export interface StemRow extends RoadmapRow {
  kind: 'ahead' | 'past' | 'more'
}

/** Rows from the bloom down: the last semester first, the oldest at the root. The soonest semesters are kept when they don't all fit. */
export function stemRows(ahead: RoadmapRow[], past: RoadmapRow[], room: number): StemRow[] {
  const up: StemRow[] = ahead.map((r) => ({ ...r, kind: 'ahead' }))
  const down: StemRow[] = past.map((r) => ({ ...r, kind: 'past' }))
  const all = [...up.reverse(), ...down.reverse()]
  if (all.length <= room) return all
  const more = (n: number, word: string): StemRow => ({ kind: 'more', label: `and ${n} ${word}`, value: '' })
  if (up.length < room) {
    const kept = room - up.length - 1
    return [...up, ...down.slice(0, kept), more(down.length - kept, 'earlier')]
  }
  // `up` is already reversed, so its end is the next semester
  const kept = Math.max(1, room - 1)
  if (up.length <= kept) return up
  return [more(up.length - kept, 'later'), ...up.slice(-kept)]
}

/**
 * The roadmap as a sunflower: the bloom is the honor, and every semester is a leaf on the stem, coloured
 * in once it is finished. It reads upward, from the first semester to graduation.
 */
export async function drawRoadmap(
  canvas: HTMLCanvasElement,
  data: RoadmapData,
  opt: CardOptions & { showAhead: boolean; showPast: boolean },
) {
  const { w: W, h: H } = CARD_SIZES[opt.size]
  const S = CARD_STYLES[opt.style]
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { text, clip, fit, wrap } = pen(ctx)
  const M = 88
  const side = H / W < 1.2 // text on the left and the plant on the right; taller cards stack them
  const wide = W > H
  const story = H / W > 1.5
  const colW = side ? (wide ? 760 : 400) : W - M * 2

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = S.bg
  ctx.fillRect(0, 0, W, H)

  // The goal, and whose it is
  let y = M + 36
  text('My path to', M, y, `38px ${SANS}`, S.soft)
  const titlePx = fit(data.tier, '', story ? 104 : 92, SERIF, colW, 44)
  y += Math.round(titlePx * 0.95) + 12
  text(data.tier, M, y, `${titlePx}px ${SERIF}`, S.ink)
  if (opt.name.trim()) {
    y += 62
    text(clip(opt.name.trim(), `38px ${SANS}`, colW), M, y, `38px ${SANS}`, S.soft)
  }

  // The number to aim for
  y += story ? 130 : 84
  const labelPx = side && !wide ? 30 : 36
  for (const l of wrap(data.label, `${labelPx}px ${SANS}`, colW, 2)) {
    text(l, M, y, `${labelPx}px ${SANS}`, S.soft)
    y += labelPx + 10
  }
  const numPx = fit(data.big, '600', story ? 340 : 260, SANS, data.orBetter && !side ? colW - 200 : colW, 90)
  y += Math.round(numPx * 0.72) + 4
  ctx.letterSpacing = `${-numPx * 0.04}px`
  text(data.big, M - numPx * 0.05, y, `600 ${numPx}px ${SANS}`, S.number)
  const numW = ctx.measureText(data.big).width
  ctx.letterSpacing = '0px'
  if (data.orBetter && !side) text('or better', M + numW + 12, y, `40px ${SANS}`, S.soft)
  const subPx = side && !wide ? 32 : 38
  y += 22
  for (const l of wrap(data.orBetter && side ? `or better ${data.sub}` : data.sub, `600 ${subPx}px ${SANS}`, colW)) {
    y += subPx + 12
    text(l, M, y, `600 ${subPx}px ${SANS}`, S.ink)
  }
  if (opt.message.trim()) {
    const f = face(opt.message)
    const px = side && !wide ? 36 : 44
    y += 28
    for (const l of wrap(opt.message, `${f.weight}${px}px ${f.family}`, colW, side ? 4 : 3)) {
      y += px + 14
      text(l, M, y, `${f.weight}${px}px ${f.family}`, S.ink)
    }
  }

  // The plant takes the rest: rows need their height first, and the bloom gets what is left
  const left = side ? M + colW + (wide ? 60 : 36) : M
  const top = side ? 0 : y + 24
  const bottom = side ? H - 40 : H - M - 100
  const ahead = opt.showAhead ? data.ahead : []
  const past = opt.showPast ? data.past : []
  // Targets hidden but past GWAs shown: the semesters ahead still belong between the bloom and the past ones
  const lead = !opt.showAhead && past.length ? Math.min(data.ahead.length * 46, (bottom - top) * 0.3) : 0
  const height = bottom - top - lead
  const minBloom = Math.min(260, height * 0.42)
  const rows = stemRows(ahead, past, Math.max(2, Math.floor((height - minBloom) / 46)))
  const rowH = rows.length ? Math.max(46, Math.min(84, (height - minBloom) / rows.length)) : 0
  const bloom = Math.min(height - rowH * rows.length, W * (side ? 0.42 : 0.62), 640)
  const stemX = W - Math.max(side && !wide ? 100 : 140, bloom * 0.34)
  const bloomY = top + bloom / 2
  const rowsTop = top + bloom + lead
  const unit = bloom / 64 // the plant is drawn in the logo's units
  const leaves: Leaf[] = []
  const leaf = (at: number, size: number, done: boolean) =>
    leaves.push({ at: (at - bloomY) / unit, size: size / unit, dir: leaves.length % 2 ? -1 : 1, done })

  const leafSize = side && !wide ? 56 : Math.min(80, Math.max(56, rowH))
  const right = stemX - leafSize * 1.25 - 20
  const leadLeaves = Math.min(data.ahead.length, Math.floor(lead / 34))
  for (let i = 0; i < leadLeaves; i++) leaf(top + bloom + ((i + 0.5) * lead) / leadLeaves, 60, false)

  let px = Math.round(Math.min(34, Math.max(24, rowH * 0.46)))
  // On the square card the column is narrow: smaller type beats a cut-off school year
  const widest = () => {
    ctx.font = `600 ${px}px ${SANS}`
    return Math.max(0, ...rows.map((r) => ctx.measureText(r.label).width + ctx.measureText(r.value).width + 20))
  }
  while (px > 20 && widest() > right - left) px--
  const next = rows.map((r) => r.kind).lastIndexOf('ahead')
  rows.forEach((r, i) => {
    const ry = rowsTop + i * rowH
    const mid = ry + rowH / 2
    const base = mid + px * 0.36
    ctx.fillStyle = S.line
    ctx.fillRect(left, ry, right - left, 2)
    ctx.font = `600 ${px}px ${SANS}`
    const vw = ctx.measureText(r.value).width
    const font = `${i === next ? '600 ' : ''}${px}px ${SANS}`
    text(clip(r.label, font, right - left - vw - 20), left, base, font, r.kind === 'ahead' ? S.ink : S.soft)
    text(r.value, right, base, `600 ${px}px ${SANS}`, r.kind === 'ahead' ? S.number : S.ink, 'right')
    if (r.kind !== 'more') leaf(mid + 12, leafSize, r.kind === 'past')
  })

  // A hidden group still shows as leaves without text, when the stem below the rows has room for all of them
  const bare = [...(opt.showAhead || lead ? [] : data.ahead.map(() => false)), ...(opt.showPast ? [] : data.past.map(() => true))]
  const from = rowsTop + rows.length * rowH + (rows.length ? 34 : 10)
  const gap = Math.min(64, (H - 24 - from) / Math.max(1, bare.length))
  if (gap >= 34) bare.forEach((done, i) => leaf(from + (i + 0.5) * gap, 60, done))

  const half = Math.max(33, (leafSize * 1.4) / unit)
  const plant = await plantImage(plantSvg(leaves, (H + 20 - bloomY) / unit, half, unit))
  if (plant) ctx.drawImage(plant, stemX - half * unit, top, plant.width, plant.height)
  if (!side && stemX - bloom / 2 - left > 200) {
    text('Final GWA goal', left, bloomY - 8, `32px ${SANS}`, S.soft)
    text(`${data.cutoff} or better`, left, bloomY + 38, `600 38px ${SANS}`, S.ink)
  }

  text('BELaude', M, H - M - 40, `40px ${SERIF}`, S.ink)
  const note = side && !wide ? 'Unofficial. belaude.vercel.app' : 'Unofficial. UP decides final honors.'
  text(note, M, H - M, `28px ${SANS}`, S.soft)
}
