import { describe, expect, it } from 'vitest'
import { computeResults } from '@/lib/results'
import { buildRoadmapStats, exportFileStem, renderRoadmapDoc } from '@/lib/roadmapExport'
import { blankSemester, initialState, type AppState } from '@/lib/state'
import { localDate } from '@/lib/utils'

const now = new Date('2026-12-30T00:00:00.000Z')

function sampleState(): AppState {
  return {
    ...initialState,
    campusId: 'other',
    custom: { totalUnits: '120', semesters: '4' },
    semesters: [
      blankSemester(2024, 1, now, { status: 'done', mode: 'gwa', gwa: '1.35', units: '30' }),
      blankSemester(2024, 2, now, { status: 'upcoming', plannedUnits: '30' }),
      blankSemester(2025, 1, now, { status: 'upcoming', plannedUnits: '30' }),
      blankSemester(2025, 2, now, { status: 'upcoming', plannedUnits: '30' }),
    ],
  }
}

describe('roadmapExport', () => {
  it('writes status words, not internal ids', () => {
    const doc = renderRoadmapDoc(computeResults(sampleState()), 'Test program', now)
    expect(doc).not.toMatch(/>(locked|reachable|theoretical|out|achieved|missed)</)
  })

  it('dates files by the local day', () => {
    expect(localDate(new Date(2027, 0, 2, 0, 30))).toBe('2027-01-02')
  })

  it('builds structured JSON stats matching computed results', () => {
    const res = computeResults(sampleState())
    const stats = buildRoadmapStats(res, 'BS Computer Science', new Date('2026-12-30T00:00:00.000Z'))
    expect(stats.generator).toBe('BELaude')
    expect(stats.program).toBe('BS Computer Science')
    expect(stats.generatedAt).toBe('2026-12-30T00:00:00.000Z')
    expect(stats.totals.totalUnits).toBe(120)
    expect(stats.totals.unitsDone).toBe(30)
    expect(stats.totals.unitsRemaining).toBe(90)
    expect(stats.totals.cumulativeGwa).toBe(1.35)
    expect(stats.tiers.length).toBe(3)
    expect(stats.doneSemesters).toHaveLength(1)
    expect(stats.upcomingSemesters).toHaveLength(3)
    expect(stats.scenarios.length).toBeGreaterThan(0)
    expect(exportFileStem(res)).toMatch(/^belaude-roadmap-/)
  })

  it('escapes HTML in Word-compatible doc export and includes key sections', () => {
    const res = computeResults(sampleState())
    const doc = renderRoadmapDoc(res, 'BS <Test> & "Demo"', new Date('2026-12-30T00:00:00.000Z'))
    expect(doc).toContain('<!DOCTYPE html>')
    expect(doc).toContain('BS &lt;Test&gt; &amp; &quot;Demo&quot;')
    expect(doc).toContain('Latin Honors Targets')
    expect(doc).toContain('Completed Semesters')
    expect(doc).toContain('Remaining Semesters Plan')
    expect(doc).toContain('Graduation Scenarios')
    expect(doc).toContain('Unofficial projection')
  })
})
