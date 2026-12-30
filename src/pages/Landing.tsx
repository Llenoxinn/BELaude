import { RollingNumber } from '@/components/RollingNumber'
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Minus, Plus } from '@phosphor-icons/react'
import { HeroSunflower } from '@/components/ascii'
import { Term, GLOSSARY } from '@/components/Term'
import { Button } from '@/components/ui/button'
import { mixHint } from '@/lib/copy'
import { exampleGrades, tierForGwa } from '@/lib/gwa'
import { Ambient, Reveal } from '@/lib/motion'
import { href } from '@/lib/router'
import { rules } from '@/lib/rules'
import { cn } from '@/lib/utils'

const RANGES = rules.latinHonors.map((t, i, all) => ({
  tier: t.name,
  range: `${(i === 0 ? 1 : all[i - 1].maxGwa + 0.0001).toFixed(4)} to ${t.maxGwa.toFixed(4)}`,
}))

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
      {/* Hero: the subject is the picture. The three honor ceilings, set as large as a textbook cover's title */}
      <section className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col justify-center overflow-hidden py-14 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 text-center sm:px-6">
          <h1 className="mx-auto max-w-[21ch] text-[2.5rem] leading-[1.06] sm:text-[3.5rem] lg:text-[4.25rem]">
            Find out the grades you need for Latin honors.
          </h1>
          <p className="mx-auto mt-5 max-w-[40ch] text-lead text-muted-foreground">
            Compute your UP GWA, then see the semester average each honor needs.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button variant="accent" size="lg" className="cta-pulse group w-full sm:w-auto" asChild>
              <a href={href('/calculator')}>
                Check my standing
                <ArrowRight aria-hidden className="cta-arrow size-4" />
              </a>
            </Button>
            <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
              <a href={href('/gwa')}>Calculate my GWA</a>
            </Button>
          </div>
        </div>
        <HeroCeilings />
      </section>

      {/* The target instrument: one wide engraved scale, no card */}
      <section id="try" aria-labelledby="try-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <Reveal>
          <TargetStage />
        </Reveal>
      </section>

      {/* Two tools as a facing-page spread: an example reading over each, a rule down the middle */}
      <section aria-labelledby="tools-title" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <Reveal className="text-center">
            <h2 id="tools-title" className="mx-auto max-w-[24ch] text-[2rem] leading-[1.1] sm:text-[2.5rem]">
              Two tools built on the same UP rules
            </h2>
            <p className="mx-auto mt-3 max-w-[62ch] text-body-sm text-muted-foreground">
              Everything runs locally in your browser. No sign-up, no uploads, and your grades never leave your device. Built
              for UP Cebu study plans first, open to every UP constituent unit. An unofficial student project, not affiliated
              with the University of the Philippines.
            </p>
          </Reveal>

          <div className="mt-12 grid divide-y divide-border border-t border-border md:grid-cols-2 md:divide-x md:divide-y-0">
            <Reveal index={0} className="flex flex-col py-10 md:pr-12">
              <p className="text-[3.5rem] leading-none font-semibold tracking-[-0.04em] tabular">1.41</p>
              <p className="mt-2 text-caption text-muted-foreground">Example: the semester GWA still needed for Magna</p>
              <h3 className="mt-8 font-serif text-[1.75rem] leading-tight font-normal">Latin honors roadmap</h3>
              <p className="mt-2 max-w-[48ch] text-body-sm text-muted-foreground">
                Preloaded with 15 UP Cebu study plans (plus custom units for any UP campus). Shows the exact GWA you need per
                remaining semester, what-if plans, scenarios, and a shareable card.
              </p>
              <div className="mt-auto pt-6">
                <Button variant="default" size="default" className="group" asChild>
                  <a href={href('/calculator')}>
                    Open roadmap
                    <ArrowRight aria-hidden className="cta-arrow size-4" />
                  </a>
                </Button>
              </div>
            </Reveal>

            <Reveal index={1} className="flex flex-col py-10 md:pl-12">
              <p className="text-[3.5rem] leading-none font-semibold tracking-[-0.04em] tabular">1.3750</p>
              <p className="mt-2 text-caption text-muted-foreground">Example: a semester GWA, PE and NSTP left out</p>
              <h3 className="mt-8 font-serif text-[1.75rem] leading-tight font-normal">Standalone grade calculator</h3>
              <p className="mt-2 max-w-[48ch] text-body-sm text-muted-foreground">
                Just need your semester or cumulative <Term tip={GLOSSARY.GWA}>GWA</Term> fast? Enter courses with zero setup.
                Auto-skips{' '}
                {/* nowrap: a comma would otherwise wrap to its own line after a term */}
                <span className="whitespace-nowrap">
                  <Term tip={GLOSSARY.PE}>PE</Term>,
                </span>{' '}
                <span className="whitespace-nowrap">
                  <Term tip={GLOSSARY.NSTP}>NSTP</Term>,
                </span>{' '}
                and{' '}
                <span className="whitespace-nowrap">
                  <Term tip={GLOSSARY.DRP}>DRP</Term>,
                </span>{' '}
                and checks University and College Scholar standing.
              </p>
              <div className="mt-auto pt-6">
                <Button variant="outline" size="default" asChild>
                  <a href={href('/gwa')}>Open calculator</a>
                </Button>
              </div>
            </Reveal>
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

      {/* The developer's note, set like a letter: the dot-art sunflower over it */}
      <section aria-labelledby="note-title" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="border-t border-border py-16 text-center md:py-24">
          <Ambient className="note-art mx-auto w-fit">
            <HeroSunflower />
          </Ambient>
          <Reveal>
            <h2 id="note-title" className="mt-8 text-[2rem] leading-[1.1] sm:text-[2.25rem]">
              A note from the developer
            </h2>
            <div className="mx-auto mt-5 max-w-[58ch] space-y-4 text-lead text-muted-foreground">
              <p>
                BELaude is a small side project. It does the arithmetic behind Latin honors, but it doesn’t claim that a GWA
                measures your education, or that honors are the point of being in UP.
              </p>
              <p>
                Learn because you want to understand, not just for the number. Don’t trade your health, your sleep or the people
                you care about for a cutoff. No laude is worth that.
              </p>
              <p className="text-foreground">
                And if you do graduate with one, it doesn’t put you above anyone. It’s one more reason to serve the people.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Closing band: a pale sage panel, the page's one tint */}
      <section aria-labelledby="cta" className="bg-surface-alt">
        <Reveal className="relative mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 md:py-28">
          <h2 id="cta" className="mx-auto max-w-[18ch] text-[2.25rem] leading-[1.08] sm:text-[3.25rem]">
            See what your next semester needs.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button variant="accent" size="lg" className="group w-full sm:w-auto" asChild>
              <a href={href('/calculator')}>
                Check my standing
                <ArrowRight aria-hidden className="cta-arrow size-4" />
              </a>
            </Button>
            <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
              <a href={href('/gwa')}>Calculate my GWA</a>
            </Button>
          </div>
        </Reveal>
      </section>
    </main>
  )
}

function Faq() {
  const [scholar, collegeScholar] = rules.semestralStanding.tiers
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
          In UP Cebu, University Scholar (President’s List) requires a regular-semester GWA of {scholar.maxGwa.toFixed(4)} or better, and College
          Scholar (Dean’s List) requires {collegeScholar.maxGwa.toFixed(4)} or better, with a regular load (normally {rules.regularLoadUnits} units), no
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
    <section id="faq" aria-labelledby="faq-title" className="mx-auto max-w-3xl px-4 py-16 sm:px-6 md:py-24">
      <Reveal className="text-center">
        <h2 id="faq-title" className="text-[2rem] leading-[1.1] sm:text-[2.25rem]">
          Questions students ask
        </h2>
      </Reveal>
      <div className="faq mt-10 border-t border-border">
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
    </section>
  )
}

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string
  title: string
  intro?: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="grid gap-8 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-24">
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

const TIER_INK: Record<string, string> = { summa: 'bg-gold-ink', magna: 'bg-green-ink', cum: 'bg-maroon-ink' }
const TICKS = Array.from({ length: Math.round((STAGE_MAX - STAGE_MIN) / 0.05) + 1 }, (_, i) => +(STAGE_MIN + i * 0.05).toFixed(2))

/**
 * Interactive product stage, laid out as an instrument: a big reading, an engraved scale across the
 * page, and a report-card strip of one grade mix that meets the target. Backed by the same
 * exampleGrades() and mixHint() used in the calculator.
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
  const fill = `linear-gradient(90deg, var(--ink) ${at}%, rgb(31 42 36 / 0.14) ${at}%)`
  // The thumb's centre runs 12px in from each end of the input, so the scale uses the same inset
  const pos = (p: number) => `calc(12px + (100% - 24px) * ${p / 100})`

  return (
    <div className="text-center">
      <h2 id="try-title" className="text-[2rem] leading-[1.1] sm:text-[2.5rem]">
        <label htmlFor={id}>Pick a target semester GWA</label>
      </h2>

      <output htmlFor={id} className="mt-6 block text-[5rem] leading-none font-semibold tracking-[-0.05em] tabular sm:text-[7.5rem]">
        <RollingNumber value={target.toFixed(2)} />
      </output>
      <p className="mt-3 text-body-sm text-muted-foreground">
        or better per semester,{' '}
        <span className="font-medium text-foreground">{tier ? `in the ${tier.name} range` : 'above the Latin honors range'}</span>
      </p>

      {/* The scale: honor names over their stretch, ruled ticks every 0.05, labels every 0.25 */}
      <div className="relative mx-auto mt-10 max-w-5xl text-left">
        <div aria-hidden className="relative h-8">
          {bands.map((z) => (
            <div
              key={z.id}
              className="absolute bottom-0 flex flex-col items-center"
              style={{ left: pos(z.from), width: `calc((100% - 24px) * ${(z.to - z.from) / 100})` }}
            >
              <span
                className={cn(
                  'text-caption whitespace-nowrap transition-colors duration-150',
                  // On the narrowest phones the three names would touch, so only the current one shows
                  tier?.id === z.id ? 'font-medium text-foreground' : 'text-muted-foreground max-[22.4rem]:invisible',
                )}
              >
                {z.short}
              </span>
              <span className={cn('mt-1 h-0.5 w-full', TIER_INK[z.id], tier?.id === z.id ? 'opacity-100' : 'opacity-35')} />
            </div>
          ))}
        </div>
        <div className="relative">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-6 -translate-y-1/2">
            {TICKS.map((g) => {
              const major = Math.round(g * 100) % 25 === 0
              return (
                <span
                  key={g}
                  className={cn('absolute top-1/2 w-px -translate-y-1/2 bg-ink', major ? 'h-6 opacity-60' : 'h-2.5 opacity-30')}
                  style={{ left: pos(pct(g)) }}
                />
              )
            })}
          </div>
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
        </div>
        <div aria-hidden className="relative h-5 text-caption text-muted-foreground tabular">
          {TICKS.filter((g) => Math.round(g * 100) % 25 === 0).map((g) => (
            <span key={g} className="absolute -translate-x-1/2" style={{ left: pos(pct(g)) }}>
              {g.toFixed(2)}
            </span>
          ))}
        </div>
      </div>

      {/* One semester that meets it, as a report-card strip; the course count is set inside the sentence */}
      <div className="mx-auto mt-14 max-w-3xl">
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-lead" id={`${id}-courses`}>
          <span>One</span>
          <span role="group" aria-label="Number of courses" className="inline-flex items-center rounded-full border border-border bg-surface p-0.5">
            <button
              type="button"
              aria-label="Fewer courses"
              disabled={courses <= COURSES_MIN}
              onClick={() => setCourses((c) => Math.max(COURSES_MIN, c - 1))}
              className="stepper-btn"
            >
              <Minus aria-hidden className="size-4" />
            </button>
            <output aria-live="polite" className="min-w-8 text-center font-semibold tabular">
              {courses}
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
          </span>
          <span>course semester that meets it</span>
        </p>
        <ul className="mt-6 flex overflow-hidden rounded-lg border border-ink/25 bg-surface">
          {grades.map((g, i) => (
            <li
              key={i}
              className={cn(
                'grade-chip flex h-16 flex-1 items-center justify-center border-l border-ink/15 text-base font-medium tabular first:border-l-0 sm:text-xl',
                courses > 8 && 'max-sm:text-label',
                g === best && grades.some((x) => x !== best) ? 'bg-green-tint text-green-ink' : 'text-foreground',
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
    </div>
  )
}

const CEILING_INK: Record<string, string> = { summa: 'text-gold-ink', magna: 'text-green-ink', cum: 'text-maroon-ink' }

/** The three final-GWA ceilings from rules.json, rolling up from 0.00 once on load. */
function HeroCeilings() {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 250)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="mx-auto mt-14 w-full max-w-6xl px-4 sm:mt-20 sm:px-6">
      <dl className="roll-slow grid grid-cols-3 border-t border-border-strong text-center">
        {rules.latinHonors.map((t, i) => (
          <div key={t.id} className="border-border-strong pt-3 not-first:border-l sm:pt-4">
            <dt className="text-caption text-muted-foreground sm:text-body-sm">
              <span className="sm:hidden">{t.short}</span>
              <span className="max-sm:hidden">{t.name}</span>
            </dt>
            <dd
              className={cn('mt-1 text-[clamp(2.5rem,11.5vw,11rem)] leading-none font-semibold tracking-[-0.05em] tabular', CEILING_INK[t.id])}
              style={{ '--roll-delay': `${i * 140}ms` } as CSSProperties}
            >
              {/* Screen readers get the real ceiling at once; the count-up is visual only */}
              <span className="sr-only">{t.maxGwa.toFixed(2)}</span>
              <span aria-hidden>
                <RollingNumber value={shown ? t.maxGwa.toFixed(2) : '0.00'} />
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-center text-caption text-muted-foreground">Final GWA ceilings. In UP, a lower GWA is better.</p>
    </div>
  )
}
