import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Equation, Fraction, Var } from './MathFormula'
import { fmt } from '@/lib/copy'
import { meetsCutoff } from '@/lib/gwa'
import type { Results } from '@/lib/results'
import { rules } from '@/lib/rules'
import { semesterLabel, type Semester } from '@/lib/state'

const HEIGHT = 360
// Left: the y-axis title and ticks. Right: direct labels for the cutoffs and the line's end.
const PAD = { top: 26, right: 116, bottom: 70, left: 68 }

/** Two-line column label from the study plan ("3rd year, 1st sem" becomes Y3 / S1), else from the term. */
function columnLabel(s: Semester): [string, string] {
  const m = s.yearLabel.match(/^(\d)\w* year, (1st sem|2nd sem|Midyear)/i)
  if (m) return [`Y${m[1]}`, m[2].toLowerCase() === 'midyear' ? 'Mid' : m[2].startsWith('1') ? 'S1' : 'S2']
  const yy = String((s.term === 1 ? s.ay : s.ay + 1) % 100).padStart(2, '0')
  return [s.term === 3 ? 'Mid' : s.term === 1 ? 'S1' : 'S2', `’${yy}`]
}

interface Column {
  label: [string, string]
  /** Full name for the tooltip and table, e.g. "1st sem, AY 2024–25 (2nd year, 1st sem)". */
  name: string
  kind: 'past' | 'target' | 'planned'
  /** Semester GWA: the one you got, the one you need, or the one you plan. */
  value: number | null
  /** Overall GWA after this semester: actual for semesters done, projected for the ones ahead. */
  overall: number | null
}

const fullName = (s: Semester) => (s.yearLabel ? `${semesterLabel(s)} (${s.yearLabel})` : semesterLabel(s))
const plottable = (v: number | null): v is number => v !== null && v >= 1 - 1e-9 && v <= 5

/** Moves labels down, then back up from `max`, so neighbours sit at least `gap` apart. */
function spread<L extends { y: number }>(labels: L[], gap: number, max: number): L[] {
  const out = [...labels].sort((a, b) => a.y - b.y).map((l) => ({ ...l }))
  for (let i = 1; i < out.length; i++) out[i].y = Math.max(out[i].y, out[i - 1].y + gap)
  for (let i = out.length - 1; i >= 0; i--) out[i].y = Math.min(out[i].y, i === out.length - 1 ? max : out[i + 1].y - gap)
  return out
}

/** A y-range fitted to the data (lower GWA on top), with round tick steps. */
function fitDomain(values: number[]): { lo: number; hi: number; step: number } {
  let lo = Math.max(1, Math.floor((Math.min(...values) - 0.05) * 20) / 20)
  let hi = Math.min(5, Math.ceil((Math.max(...values) + 0.05) * 20) / 20)
  if (hi - lo < 0.4) {
    const mid = (lo + hi) / 2
    lo = Math.max(1, mid - 0.2)
    hi = Math.min(5, lo + 0.4)
  }
  const step = [0.05, 0.1, 0.25, 0.5, 1].find((s) => (hi - lo) / s <= 6) ?? 1
  return { lo: Math.max(1, Math.floor(lo / step + 1e-9) * step), hi: Math.min(5, Math.ceil(hi / step - 1e-9) * step), step }
}

/**
 * Figure 1: semester GWA (points) and overall GWA (line) on one axis. Past semesters are solid;
 * the semesters ahead show the GWA you need (hollow points) and, dashed, where your overall GWA
 * goes if you get exactly that, ending on your goal's cutoff at graduation. Lower is better, so
 * 1.00 is at the top.
 */
export function SemesterChart({ res, seq }: { res: Results; seq: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const [hover, setHover] = useState<number | null>(null)
  // A finger never "leaves" the chart, so a tap anywhere else closes the tooltip.
  useEffect(() => {
    if (hover === null) return
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest('[aria-labelledby="fig1-desc"]')) setHover(null)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [hover])
  const narrow = width < 520
  const pad = narrow ? { top: 34, right: 68, bottom: 64, left: 40 } : PAD
  const focus = res.focus
  let points = 0
  let units = 0
  const past: Column[] = res.done.map((d) => {
    points += d.totals.points
    units += d.totals.units
    return { label: columnLabel(d.semester), name: fullName(d.semester), kind: 'past', value: d.totals.gwa, overall: units > 0 ? points / units : null }
  })
  // The projection starts from the record as computed (thesis S units included) and adds each semester ahead.
  let P = res.P
  let U = res.U
  let projecting = true
  const ahead: Column[] = res.upcoming.map((u, i) => {
    const t = focus?.plan.semesters[i]
    const value = t && Number.isFinite(t.target) ? t.target : null
    if (!plottable(value) || u.units <= 0) projecting = false
    let overall: number | null = null
    if (projecting && value !== null) {
      P += value * u.units
      U += u.units
      overall = P / U
    }
    return { label: columnLabel(u.semester), name: fullName(u.semester), kind: t?.planned ? 'planned' : 'target', value, overall }
  })
  const cols = [...past, ...ahead]
  const pastCount = past.length
  const values = cols.flatMap((c) => [c.value, c.overall]).filter(plottable)
  if (cols.length === 0 || values.length === 0) return null

  // Option B: projection cone (best possible all 1.00s path vs recent-pace path)
  const likelyAvg = res.scenarios.find((s) => s.id === 'likely')?.average ?? null
  const lastPast = pastCount - 1
  const fanPts: { i: number; best: number; pace: number }[] = []
  if (lastPast >= 0 && plottable(cols[lastPast].overall) && ahead.length > 0 && res.R > 0) {
    let pBest = res.P
    let pPace = res.P
    let uRun = res.U
    const paceAvg = likelyAvg !== null && plottable(likelyAvg) ? likelyAvg : null
    fanPts.push({ i: lastPast, best: cols[lastPast].overall!, pace: cols[lastPast].overall! })
    ahead.forEach((_, idx) => {
      const u = res.upcoming[idx]?.units ?? 0
      if (u <= 0) return
      pBest += 1 * u
      pPace += (paceAvg ?? 1) * u
      uRun += u
      fanPts.push({ i: pastCount + idx, best: pBest / uRun, pace: pPace / uRun })
    })
  }
  const hasFan = fanPts.length > 1 && likelyAvg !== null && plottable(likelyAvg)
  const fanLast = hasFan ? fanPts[fanPts.length - 1] : null

  // Reference lines: the honors cutoffs near the data, the goal's always included
  const goal = focus?.tier
  const cutoffs = rules.latinHonors.filter(
    (t) => t.id === goal?.id || (t.maxGwa >= Math.min(...values) - 0.15 && t.maxGwa <= Math.max(...values) + 0.15),
  )
  const domainValues = [
    ...values,
    ...cutoffs.map((t) => t.maxGwa),
    ...(fanLast ? [fanLast.best, Math.min(fanLast.pace, Math.max(...values) + 0.45)] : []),
  ]
  const { lo, hi, step } = fitDomain(domainValues)
  const innerW = width - pad.left - pad.right
  const innerH = HEIGHT - pad.top - pad.bottom
  const colW = innerW / cols.length
  const cx = (i: number) => pad.left + colW * (i + 0.5)
  const y = (v: number) => pad.top + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * innerH
  const base = pad.top + innerH
  const ticks: number[] = []
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100)

  const line = (from: number, to: number) =>
    cols
      .slice(from, to)
      .map((c, k) => (plottable(c.overall) ? `${cx(from + k)},${y(c.overall)}` : null))
      .filter(Boolean)
      .join(' ')
  const fanPolygon = hasFan
    ? [...fanPts.map((pt) => `${cx(pt.i)},${y(pt.best)}`), ...[...fanPts].reverse().map((pt) => `${cx(pt.i)},${y(pt.pace)}`)].join(' ')
    : '';
  const fanBestLine = hasFan ? fanPts.map((pt) => `${cx(pt.i)},${y(pt.best)}`).join(' ') : '';
  const fanPaceLine = hasFan ? fanPts.map((pt) => `${cx(pt.i)},${y(pt.pace)}`).join(' ') : '';
  const projected = ahead.some((c) => c.overall !== null);
  const lastIdx = cols.reduce((a, c, i) => (plottable(c.overall) ? i : a), -1)
  const endValue = lastIdx >= 0 ? cols[lastIdx].overall : null
  // The line reaches a final GWA only when nothing is left after it. Otherwise it stops at today's, or partway into a plan.
  const endName = lastIdx === cols.length - 1 && (ahead.length > 0 || res.R <= 0) ? 'Final' : lastIdx < pastCount ? 'Now' : 'Plan'
  // Right-margin labels share one column, so they are spaced apart instead of printed over each other.
  const marginLabels = spread(
    [
      ...cutoffs.map((t) => ({
        name: t.short,
        value: t.maxGwa.toFixed(2),
        y: y(t.maxGwa),
        cls: t.id === goal?.id ? 'fill-up-maroon font-semibold' : 'fill-[var(--text-muted)]',
      })),
      ...(fanLast && !narrow
        ? [
            { name: 'Best', value: fmt.gwa(fanLast.best), y: y(fanLast.best), cls: 'fill-green-ink' },
            { name: 'Pace', value: fmt.gwa(fanLast.pace), y: y(fanLast.pace), cls: 'fill-[var(--text-muted)]' },
          ]
        : []),
      ...(endValue !== null
        ? [{ name: endName, value: fmt.gwa(endValue), y: y(endValue) + 0.01, cls: 'fill-up-maroon font-semibold' }]
        : []),
    ],
    narrow ? 27 : 15,
    base - (narrow ? 12 : 0),
  )
  const paceDelta = fanLast && goal ? fanLast.pace - goal.maxGwa : null
  const small = colW < 44
  const d = { '--seq': seq } as CSSProperties
  const requiredAvg = focus?.plan.required ?? null
  const free = res.upcoming.filter((u) => u.planned === null)
  const freeUnits = free.reduce((a, u) => a + u.units, 0)
  const hasPlan = free.length < ahead.length
  const takeAway = (() => {
    if (!goal || !ahead.length || res.R <= 0) {
      return `Your cumulative GWA across ${pastCount} completed semester${pastCount === 1 ? '' : 's'} is shown as the solid maroon line.`
    }
    if (focus?.status === 'locked') {
      return `Your cumulative GWA already secures the ${goal.short} range mathematically. Completing your remaining ${fmt.units(res.R)} units with passing grades and regular load keeps you on track.`
    }
    if (requiredAvg === null) {
      const final = focus!.plan.finalIfPlanned!
      return `With your what-if plan, your final GWA would be ${fmt.gwa(final)}, ${meetsCutoff(final, goal.maxGwa) ? 'inside' : 'outside'} ${goal.short} (${goal.maxGwa.toFixed(4)}).`
    }
    if (requiredAvg > 5) return `With your what-if plan, any grades in the semesters you haven’t planned keep ${goal.short}.`
    if (requiredAvg < 1 - 1e-9) return `With your what-if plan, ${goal.short} is out of reach. Change the semesters you planned below.`
    const scope = hasPlan ? `the ${free.length === 1 ? 'semester' : `${free.length} semesters`} you haven’t planned` : `your remaining ${ahead.length === 1 ? 'semester' : `${ahead.length} semesters`}`
    return `Averaging ${fmt.target(requiredAvg)} or better across ${scope} (${fmt.units(freeUnits)} units) brings your final GWA to ${goal.maxGwa.toFixed(4)}, inside ${goal.short}. Individual semesters above the cutoff line are still fine because your overall weighted average is what counts.`
  })()

  // Subtle honor bands inside the boxed plot frame
  const plotBands = [
    { id: 'summa', from: 1, to: 1.2, fill: 'var(--zone-summa)' },
    { id: 'magna', from: 1.2, to: 1.45, fill: 'var(--zone-magna)' },
    { id: 'cum', from: 1.45, to: 1.75, fill: 'var(--zone-cum)' },
  ].filter((b) => b.to > lo && b.from < hi)

  return (
    <figure ref={box} className="relative w-full rounded-xl border border-border bg-background p-5 sm:p-6">
      <figcaption className="mb-4">
        <span className="block text-caption font-semibold text-foreground">Figure 1.</span>
        <span className="block text-body-sm italic text-foreground">
          Semester GWA and cumulative GWA trajectory{goal ? ` toward ${goal.name}` : ''}
        </span>
        <span className="mt-0.5 block text-caption text-muted-foreground tabular">
          n = {pastCount} completed, {ahead.length} remaining; T = {fmt.units(res.T)} units (lower is better)
        </span>
      </figcaption>

      {/* Legend: always present for two series, and each series is also told apart by its mark */}
      <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-2 text-caption text-muted-foreground">
        <li className="inline-flex items-center gap-2">
          <svg aria-hidden width="14" height="14"><circle cx="7" cy="7" r="4.5" fill="var(--up-black)" /></svg>
          Semester GWA
        </li>
        {ahead.some((c) => c.kind === 'target' && plottable(c.value)) && (
          <li className="inline-flex items-center gap-2">
            <svg aria-hidden width="14" height="14"><circle cx="7" cy="7" r="4" fill="var(--bg)" stroke="var(--up-black)" strokeWidth="1.75" /></svg>
            Semester GWA needed
          </li>
        )}
        <li className="inline-flex items-center gap-2">
          <svg aria-hidden width="26" height="10"><line x1="0" x2="26" y1="5" y2="5" stroke="var(--up-maroon)" strokeWidth="2" /></svg>
          Overall GWA
        </li>
        {projected && (
          <li className="inline-flex items-center gap-2">
            <svg aria-hidden width="26" height="10"><line x1="0" x2="26" y1="5" y2="5" stroke="var(--up-maroon)" strokeWidth="2" strokeDasharray="5 4" /></svg>
            Overall GWA, projected
          </li>
        )}
        {hasFan && (
          <li className="inline-flex items-center gap-2">
            <svg aria-hidden width="18" height="12"><rect x="1" y="1" width="16" height="10" rx="2" fill="var(--zone-magna)" stroke="var(--up-green)" strokeOpacity="0.45" /></svg>
            Projection envelope (all 1.00s to recent pace)
          </li>
        )}
      </ul>

      <div className="relative">
      <div className="w-full overflow-x-auto">
      <svg width={width} height={HEIGHT} role="img" aria-labelledby="fig1-desc" className="block max-w-full overflow-visible">
        <desc id="fig1-desc">
          Semester and overall GWA for each semester. Lower is better. The data is also in the table below the figure.
        </desc>

        {/* Subtle honor bands clipped inside the academic plot frame */}
        {plotBands.map((b) => {
          const yTop = y(Math.max(lo, b.from))
          const yBot = y(Math.min(hi, b.to))
          const h = yBot - yTop
          return h > 0 ? (
            <rect key={b.id} x={pad.left} y={yTop} width={innerW} height={h} fill={b.fill} opacity={0.42} />
          ) : null
        })}

        {/* Boxed plot frame */}
        <rect x={pad.left} y={pad.top} width={innerW} height={innerH} fill="none" stroke="var(--hairline-strong)" strokeWidth={1} />

        {/* Grid and y-axis major/minor ticks: recessive */}
        {ticks.map((t, idx) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--hairline)" strokeDasharray={idx === 0 || idx === ticks.length - 1 ? undefined : '2 3'} />
            <line x1={pad.left} x2={pad.left + 5} y1={y(t)} y2={y(t)} stroke="var(--hairline-strong)" />
            <line x1={pad.left - 4} x2={pad.left} y1={y(t)} y2={y(t)} stroke="var(--hairline-strong)" />
            <text x={pad.left - 10} y={y(t) + 4} textAnchor="end" className="fill-[var(--text-muted)] text-label tabular">
              {t.toFixed(2)}
            </text>
          </g>
        ))}
        {narrow ? (
          <text x={0} y={12} className="fill-[var(--text-muted)] text-label">
            GWA (1.00 is best)
          </text>
        ) : (
          <text transform={`translate(16 ${pad.top + innerH / 2}) rotate(-90)`} textAnchor="middle" className="fill-[var(--text-muted)] text-caption">
            GWA (1.00 is best)
          </text>
        )}

        {/* Honors cutoffs: reference lines, the goal's in maroon; labels are drawn below */}
        {cutoffs.map((t) => {
          const isGoal = t.id === goal?.id
          return (
            <line
              key={t.id}
              x1={pad.left}
              x2={width - pad.right}
              y1={y(t.maxGwa)}
              y2={y(t.maxGwa)}
              stroke={isGoal ? 'var(--up-maroon)' : 'var(--hairline-strong)'}
              strokeWidth={isGoal ? 1.25 : 1}
              strokeDasharray={isGoal ? undefined : '3 3'}
            />
          )
        })}

        {/* Now: where the record ends and the plan begins */}
        {pastCount > 0 && pastCount < cols.length && (
          <g>
            <line x1={pad.left + colW * pastCount} x2={pad.left + colW * pastCount} y1={pad.top} y2={base} stroke="var(--text-faint)" strokeDasharray="2 3" />
            {/* Left of the line when there is no room for it on the right */}
            <text
              x={pad.left + colW * pastCount + (colW * ahead.length < 36 ? -6 : 6)}
              y={pad.top + 12}
              textAnchor={colW * ahead.length < 36 ? 'end' : 'start'}
              className="fill-[var(--text-muted)] text-label"
            >
              Now
            </text>
          </g>
        )}

        {/* Option B: shaded projection cone (best all-1.00s path to recent pace) */}
        {hasFan && (
          <g className="seq-fade" style={d} aria-hidden>
            <polygon points={fanPolygon} fill="var(--up-green)" opacity={0.09} />
            <polyline points={fanBestLine} fill="none" stroke="var(--up-green)" strokeWidth={1.25} strokeOpacity={0.75} />
            <polyline points={fanPaceLine} fill="none" stroke="var(--text-muted)" strokeWidth={1.1} strokeDasharray="3 3" strokeOpacity={0.85} />
          </g>
        )}

        {/* Overall GWA: solid for the record, dashed for the projection */}
        <g className="seq-fade" style={d}>
          {pastCount > 1 && <polyline points={line(0, pastCount)} fill="none" stroke="var(--up-maroon)" strokeWidth={2} />}
          {projected && (
            <polyline
              points={line(Math.max(0, lastPast), cols.length)}
              fill="none"
              stroke="var(--up-maroon)"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          )}
          {cols.map((c, i) =>
            plottable(c.overall) ? (
              <rect key={`o${i}`} x={cx(i) - 3.5} y={y(c.overall) - 3.5} width={7} height={7} fill="var(--up-maroon)" stroke="var(--bg)" strokeWidth={1.5} />
            ) : null,
          )}
        </g>

        {/* Semester GWA: filled for semesters done and plans, hollow for the GWA needed */}
        <g className="seq-fade" style={d}>
          {cols.map((c, i) =>
            plottable(c.value) ? (
              <g key={`p${i}`}>
                {c.kind === 'target' ? (
                  <circle cx={cx(i)} cy={y(c.value)} r={4.5} fill="var(--bg)" stroke="var(--up-black)" strokeWidth={1.75} />
                ) : (
                  <circle cx={cx(i)} cy={y(c.value)} r={4.5} fill="var(--up-black)" stroke="var(--bg)" strokeWidth={1.5} />
                )}
                {!small && (
                  <text x={cx(i)} y={y(c.value) - 10} textAnchor="middle" stroke="var(--bg)" strokeWidth={3} paintOrder="stroke" className="fill-[var(--up-black)] text-label tabular">
                    {c.kind === 'target' ? fmt.target(c.value) : fmt.grade(c.value)}
                  </text>
                )}
              </g>
            ) : null,
          )}
        </g>

        {marginLabels.map((l) => (
          <text key={l.name} x={width - pad.right + 6} y={l.y + (narrow ? -2 : 4)} className={`text-label tabular ${l.cls}`}>
            {narrow ? (
              <>
                <tspan>{l.name}</tspan>
                <tspan x={width - pad.right + 6} dy={12}>
                  {l.value}
                </tspan>
              </>
            ) : (
              `${l.name} ${l.value}`
            )}
          </text>
        ))}

        {/* x-axis */}
        <line x1={pad.left} x2={width - pad.right} y1={base} y2={base} stroke="var(--text-faint)" />
        {(() => {
          const stepX = Math.max(1, Math.ceil(28 / Math.max(1, colW)))
          return cols.map((c, i) => {
            const isLast = i === cols.length - 1
            const show = isLast || (i % stepX === 0 && cols.length - 1 - i >= stepX)
            if (!show) return null
            return (
              <g key={`l${i}`}>
                <text x={cx(i)} y={base + 18} textAnchor="middle" className={`fill-[var(--text)] ${small ? 'text-label' : 'text-caption'}`}>
                  {c.label[0]}
                </text>
                <text x={cx(i)} y={base + 33} textAnchor="middle" className="fill-[var(--text-muted)] text-label">
                  {c.label[1]}
                </text>
              </g>
            )
          })
        })()}
        <text x={pad.left + innerW / 2} y={HEIGHT - 8} textAnchor="middle" className="fill-[var(--text-muted)] text-caption">
          Semester (year and term)
        </text>

        {/* The whole column is the target. A tap also fires enter and leave, so touch only toggles on press */}
        {cols.map((_, i) => (
          <g key={`h${i}`}>
            {hover === i && <rect x={pad.left + colW * i} y={pad.top} width={colW} height={innerH} fill="var(--text)" opacity={0.04} />}
            <rect
              x={pad.left + colW * i}
              y={pad.top}
              width={colW}
              height={innerH + 40}
              fill="transparent"
              onPointerEnter={(e) => e.pointerType !== 'touch' && setHover(i)}
              onPointerDown={(e) => e.pointerType === 'touch' && setHover((h) => (h === i ? null : i))}
              onPointerLeave={(e) => e.pointerType !== 'touch' && setHover((h) => (h === i ? null : h))}
            />
          </g>
        ))}
      </svg>
      </div>
      {hover !== null && cols[hover] && <Tooltip col={cols[hover]} left={cx(hover)} width={width} />}
      </div>

      {/* Equation & Source note (academic paper convention) */}
      <Equation
        label="Eq. 1"
        note={
          <>
            <Var name="P" /> = {res.P.toFixed(2)}, <Var name="R" /> = {fmt.units(res.R)}, <Var name="T" /> = {fmt.units(res.T)}
            {paceDelta !== null && goal
              ? ` · Recent pace vs ${goal.short}: ${paceDelta <= 0 ? '−' : '+'}${Math.abs(paceDelta).toFixed(4)} (${paceDelta <= 0 ? 'inside cutoff' : 'above cutoff'})`
              : ''}
            {' · '}Computed locally from entered coursework (unofficial).
          </>
        }
      >
        <Var name="GWA" sub="final" />
        <span>=</span>
        <Fraction
          num={
            <>
              <Var name="P" /> + <Var name="G" sub="req" /> × <Var name="R" />
            </>
          }
          den={<Var name="T" />}
        />
      </Equation>

      {/* Plain-English takeaway box */}
      <div className="mt-3 rounded-lg border border-border border-l-2 border-l-up-maroon bg-surface-alt/70 px-4 py-3 text-body-sm">
        <p className="text-caption font-semibold text-foreground">What this means for you</p>
        <p className="mt-0.5 text-caption text-muted-foreground">{takeAway}</p>
      </div>

      <details className="mt-3 text-caption">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-muted-foreground hover:text-foreground">Show the data as a table</summary>
        <table className="mt-1 w-full max-w-xl text-left tabular">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="py-2 font-normal">Semester</th>
              <th scope="col" className="py-2 text-right font-normal">Semester GWA</th>
              <th scope="col" className="py-2 text-right font-normal">Overall GWA</th>
            </tr>
          </thead>
          <tbody>
            {cols.map((c, i) => (
              <tr key={i} className="border-b border-border">
                <td className="py-2">{c.name}</td>
                <td className="py-2 text-right">
                  {c.value === null ? 'n/a' : c.kind === 'past' ? fmt.gwa(c.value) : c.kind === 'planned' ? `${fmt.grade(c.value)} (plan)` : c.value > 5 ? 'Any grade' : `${fmt.target(c.value)} needed`}
                </td>
                <td className="py-2 text-right">{c.overall === null ? 'n/a' : `${fmt.gwa(c.overall)}${c.kind === 'past' ? '' : ' projected'}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

/** Per-semester detail on hover. Text stays in ink colours; the table below carries the same facts. */
function Tooltip({ col, left, width }: { col: Column; left: number; width: number }) {
  const lines: [string, string][] = []
  if (col.kind === 'past') {
    lines.push(['Semester GWA', col.value !== null ? fmt.gwa(col.value) : 'No grade yet'])
  } else if (col.kind === 'planned' && col.value !== null) {
    lines.push(['Your plan', fmt.grade(col.value)])
  } else if (col.value !== null) {
    lines.push(['Needed', col.value > 5 ? 'Any grade' : `${fmt.target(col.value)} or better`])
  }
  if (col.overall !== null) lines.push([col.kind === 'past' ? 'Overall after it' : 'Overall, projected', fmt.gwa(col.overall)])
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-full z-10 w-56 rounded-lg border border-border bg-background px-3 py-2 text-caption"
      style={{ left: Math.max(0, Math.min(width - 224, left - 112)) }}
    >
      <p className="font-medium">{col.name}</p>
      {lines.map(([k, v]) => (
        <p key={k} className="mt-1 flex justify-between gap-3">
          <span className="text-muted-foreground">{k}</span>
          <span className="tabular">{v}</span>
        </p>
      ))}
    </div>
  )
}
