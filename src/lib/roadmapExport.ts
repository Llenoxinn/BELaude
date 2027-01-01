import { fmt, TIER_STATUS } from './copy'
import type { Results } from './results'
import { rules } from './rules'
import { localDate } from './utils'

export interface RoadmapExportStats {
  generator: 'BELaude'
  version: 1
  generatedAt: string
  unofficialNote: string
  program: string
  state: Results['state']
  totals: {
    totalUnits: number
    unitsDone: number
    unitsRemaining: number
    gradePointsUsed: number
    cumulativeGwa: number | null
    bestPossibleFinalGwa: number | null
    pendingIncCount: number
    pendingUnits: number
    unresolvedThesisUnits: number
  }
  focusTier: string | null
  tiers: Array<{
    id: string
    name: string
    maxGwa: number
    status: Results['tiers'][number]['status']
    requiredGwa: number | null
  }>
  doneSemesters: Array<{
    label: string
    yearLabel: string
    units: number
    gwa: number | null
    standing: string | null
    failing: string[]
  }>
  upcomingSemesters: Array<{
    label: string
    yearLabel: string
    units: number
    plannedGwa: number | null
    targetGwa: number | null
  }>
  scenarios: Array<{
    label: string
    assumption: string
    finalGwa: number | null
    tier: string | null
  }>
  underloadWarnings: {
    done: string[]
    upcoming: string[]
    regularLoadUnits: number
  }
}

export function exportFileStem(res: Results): string {
  return res.focus ? `belaude-roadmap-${res.focus.tier.id}` : 'belaude-roadmap'
}

export function buildRoadmapStats(res: Results, programName: string, now = new Date()): RoadmapExportStats {
  const focus = res.focus
  return {
    generator: 'BELaude',
    version: 1,
    generatedAt: now.toISOString(),
    unofficialNote: 'Unofficial projection computed locally in the browser. Final honors are determined by the University Registrar.',
    program: programName,
    state: res.state,
    totals: {
      totalUnits: res.T,
      unitsDone: res.U,
      unitsRemaining: res.R,
      gradePointsUsed: Number(res.P.toFixed(4)),
      cumulativeGwa: res.cumulativeGwa !== null ? Number(res.cumulativeGwa.toFixed(4)) : null,
      bestPossibleFinalGwa: res.bestFinal !== null ? Number(res.bestFinal.toFixed(4)) : null,
      pendingIncCount: res.pendingInc,
      pendingUnits: res.pendingUnits,
      unresolvedThesisUnits: res.unresolvedThesisUnits,
    },
    focusTier: focus ? focus.tier.name : null,
    tiers: res.tiers.map((t) => ({
      id: t.tier.id,
      name: t.tier.name,
      maxGwa: t.tier.maxGwa,
      status: t.status,
      requiredGwa: Number.isFinite(t.required) ? Number(t.required.toFixed(4)) : null,
    })),
    doneSemesters: res.done.map((d) => ({
      label: d.label,
      yearLabel: d.semester.yearLabel,
      units: d.totals.units,
      gwa: d.totals.gwa !== null ? Number(d.totals.gwa.toFixed(4)) : null,
      standing: d.standing,
      failing: d.failing,
    })),
    upcomingSemesters: res.upcoming.map((u, i) => {
      const target = focus?.plan.semesters[i]?.target
      return {
        label: u.label,
        yearLabel: u.semester.yearLabel,
        units: u.units,
        plannedGwa: u.planned,
        targetGwa: target !== undefined && Number.isFinite(target) ? Number(target.toFixed(4)) : null,
      }
    }),
    scenarios: res.scenarios.map((s) => ({
      label: s.label,
      assumption: s.assumption,
      finalGwa: s.final !== null ? Number(s.final.toFixed(4)) : null,
      tier: s.tier ? s.tier.name : null,
    })),
    underloadWarnings: {
      done: res.underload.done.map((d) => d.label),
      upcoming: res.underload.upcoming.map((u) => u.label),
      regularLoadUnits: rules.regularLoadUnits,
    },
  }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const row = (cells: string[]) =>
  `<tr>${cells.map((c, i) => `<td style="padding:6px 10px;border-bottom:1px solid #ddd;text-align:${i === 0 ? 'left' : 'right'}">${esc(c)}</td>`).join('')}</tr>`

const headRow = (cells: string[]) =>
  `<tr>${cells.map((c, i) => `<th style="padding:6px 10px;border-bottom:2px solid #111;text-align:${i === 0 ? 'left' : 'right'}">${esc(c)}</th>`).join('')}</tr>`

const formatTargetCell = (n: number | null) =>
  n === null ? '—' : n > 5 ? 'Any passing grade' : n < 1 - 1e-9 ? 'Out of reach' : `${fmt.target(n)} or better`

/** Word-compatible HTML document (.doc) that opens cleanly in Word, Google Docs, and LibreOffice. */
export function renderRoadmapDoc(res: Results, programName: string, now = new Date()): string {
  const stats = buildRoadmapStats(res, programName, now)
  const dateStr = localDate(now)
  const sections: string[] = [
    `<h1 style="margin:0 0 4px;color:#8b1335">BELaude Honors Roadmap</h1>`,
    `<p style="margin:0 0 16px;color:#555;font-size:11pt">${esc(stats.program)} &middot; Generated ${esc(dateStr)}</p>`,
    `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">`,
    headRow(['Metric', 'Value']),
    row(['Total program units', fmt.units(stats.totals.totalUnits)]),
    row(['Units completed', fmt.units(stats.totals.unitsDone)]),
    row(['Units remaining', fmt.units(stats.totals.unitsRemaining)]),
    row(['Current cumulative GWA', stats.totals.cumulativeGwa !== null ? fmt.gwa(stats.totals.cumulativeGwa) : '—']),
    row(['Best possible final GWA', stats.totals.bestPossibleFinalGwa !== null ? fmt.gwa(stats.totals.bestPossibleFinalGwa) : '—']),
    row(['Selected goal', stats.focusTier ?? '—']),
    `</table>`,
    `<h2>Latin Honors Targets</h2>`,
    `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">`,
    headRow(['Honor', 'Cutoff', 'Status', 'Semester GWA needed']),
    ...stats.tiers.map((t) => row([t.name, t.maxGwa.toFixed(4), TIER_STATUS[t.status].word, formatTargetCell(t.requiredGwa)])),
    `</table>`,
  ]

  if (stats.doneSemesters.length) {
    sections.push(
      `<h2>Completed Semesters</h2>`,
      `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">`,
      headRow(['Semester', 'Units', 'GWA', 'Standing']),
      ...stats.doneSemesters.map((d) => row([d.label, fmt.units(d.units), d.gwa !== null ? fmt.gwa(d.gwa) : 'pending', d.standing ?? '—'])),
      `</table>`,
    )
  }

  if (stats.upcomingSemesters.length) {
    sections.push(
      `<h2>Remaining Semesters Plan</h2>`,
      `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">`,
      headRow(['Semester', 'Units', 'What-if plan', 'Target needed']),
      ...stats.upcomingSemesters.map((u) =>
        row([u.label, fmt.units(u.units), u.plannedGwa !== null ? fmt.grade(u.plannedGwa) : '—', formatTargetCell(u.targetGwa)]),
      ),
      `</table>`,
    )
  }

  if (stats.scenarios.length) {
    sections.push(
      `<h2>Graduation Scenarios</h2>`,
      `<table style="width:100%;border-collapse:collapse;margin-bottom:20px">`,
      headRow(['Scenario', 'Assumption', 'Projected final GWA', 'Range']),
      ...stats.scenarios.map((s) => row([s.label, s.assumption, s.finalGwa !== null ? fmt.gwa(s.finalGwa) : '—', s.tier ?? 'No Latin honors'])),
      `</table>`,
    )
  }

  if (stats.underloadWarnings.done.length || stats.underloadWarnings.upcoming.length) {
    sections.push(
      `<h2>Eligibility Notes</h2>`,
      `<p>Semesters below ${stats.underloadWarnings.regularLoadUnits} regular units: ${esc(
        [...stats.underloadWarnings.done, ...stats.underloadWarnings.upcoming].join(', '),
      )}. An underload can affect Latin honors eligibility.</p>`,
    )
  }

  sections.push(`<p style="margin-top:24px;color:#666;font-size:9pt">${esc(stats.unofficialNote)}</p>`)

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>BELaude Honors Roadmap</title></head><body style="font-family:Segoe UI,Arial,sans-serif;font-size:10.5pt;color:#111;max-width:720px;margin:24px auto;line-height:1.4">${sections.join('\n')}</body></html>`
}
