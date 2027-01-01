import {
  carriedUnits,
  cumulative,
  distributeUnits,
  finalGwa,
  requiredAverage,
  scenarios as buildScenarios,
  semestralStanding,
  semesterTargets,
  semesterTotals,
  tierForGwa,
  tierStatus,
  type Scenario,
  type SemesterTotals,
  type TargetPlan,
  type TierStatus,
} from './gwa'
import { semesterGwaUnits } from './programs'
import { classifyCourse, isFailingGrade, REMOVAL_GRADES, rules as defaultRules, type HonorTier, type Rules, type TierId } from './rules'
import { activeProgram, parseNumber, semesterLabel, sortSemesters, totalUnits, type AppState, type Semester } from './state'

export interface TierResult {
  tier: HonorTier
  /** Average needed on all remaining units, NaN when nothing is left. */
  required: number
  status: TierStatus
  plan: TargetPlan
}

export type ResultState = 'top' | 'lower' | 'stretch' | 'locked' | 'none' | 'done'

export interface DoneSemester {
  semester: Semester
  label: string
  totals: SemesterTotals
  standing: string | null
  failing: string[]
}

export interface UpcomingSemester {
  semester: Semester
  label: string
  units: number
  planned: number | null
}

/** Revised UP Code Art. 412: T2 transferees must take at least 75% of academic units in UP. */
export interface ResidencyCheck {
  residentUnits: number
  curriculumUnits: number
  ratio: number
  minUnits: number
  ok: boolean
}

export interface Results {
  errors: string[]
  /** Effective final GWA denominator: U + R (includes failed/retaken units, excludes outside transfer credits). */
  T: number
  /** Curriculum academic units before subtracting T2 transfer credits or adding failed/retaken attempts. */
  curriculumT: number
  /** External credited units (T2 transferees) excluded from UP GWA. */
  creditedUnits: number
  /** Failed (5.00) units counted in GWA that do not reduce remaining curriculum units. */
  failedUnits: number
  U: number
  P: number
  R: number
  cumulativeGwa: number | null
  done: DoneSemester[]
  upcoming: UpcomingSemester[]
  /** True when the remaining units had to be spread differently from the planned loads. */
  unitsAdjusted: boolean
  tiers: TierResult[]
  state: ResultState
  /** Recommended tier to plan for, and the next safer one. */
  main: TierResult | null
  safety: TierResult | null
  /** In the stretch state, the tier that needs near-perfect grades. */
  stretch: TierResult | null
  /** Tier the roadmap shows: the student’s pick, else the recommendation. */
  focus: TierResult | null
  bestFinal: number | null
  scenarios: Scenario[]
  /** Regular semesters below the applicable normal load (excluding terminal sem, excused underloads, and pandemic 12-unit terms). */
  underload: { done: DoneSemester[]; upcoming: UpcomingSemester[] }
  /** Terms ahead that would need more units than UP normally allows, usually because semesters are missing. */
  overload: UpcomingSemester[]
  /** Non-null when external credited units are entered (T2 transferee). */
  residency: ResidencyCheck | null
  pendingInc: number
  /** Count of unremoved conditional 4.00 courses. */
  pendingConditional: number
  /** Units already taken but not in the GWA yet: INCs and thesis S units waiting for a final grade. */
  pendingUnits: number
  unresolvedThesisUnits: number
}

const ATTAINABLE: TierStatus[] = ['locked', 'reachable', 'stretch']

function courseInputs(s: Semester) {
  return s.courses.map((c) => ({
    code: c.code,
    units: parseNumber(c.units),
    grade: c.grade,
    expectedGrade: c.expectedGrade,
    countsInGWA: c.countsInGWA,
  }))
}

/**
 * Minimum regular load for a semester under Revised UP Code Art. 414:
 * - 12 units during UP pandemic remote-learning years (AY 2020-21, 2021-22),
 * - or the curriculum's prescribed load for that term when it is below 15 units (e.g. 12 units in BSS 4th yr 2nd sem),
 * - otherwise 15 units.
 */
export function minRegularLoadFor(semester: Semester, app: AppState, r: Rules = defaultRules): number {
  const base = r.pandemicLowLoadYears.includes(semester.ay) ? r.pandemicLoadUnits : r.regularLoadUnits
  const program = activeProgram(app)
  if (!program || !semester.yearLabel) return base
  const match = program.semesters.find((ps) => ps.label === semester.yearLabel)
  if (!match) return base
  const prescribed = semesterGwaUnits(match)
  return prescribed > 0 ? Math.min(base, prescribed) : base
}

/** Most units a term can normally hold: UP's maximum, or the curriculum's own load when that is higher. */
function maxLoadFor(semester: Semester, app: AppState, r: Rules): number {
  const max = semester.term === 3 ? r.maxLoadUnits.midyear : r.maxLoadUnits.regular
  const match = activeProgram(app)?.semesters.find((ps) => ps.label === semester.yearLabel)
  return match ? Math.max(max, semesterGwaUnits(match)) : max
}

export function computeResults(app: AppState, r: Rules = defaultRules): Results {
  const errors: string[] = []
  const sorted = sortSemesters(app.semesters)
  // A graduate's record is complete as entered, even when it differs from the study plan's total
  // (other electives, a shift, extra courses): their final GWA is simply everything they took.
  const finished = app.graduated === true && !sorted.some((s) => s.status === 'upcoming')
  const curriculumT = totalUnits(app) ?? 0
  if (!curriculumT && !finished) errors.push('Enter the total units of your program first.')

  const rawCredited = app.studentType === 'transferee-t2' ? (parseNumber(app.creditedUnits) ?? 0) : 0
  const creditedUnits = rawCredited > 0 ? rawCredited : 0
  if (curriculumT > 0 && creditedUnits >= curriculumT && !finished) {
    errors.push(`Credited units (${round2(creditedUnits)}) must be fewer than your program’s ${round2(curriculumT)} units.`)
  }
  const residentRequired = Math.max(0, curriculumT - creditedUnits)

  const residency: ResidencyCheck | null =
    creditedUnits > 0 && curriculumT > 0
      ? {
          residentUnits: residentRequired,
          curriculumUnits: curriculumT,
          ratio: residentRequired / curriculumT,
          minUnits: Math.ceil(curriculumT * r.residency.minUnitRatio - 1e-9),
          ok: residentRequired / curriculumT >= r.residency.minUnitRatio - 1e-9,
        }
      : null

  const done: DoneSemester[] = sorted
    .filter((s) => s.status === 'done')
    .map((s) => {
      const totals =
        s.mode === 'gwa'
          ? semesterTotals(
              {
                mode: 'gwa',
                gwa: parseNumber(s.gwa),
                units: parseNumber(s.units),
                failedUnits: parseNumber(s.failedUnits ?? ''),
              },
              r,
            )
          : semesterTotals({ mode: 'courses', courses: courseInputs(s) }, r)
      const failing =
        s.mode === 'courses'
          ? s.courses.filter((c) => isFailingGrade(c.grade, r, c.expectedGrade)).map((c) => `${c.code || 'A course'} (${c.grade})`)
          : totals.failedUnits > 0
            ? [`${round2(totals.failedUnits)} failed units`]
            : []
      const minLoad = minRegularLoadFor(s, app, r)
      return {
        semester: s,
        label: semesterLabel(s),
        totals,
        standing: semestralStanding(totals.gwa, totals.units, s.term === 3 ? 'midyear' : 'regular', failing.length > 0, r, {
          hasPendingInc: totals.pendingInc > 0,
          minUnits: minLoad,
        }),
        failing,
      }
    })

  const cum = cumulative(done.map((d) => d.totals))
  const U = cum.units
  const P = cum.points
  const failedUnits = cum.failedUnits
  const passedUnits = cum.passedUnits

  if (residentRequired > 0 && passedUnits > residentRequired + 1e-9 && !finished) {
    errors.push(
      `You’ve entered ${round2(passedUnits)} passed UP units, more than the ${round2(residentRequired)} remaining for your program. Check your units, failed/retaken units, or program total.`,
    )
  }

  // Remaining curriculum units to pass. Failed (5.00) units do not reduce R, so final GWA denominator T = U + R.
  const R = finished ? 0 : Math.max(0, residentRequired - passedUnits)
  const T = finished ? U : U + R

  const upcomingSems = sorted.filter((s) => s.status === 'upcoming')
  const nominal = upcomingSems.map((s) => parseNumber(s.plannedUnits) ?? 0)
  const dist = distributeUnits(R, nominal)
  const unitsAdjusted = dist.some((u, i) => Math.abs(u - nominal[i]) > 1e-9)
  const upcoming: UpcomingSemester[] = upcomingSems.map((s, i) => {
    const planned = parseNumber(s.plannedGwa)
    return {
      semester: s,
      label: semesterLabel(s),
      units: dist[i],
      planned: planned !== null && planned >= 1 && planned <= 5 ? planned : null,
    }
  })
  if (R > 0 && upcoming.length === 0 && residentRequired > 0) {
    const pending = done.reduce((a, d) => a + d.totals.pendingIncUnits, 0) + cum.unresolvedThesisUnits
    errors.push(
      R <= pending + 1e-9
        ? `Your last ${round2(R)} units are still waiting for a grade (INC or thesis S). In the Grades step, enter the grade you expect for them.`
        : `You have ${round2(R)} units left but no semesters ahead. Add a semester in the Grades step.`,
    )
  }

  const plan = upcoming.map((u) => ({ id: u.semester.id, units: u.units, planned: u.planned }))
  const finalNow = cum.gwa
  const tiers: TierResult[] = r.latinHonors.map((tier) => {
    const required = R > 0 ? requiredAverage(tier.maxGwa, T, P, R) : NaN
    let status: TierStatus
    if (R > 0) status = tierStatus(required, r)
    else status = finalNow !== null && tierForGwa(finalNow, r) && tierForGwa(finalNow, r)!.maxGwa <= tier.maxGwa ? 'achieved' : 'missed'
    return { tier, required, status, plan: semesterTargets(tier.maxGwa, T, P, plan) }
  })

  // Pick the headline state (plan.md 4b).
  let state: ResultState
  let main: TierResult | null = null
  let safety: TierResult | null = null
  let stretch: TierResult | null = null
  const candidates = tiers.filter((t) => ATTAINABLE.includes(t.status))
  if ((R <= 0 && (T > 0 || residentRequired > 0)) || finished) {
    state = 'done'
    main = tiers.find((t) => t.status === 'achieved') ?? null
  } else if (candidates.length === 0) {
    state = 'none'
  } else {
    const top = candidates[0]
    const below = candidates.slice(1).find((t) => t.status !== 'stretch') ?? null
    if (top.status === 'stretch') {
      state = 'stretch'
      stretch = top
      main = below ?? top
      safety = below ? (candidates[candidates.indexOf(below) + 1] ?? null) : null
    } else {
      main = top
      safety = candidates[1] ?? null
      // "X is out of reach" leads only when a tier students commonly aim for (not summa) has slipped away.
      const above = tiers[tiers.indexOf(top) - 1]
      const lostCommonTier = above && above.status === 'out' && tiers.indexOf(above) > 0
      state = top.status === 'locked' ? 'locked' : lostCommonTier ? 'lower' : 'top'
    }
  }

  const picked = tiers.find((t) => t.tier.id === app.focusTier && t.status !== 'out')
  const focus = picked ?? main ?? candidates[0] ?? null

  const cliffTier = [...candidates].reverse().find((t) => t.status === 'reachable' || t.status === 'stretch') ?? null
  const scenarioList =
    R > 0 && T > 0
      ? buildScenarios(
          {
            points: P,
            units: U,
            remaining: R,
            history: done.map((d) => d.totals).filter((t) => t.units > 0),
            cliff: cliffTier ? { tier: cliffTier.tier, required: cliffTier.required } : null,
          },
          r,
        )
      : []

  // Terminal (graduating) semester is exempt from underload disqualification (Revised UP Code Art. 414).
  const terminalId = sorted.length > 0 ? sorted[sorted.length - 1].id : null
  const pendingInc = done.reduce((a, d) => a + d.totals.pendingInc, 0)
  const pendingConditional = done.reduce(
    (a, d) => a + (d.semester.mode === 'courses' ? d.semester.courses.filter((c) => c.grade === '4.00' && !REMOVAL_GRADES.includes(c.expectedGrade)).length : 0),
    0,
  )

  return {
    errors,
    T,
    curriculumT,
    creditedUnits,
    failedUnits,
    U,
    P,
    R,
    cumulativeGwa: cum.gwa,
    done,
    upcoming,
    unitsAdjusted,
    overload: upcoming.filter((u) => u.units > maxLoadFor(u.semester, app, r) + 1e-9),
    tiers,
    state,
    main,
    safety,
    stretch,
    focus,
    bestFinal: R > 0 && T > 0 ? finalGwa(P, U, R, 1) : cum.gwa,
    scenarios: scenarioList,
    underload: {
      done: done.filter((d) => {
        if (d.semester.term === 3 || d.semester.underloadExcused) return false
        if (d.semester.id === terminalId && upcoming.length === 0) return false
        const minLoad = minRegularLoadFor(d.semester, app, r)
        const carried = carriedUnits(d.totals)
        return carried > 0 && carried < minLoad - 1e-9
      }),
      upcoming: upcoming.filter((u) => {
        if (u.semester.term === 3 || u.semester.underloadExcused) return false
        if (u.semester.id === terminalId) return false
        const minLoad = minRegularLoadFor(u.semester, app, r)
        return u.units > 0 && u.units < minLoad - 1e-9
      }),
    },
    residency,
    pendingInc,
    pendingConditional,
    pendingUnits: done.reduce((a, d) => a + d.totals.pendingIncUnits, 0) + cum.unresolvedThesisUnits,
    unresolvedThesisUnits: cum.unresolvedThesisUnits,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export type { TierId }

/**
 * Units in the curriculum across every semester (passed/pending finished units + planned units)
 * against the required UP resident total (curriculum total minus T2 external credited units).
 * Failed (5.00) units count in GWA without advancing curriculum progress.
 */
export function unitsTally(app: AppState): {
  done: number
  passedDone: number
  failedUnits: number
  creditedUnits: number
  planned: number
  sum: number
  gwaSum: number
  total: number | null
  curriculumTotal: number | null
  matches: boolean
} {
  const res = computeResults(app)
  // A finished semester still waiting for its GWA or course grades to be typed already has its units.
  const waiting = app.semesters
    .filter((s) => s.status === 'done')
    .flatMap((s) => {
      if (s.mode === 'gwa') return parseNumber(s.gwa) === null ? [parseNumber(s.units) ?? 0] : []
      return courseInputs(s).filter((c) => !c.grade && classifyCourse(c).kind === 'pending').map((c) => c.units ?? 0)
    })
    .reduce((a, u) => a + Math.max(0, u), 0)
  const done = res.U + res.pendingUnits + waiting
  const passedDone = Math.max(0, res.U - res.failedUnits) + res.pendingUnits + waiting
  const planned = app.semesters.filter((s) => s.status === 'upcoming').reduce((a, s) => a + (parseNumber(s.plannedUnits) ?? 0), 0)
  const curriculumTotal = totalUnits(app)
  const total = curriculumTotal !== null ? Math.max(0, curriculumTotal - res.creditedUnits) : null
  const sum = Math.round((passedDone + planned) * 100) / 100
  const gwaSum = Math.round((done + planned) * 100) / 100
  return {
    done,
    passedDone,
    failedUnits: res.failedUnits,
    creditedUnits: res.creditedUnits,
    planned,
    sum,
    gwaSum,
    total,
    curriculumTotal,
    matches: total === null || Math.abs(sum - total) < 1e-6,
  }
}
