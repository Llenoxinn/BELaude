import { describe, expect, it } from 'vitest'
import { fmt } from '@/lib/copy'
import { meetsCutoff, semesterTargets } from '@/lib/gwa'
import type { Results } from '@/lib/results'
import { canShare } from '@/lib/roadmapCard'

describe('fmt.average', () => {
  it('cuts toward the better grade instead of rounding up', () => {
    expect(fmt.average(1.41666)).toBe('1.4166')
    expect(fmt.average(1.41669)).toBe('1.4166')
    expect(fmt.average(1.4125)).toBe('1.4125')
    expect(fmt.average(1.45)).toBe('1.4500')
  })
})

describe('meetsCutoff', () => {
  it('compares at the 4 decimals UP uses', () => {
    expect(meetsCutoff(1.45004, 1.45)).toBe(true)
    expect(meetsCutoff(1.45006, 1.45)).toBe(false)
    expect(meetsCutoff(1.2, 1.2)).toBe(true)
  })
})

describe('canShare', () => {
  const withPlan = (planned: (number | null)[]) => {
    const plan = semesterTargets(1.45, 90, 52.2, planned.map((p, i) => ({ id: String(i), units: 18, planned: p })))
    return { focus: { status: 'reachable', plan }, R: 54, upcoming: planned.map((p) => ({ planned: p })) } as unknown as Results
  }

  it('offers a card without a plan, with part of one, and with a full one', () => {
    expect(canShare(withPlan([null, null, null]))).toBe(true)
    expect(canShare(withPlan([1.5, null, null]))).toBe(true)
    expect(canShare(withPlan([1.5, 1.5, 1.25]))).toBe(true)
  })

  it('offers none when the plan puts the goal out of reach', () => {
    expect(canShare(withPlan([5, 5, null]))).toBe(false)
  })
})
