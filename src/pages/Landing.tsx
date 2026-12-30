import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Minus, Plus } from '@phosphor-icons/react'
import { HeroSunflower } from '@/components/ascii'
import { SkyCanvas } from '@/components/SkyCanvas'
import { SablayLine } from '@/components/SablayLine'
import { Term, GLOSSARY } from '@/components/Term'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { mixHint } from '@/lib/copy'
import { exampleGrades, tierForGwa } from '@/lib/gwa'
import { Ambient, Reveal } from '@/lib/motion'
import { href } from '@/lib/router'
import { rules } from '@/lib/rules'
import { cn } from '@/lib/utils'

const RANGES = [
  { tier: 'Summa cum laude', range: '1.0000 to 1.2000', tone: 'gold' as const },
  { tier: 'Magna cum laude', range: '1.2001 to 1.4500', tone: 'green' as const },
  { tier: 'Cum laude', range: '1.4501 to 1.7500', tone: 'maroon' as const },
]

const UP_RULES_SUMMARY = [
  {
    label: 'Transferees (T2)',
    text: 'Credited units from outside UP reduce your UP units needed without carrying outside grades into your UP GWA. Checks UP’s 75% residency requirement.',
  },
  {
    label: 'Shiftees & T1',
    text: 'Supports Curriculum Weighted Average (CWA) planning based on courses credited to your current curriculum checklist.',
  },
  {
    label: 'Failed & retaken subjects',
    text: 'In UP, both a 5.00 and its passing retake count in your GWA. BELaude adjusts your final GWA unit total automatically instead of blocking you.',
  },
  {
    label: 'Underload exceptions',
    text: 'Exempts your final graduating semester, curricula with loads under 15 units, approved underload permits, and pandemic 12-unit terms.',
  },
]

export function Landing() {
  // Coming from another page with "#faq" or "#rules": scroll once the section exists.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id && !id.startsWith('/')) document.getElementById(id)?.scrollIntoView()
  }, [])

  return (
    <main id="main" tabIndex={-1}>
      {/* Hero: a full cover of live cumulus sky, clear in the middle for the headline, like a 90s textbook cover */}
      <section className="sky relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden">
        <SkyCanvas />
        <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-32 text-center sm:px-6">
          <h1 className="sky-title mx-auto max-w-[22ch] text-[2.5rem] leading-[1.08] text-white sm:text-[3.5rem] lg:text-[4.25rem]">
            Find out the grades you need for Latin honors.
          </h1>
          <p className="sky-title mx-auto mt-5 max-w-[42ch] text-lead text-white">
            Compute your UP GWA, then see the semester average each honor needs.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button variant="accent" size="lg" className="cta-pulse group" asChild>
              <a href={href('/calculator')}>
                Check my standing
                <ArrowRight aria-hidden className="cta-arrow size-4" />
              </a>
            </Button>
            <Button variant="outline" size="lg" className="border-white/70 bg-white/90 hover:bg-white" asChild>
              <a href={href('/gwa')}>Calculate my GWA</a>
            </Button>
          </div>
        </div>
      </section>

      <Section
        id="try"
        title="Try a target semester GWA"
        intro="Slide to the average you want and set how many courses you take. You get one real grade mix that meets it."
      >
        <Reveal>
          <TargetStage />
        </Reveal>
      </Section>

      {/* Two tools, beside the arch illustration */}
      <section aria-labelledby="tools-title" className="border-y border-border">
        <SablayLine />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="max-w-3xl">
            <div>
              <Reveal>
                <h2 id="tools-title" className="max-w-[20ch] text-[2rem] leading-[1.1] sm:text-[2.5rem]">
                  Two tools built on the same UP rules
                </h2>
                <p className="mt-3 max-w-[54ch] text-body-sm text-muted-foreground">
                  Everything runs locally in your browser. No sign-up, no uploads, and your grades never leave your device.
                  Built for UP Cebu study plans first, open to every UP constituent unit. An unofficial student project, not
                  affiliated with the University of the Philippines.
                </p>
              </Reveal>

              <div className="mt-8 divide-y divide-border border-y border-border">
                <Reveal index={0} className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <h3 className="text-xl">Latin honors roadmap</h3>
                    <p className="mt-2 max-w-[48ch] text-body-sm text-muted-foreground">
                      Preloaded with 15 UP Cebu study plans (plus custom units for any UP campus). Shows the exact GWA you
                      need per remaining semester, what-if plans, scenarios, and a shareable card.
                    </p>
                  </div>
                  <div className="sm:justify-self-end">
                    <Button variant="default" size="default" className="group" asChild>
                      <a href={href('/calculator')}>
                        Open roadmap
                        <ArrowRight aria-hidden className="cta-arrow size-4" />
                      </a>
                    </Button>
                  </div>
                </Reveal>

                <Reveal index={1} className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <h3 className="text-xl">Standalone grade calculator</h3>
                    <p className="mt-2 max-w-[48ch] text-body-sm text-muted-foreground">
                      Just need your semester or cumulative <Term tip={GLOSSARY.GWA}>GWA</Term> fast? Enter courses with zero
                      setup. Auto-skips <Term tip={GLOSSARY.PE}>PE</Term>, <Term tip={GLOSSARY.NSTP}>NSTP</Term>, and{' '}
                      <Term tip={GLOSSARY.DRP}>DRP</Term>, and checks University and College Scholar standing.
                    </p>
                  </div>
                  <div className="sm:justify-self-end">
                    <Button variant="outline" size="default" asChild>
                      <a href={href('/gwa')}>Open calculator</a>
                    </Button>
                  </div>
                </Reveal>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* UP Standards & Thresholds */}
      <Section
        id="rules"
        title="Latin honors and UP standards"
        intro={
          <>
            Latin honors depend on your final <Term tip={GLOSSARY.GWA}>GWA</Term> (or <Term tip={GLOSSARY.CWA}>CWA</Term> for
            shiftees and transferees), evaluated to 4 decimal places under the Revised UP Code.
          </>
        }
      >
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="meta-label pb-3 font-medium">
                Honor
              </th>
              <th scope="col" className="meta-label pb-3 text-right font-medium">
                GWA range
              </th>
            </tr>
          </thead>
          <tbody>
            {RANGES.map((r, i) => (
              <Reveal as="tr" index={i} key={r.tier} className="border-b border-border">
                <td className="py-4 text-lg font-semibold tracking-[-0.02em] sm:text-xl">{r.tier}</td>
                <td className="py-4 text-right tabular">{r.range}</td>
              </Reveal>
            ))}
          </tbody>
        </table>

        <dl className="mt-10 grid gap-6 sm:grid-cols-2">
          {UP_RULES_SUMMARY.map((item, i) => (
            <Reveal as="div" key={item.label} index={i} className="rounded-lg bg-surface-alt p-5">
              <dt className="text-body-sm font-semibold">{item.label}</dt>
              <dd className="mt-1.5 text-caption text-muted-foreground">{item.text}</dd>
            </Reveal>
          ))}
        </dl>
      </Section>

      <Faq />

      {/* The developer's note: honors are a number, not the measure of an education */}
      <section aria-labelledby="note-title" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-12 border-t border-border py-16 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-16 md:py-24">
          <Reveal>
            <h2 id="note-title" className="text-[2rem] leading-[1.1] sm:text-[2.25rem]">
              A note from the developer
            </h2>
            <div className="mt-5 max-w-[58ch] space-y-4 text-lead text-muted-foreground">
              <p>
                BELaude is a small side project. It does the arithmetic behind Latin honors, but it doesn’t claim that a GWA
                measures your education, or that honors are the point of being in UP.
              </p>
              <p>
                Learn because you want to understand, not just for the number. Don’t trade your health, your sleep or the people
                you care about for a cutoff. No laude is worth that.
              </p>
            </div>
            <p className="mt-8 max-w-[30ch] text-[1.625rem] leading-[1.25] font-semibold tracking-[-0.03em] text-balance sm:text-[1.875rem]">
              And if you do graduate with one, it doesn’t put you above anyone. It’s one more reason to serve the people.
            </p>
          </Reveal>
          <div className="flex justify-center md:justify-end">
            <Ambient className="note-art">
              <HeroSunflower />
            </Ambient>
          </div>
        </div>
      </section>

      {/* Closing band: the sky returns once */}
      <section aria-labelledby="cta" className="sky relative isolate overflow-hidden">
        <SkyCanvas />
        <Reveal className="relative mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 md:py-28">
          <h2 id="cta" className="sky-title mx-auto max-w-[18ch] text-[2.25rem] leading-[1.08] text-white sm:text-[3.25rem]">
            See what your next semester needs.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button variant="accent" size="lg" className="group" asChild>
              <a href={href('/calculator')}>
                Check my standing
                <ArrowRight aria-hidden className="cta-arrow size-4" />
              </a>
            </Button>
            <Button variant="outline" size="lg" className="border-white/70 bg-white/90 hover:bg-white" asChild>
              <a href={href('/gwa')}>Calculate my GWA</a>
            </Button>
          </div>
        </Reveal>
      </section>
    </main>
  )
}

function Faq() {
  const items = [
    {
      q: 'What counts in my GWA, and what is left out?',
      a: (
        <p>
          Every course with a numeric grade from 1.00 to 5.00 counts, weighted by its credit units: add up grade times units,
          then divide by total counted units. PE, HK, PATHFit, NSTP (CWTS, ROTC, LTS), Residency, DRP, and qualitative grades
          (P, F, S, U) are left out. Numerically graded 199 research/seminar courses count; an S in thesis or SP (
          {rules.thesisCourseNumbers.join(', ')}) counts at your final thesis grade once completed.
        </p>
      ),
    },
    {
      q: 'What happens if I failed a subject (5.00) and retook it?',
      a: (
        <p>
          In UP, both the 5.00 and the passing retake remain on your record and enter your cumulative GWA. A 5.00 does not
          automatically disqualify you from Latin honors outside UP Visayas, though it pulls your average down and adds to your
          total GWA-counted units. BELaude accounts for both attempts automatically so your unit tally still works.
        </p>
      ),
    },
    {
      q: 'How does a conditional 4.00 or INC work?',
      a: (
        <p>
          A 4.00 counts at 4.00 while pending. Passing the removal exam within 1 academic year (UP Form 26A) replaces the 4.00
          with 3.00 in your GWA; letting it lapse turns it into 5.00. An INC is not counted until completed unless you add an
          expected grade for planning.
        </p>
      ),
    },
    {
      q: 'How do Latin honors work for transferees (T2) and shiftees (S1/S2/T1)?',
      a: (
        <p>
          For T2 transferees from outside UP, only grades earned in UP enter your GWA (Revised UP Code Art. 413). You must also
          complete at least 75% of required academic units in UP and be in residence for at least 2 years before graduation
          (Art. 412). For shiftees and UP-to-UP transferees, honors use your Curriculum Weighted Average (CWA) of UP courses
          credited to your current curriculum.
        </p>
      ),
    },
    {
      q: 'I am delayed or irregular. Can I still graduate with honors?',
      a: (
        <p>
          Yes. Taking more than 4 years does not disqualify you, as long as you were not underloaded in any regular semester
          (below {rules.regularLoadUnits} units, or your curriculum’s prescribed load if lower). Your final graduating semester
          is exempt from underloading, as are approved underload permits and pandemic 12-unit semesters (AY 2020–21 and 2021–22).
        </p>
      ),
    },
    {
      q: 'How do University Scholar and College Scholar awards work?',
      a: (
        <p>
          In UP Cebu, University Scholar (President’s List) requires a regular-semester GWA of 1.4500 or better, and College
          Scholar (Dean’s List) requires 1.7500 or better, with a regular load (normally {rules.regularLoadUnits} units), no
          grade below 3.00, and no unremoved INC. Midyear terms do not confer semester scholar awards.
        </p>
      ),
    },
    {
      q: 'How is the GWA I need worked out, and is my data private?',
      a: (
        <p>
          Required average = (cutoff × total GWA units − grade points so far) ÷ remaining units, rounded down toward the better
          grade (1.4167 displays as 1.41) so hitting the shown target always keeps the tier. Everything runs in your browser and
          stays on this device; use Export in the roadmap tool to save a backup file.
        </p>
      ),
    },
  ]

  return (
    <Section id="faq" title="Questions students ask" divider>
      <div className="faq border-t border-border">
        {items.map((item) => (
          <details key={item.q} className="group border-b border-border">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lead font-medium transition-colors duration-150 hover:text-up-maroon [&::-webkit-details-marker]:hidden">
              {item.q}
              <span aria-hidden className="relative size-3.5 shrink-0">
                <span className="absolute top-1/2 left-0 h-px w-full -translate-y-1/2 bg-current" />
                <span className="absolute top-0 left-1/2 h-full w-px -translate-x-1/2 bg-current transition-transform duration-200 group-open:rotate-90" />
              </span>
            </summary>
            <div className="max-w-[65ch] pb-5 text-body-sm text-muted-foreground">{item.a}</div>
          </details>
        ))}
      </div>
    </Section>
  )
}

function Section({
  id,
  title,
  intro,
  divider,
  children,
}: {
  id: string
  title: string
  intro?: ReactNode
  divider?: boolean
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className={cn('grid gap-8 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-24', divider && 'border-t border-border')}>
        <Reveal className="md:sticky md:top-24 md:self-start">
          <h2 id={`${id}-title`} className="text-[2rem] leading-[1.1] sm:text-[2.25rem]">
            {title}
          </h2>
          {intro && <p className="mt-3 max-w-[40ch] text-body-sm text-muted-foreground">{intro}</p>}
        </Reveal>
        <div>{children}</div>
      </div>
    </section>
  )
}

const TIER_TONE: Record<string, 'gold' | 'green' | 'maroon'> = {
  summa: 'gold',
  magna: 'green',
  cum: 'maroon',
}

const STAGE_MIN = 1
const STAGE_MAX = 2.5
const COURSES_MIN = 2
const COURSES_MAX = 10
const pct = (g: number) => ((g - STAGE_MIN) / (STAGE_MAX - STAGE_MIN)) * 100

/** The honor bands, painted onto the slider track straight from rules.json. */
function zones() {
  let from = STAGE_MIN
  return rules.latinHonors.map((t) => {
    const z = { id: t.id, short: t.short, from: pct(from), to: pct(t.maxGwa), max: t.maxGwa }
    from = t.maxGwa
    return z
  })
}

/**
 * Interactive product stage: pick a target semester GWA and a course count, and see a real UP
 * grade mix that meets it, backed by the same exampleGrades() and mixHint() used in the calculator.
 */
function TargetStage() {
  const id = useId()
  const [target, setTarget] = useState(1.41)
  const [courses, setCourses] = useState(6)
  const grades = exampleGrades(target, courses) ?? []
  const best = Math.min(...grades)
  const avg = grades.reduce((a, b) => a + b, 0) / (grades.length || 1)
  const tier = tierForGwa(target)
  const bands = zones()
  const at = pct(target)
  const fill = `linear-gradient(90deg, var(--up-green) ${at}%, var(--neutral-tint) ${at}%)`
  // The thumb's centre runs 12px in from each end of the input, so marks use the same inset
  const pos = (p: number) => `calc(12px + (100% - 24px) * ${p / 100})`

  return (
    <div className="rounded-xl border border-border bg-surface p-6 shadow-[0_1px_2px_rgb(31_42_36/0.06),0_24px_48px_-28px_rgb(31_42_36/0.4)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="meta-label">
          Target semester GWA
        </label>
        {tier ? (
          <Badge tone={TIER_TONE[tier.id]}>{tier.short} range</Badge>
        ) : (
          <Badge tone="outline">Above honors cutoff</Badge>
        )}
      </div>

      <div className="mt-1 flex items-baseline gap-2.5">
        <output htmlFor={id} className="text-[3.5rem] leading-none font-semibold tracking-[-0.04em] text-foreground tabular sm:text-[4.25rem]">
          {target.toFixed(2)}
        </output>
        <span className="text-body-sm text-muted-foreground">or better per semester</span>
      </div>

      <div className="relative mt-6">
        {/* Honor names above their stretch of the track; the active one darkens */}
        <div aria-hidden className="relative h-5 text-caption">
          {bands.map((z) => (
            <span
              key={z.id}
              className={cn(
                'absolute -translate-x-1/2 whitespace-nowrap transition-colors duration-150',
                tier?.id === z.id ? 'font-medium text-foreground' : 'text-muted-foreground',
              )}
              style={{ left: pos((z.from + z.to) / 2) }}
            >
              {z.short}
            </span>
          ))}
        </div>
        <div className="relative">
          <input
            id={id}
            type="range"
            min={STAGE_MIN}
            max={STAGE_MAX}
            step={0.01}
            value={target}
            aria-valuetext={`${target.toFixed(2)}, ${tier ? `${tier.name} range` : 'above Latin honors range'}`}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="target-range relative block w-full"
            style={{ '--fill': fill } as CSSProperties}
          />
          {/* Cutoff marks sit over the track; pointer events pass through to the input */}
          {bands.map((z) => (
            <span
              key={z.id}
              aria-hidden
              className="pointer-events-none absolute top-1/2 h-3.5 w-px -translate-y-1/2 bg-ink/40"
              style={{ left: pos(z.to) }}
            />
          ))}
        </div>
        <div aria-hidden className="relative h-5 text-caption text-muted-foreground tabular">
          {bands.map((z) => (
            <span key={z.id} className="absolute -translate-x-1/2" style={{ left: pos(z.to) }}>
              {z.max.toFixed(2)}
            </span>
          ))}
          <span className="absolute right-0">{STAGE_MAX.toFixed(2)}</span>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <p className="meta-label" id={`${id}-courses`}>
          One semester that meets it
        </p>
        <div
          role="group"
          aria-labelledby={`${id}-courses`}
          className="flex items-center gap-1 rounded-full border border-border bg-background p-0.5"
        >
          <button
            type="button"
            aria-label="Fewer courses"
            disabled={courses <= COURSES_MIN}
            onClick={() => setCourses((c) => Math.max(COURSES_MIN, c - 1))}
            className="stepper-btn"
          >
            <Minus aria-hidden className="size-4" />
          </button>
          <output aria-live="polite" className="min-w-24 text-center whitespace-nowrap">
            <span className="text-lg font-semibold tabular">{courses}</span>{' '}
            <span className="text-body-sm text-muted-foreground">courses</span>
          </output>
          <button
            type="button"
            aria-label="More courses"
            disabled={courses >= COURSES_MAX}
            onClick={() => setCourses((c) => Math.min(COURSES_MAX, c + 1))}
            className="stepper-btn"
          >
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-2">
        {grades.map((g, i) => (
          <li
            key={i}
            className={cn(
              'grade-chip flex h-12 items-center justify-center rounded-md border text-base font-medium tabular',
              g === best && grades.some((x) => x !== best)
                ? 'border-transparent bg-green-tint text-green-ink'
                : 'border-border bg-background text-foreground',
            )}
          >
            {g.toFixed(2)}
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mt-3 text-caption text-muted-foreground">
        <span className="font-medium text-foreground tabular">{avg.toFixed(4)}</span> semester average with equal units.{' '}
        {mixHint(target)}
      </p>
    </div>
  )
}
