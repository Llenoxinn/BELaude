import { BatchStep } from '@/components/calculator/BatchStep'
import { DataBar, StartOver } from '@/components/calculator/DataBar'
import { GradesStep } from '@/components/calculator/GradesStep'
import { ProgramStep } from '@/components/calculator/ProgramStep'
import { ResultsView } from '@/components/calculator/Results'
import { Stepper } from '@/components/calculator/Stepper'
import { buildSemesters } from '@/lib/state'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { PageSky } from '@/components/PageSky'
import { maxStep } from '@/lib/validate'
import { useEffect, useRef } from 'react'

export function Calculator() {
  const { state, update } = useStore()
  const max = maxStep(state)
  // Something to clear: shown at the top, where people look, not only in the bar at the bottom
  const started = state.programId !== '' || state.batchYear !== '' || state.semesters.length > 0 || state.custom.totalUnits !== ''
  const step = Math.min(state.step, max)

  // Each step remounts; move focus to its heading so keyboard and screen-reader users land on it.
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current === step) return
    shown.current = step
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-step-title]')?.focus({ preventScroll: true }))
  }, [step])

  const go = (n: number) => {
    // Jumping from the program or batch step straight to grades or results keeps the semester list in sync.
    update((s) => ({ ...s, step: n, semesters: step < 2 && n >= 2 ? buildSemesters(s) : s.semesters }))
    window.scrollTo({ top: 0 })
  }

  const doneCount = state.semesters.filter((s) => s.status === 'done').length
  const upcomingCount = state.semesters.length - doneCount
  const wideGrades = step === 2 && (doneCount >= 2 || upcomingCount >= 2)

  return (
    // Widen on laptops when there are 2+ semesters side by side, or on the roadmap step
    <main id="main" tabIndex={-1}>
      <PageSky>
        <p className="text-center font-serif text-[1.75rem] leading-[1.1] sm:text-[2.25rem]">Latin honors roadmap</p>
      </PageSky>
      <div className={cn('relative z-10 mx-auto -mt-8 max-w-3xl px-4 sm:px-6', (wideGrades || step === 3) && 'lg:max-w-6xl')}>
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-surface px-4 pt-4 pb-2 shadow-[0_1px_2px_rgb(31_42_36/0.06)] sm:px-6 print:hidden">
        {started && (
          <div className="mb-3 flex justify-end">
            <StartOver prominent />
          </div>
        )}
        <Stepper current={step} max={max} onSelect={go} />
      </div>
      <div key={step} className="step-in mt-8 sm:mt-10">
        {step === 0 && <ProgramStep onNext={() => go(1)} />}
        {step === 1 && <BatchStep onBack={() => go(0)} onNext={() => go(2)} />}
        {step === 2 && <GradesStep onBack={() => go(1)} onNext={() => go(3)} />}
        {step === 3 && <ResultsView onEdit={go} />}
      </div>
      <DataBar />
      </div>
    </main>
  )
}
