import { useEffect, useId, useState, type ReactNode } from 'react'
import { ArrowRight, Calculator as CalcIcon, Compass } from '@phosphor-icons/react'
import oblePhoto from '@/assets/images/up cebu with oble.jpg'
import { HeroSunflower } from '@/components/ascii'
import { SablayLine } from '@/components/SablayLine'
import { Term, GLOSSARY } from '@/components/Term'
import { Wordmark } from '@/components/Wordmark'
import { Badge } from '@/components/ui/badge'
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

const SLIDER = { min: 1, max: 3 }
/** Where a value sits under the slider: its 16px thumb stops half its width short of each end. */
const underSlider = (v: number) => {
  const share = (v - SLIDER.min) / (SLIDER.max - SLIDER.min)
  return `calc(8px + (100% - 16px) * ${share})`
}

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
      {/* Hero: two clear paths on the left, live interactive UP target stage on the right */}
      <section className="hero-glow relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pb-24">
        <div>
          <h1 className="max-w-[15ch] text-[2.375rem] leading-[1.05] tracking-[-0.035em] sm:text-[3.5rem] lg:text-[4rem]">
            Know your GWA. Plan your laude.
          </h1>
          <p className="mt-5 max-w-[46ch] text-lead text-muted-foreground">
            Compute your UP semester GWA right away, or map the exact grades you need each semester for Latin honors.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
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

        <Reveal index={1}>
          <HeroTargetStage />
        </Reveal>
      </section>

      {/* Two tools, grounded with real UP Cebu campus photography */}
      <section aria-labelledby="tools-title" className="border-y border-border bg-surface-alt">
        <SablayLine />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14">
            <div>
              <Reveal>
                <h2 id="tools-title" className="max-w-[20ch] text-[2rem] leading-[1.1] sm:text-[2.5rem]">
                  Two tools built on the same UP rules
                </h2>
                <p className="mt-3 max-w-[54ch] text-body-sm text-muted-foreground">
                  Everything runs locally in your browser. No sign-up, no uploads, and your grades never leave your device.
                </p>
              </Reveal>

              <div className="mt-8 divide-y divide-border border-y border-border">
                <Reveal index={0} className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <Compass aria-hidden className="size-5 text-up-maroon" />
                      <h3 className="text-xl">Latin honors roadmap</h3>
                    </div>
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
                    <div className="flex items-center gap-2.5">
                      <CalcIcon aria-hidden className="size-5 text-up-green" />
                      <h3 className="text-xl">Standalone grade calculator</h3>
                    </div>
                    <p className="mt-2 max-w-[48ch] text-body-sm text-muted-foreground">
                      Just need your semester or cumulative <Term tip={GLOSSARY.GWA}>GWA</Term> fast? Enter courses with zero
                      setup. Auto-skips {/* A comma would otherwise wrap to its own line after a term */}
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
                  </div>
                  <div className="sm:justify-self-end">
                    <Button variant="outline" size="default" asChild>
                      <a href={href('/gwa')}>Open calculator</a>
                    </Button>
                  </div>
                </Reveal>
              </div>
            </div>

            <Reveal index={2}>
              <figure className="overflow-hidden rounded-xl bg-background p-2">
                <img
                  src={oblePhoto}
                  alt="The Oblation statue in front of the University of the Philippines Cebu campus"
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-[8px] object-cover outline -outline-offset-1 outline-black/10"
                />
                <figcaption className="px-2 pt-3 pb-1 text-caption text-muted-foreground">
                  Built for UP Cebu study plans first, open to every UP constituent unit. Unofficial student project.
                </figcaption>
              </figure>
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

      {/* Closing band */}
      <section aria-labelledby="cta" className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="grid gap-8 border-t border-border py-16 md:grid-cols-[1fr_auto] md:items-end md:gap-16 md:py-24">
          <div>
            <Wordmark size="sm" animate={false} />
            <h2 id="cta" className="mt-8 max-w-[18ch] text-[2.25rem] leading-[1.08] tracking-[-0.035em] sm:text-[3.25rem]">
              See what your next semester needs.
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:pb-1">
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

/**
 * Interactive hero product stage: slide any target semester GWA and see the real UP grade mix that
 * hits it, backed by the same exampleGrades() and mixHint() functions used in the calculator.
 */
function HeroTargetStage() {
  const id = useId()
  const [target, setTarget] = useState(1.41)
  const grades = exampleGrades(target) ?? []
  const best = Math.min(...grades)
  const avg = grades.reduce((a, b) => a + b, 0) / (grades.length || 1)
  const tier = tierForGwa(target)

  return (
    <div className="rounded-xl border border-border bg-surface-alt p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="meta-label">
          Try a target semester GWA
        </label>
        {tier ? (
          <Badge tone={TIER_TONE[tier.id]}>{tier.short} range</Badge>
        ) : (
          <Badge tone="outline">Above honors cutoff</Badge>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <output htmlFor={id} className="font-display text-[3rem] leading-none text-up-maroon tabular sm:text-[4rem]">
          {target.toFixed(2)}
        </output>
        <span className="text-body-sm text-muted-foreground">or better per semester</span>
      </div>

      <input
        id={id}
        type="range"
        min={SLIDER.min}
        max={SLIDER.max}
        step={0.01}
        value={target}
        aria-valuetext={`${target.toFixed(2)}, ${tier ? `${tier.name} range` : 'above Latin honors range'}`}
        onChange={(e) => setTarget(Number(e.target.value))}
        className="target-range mt-4 w-full"
      />
      <div aria-hidden className="relative h-5 text-caption text-muted-foreground tabular">
        <span className="absolute left-0">
          1.00<span className="max-sm:hidden"> (best)</span>
        </span>
        {rules.latinHonors.slice(1).map((t) => (
          <span key={t.id} className="absolute -translate-x-1/2" style={{ left: underSlider(t.maxGwa) }}>
            {t.maxGwa.toFixed(2)}
          </span>
        ))}
        <span className="absolute right-0">3.00</span>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <p className="meta-label">One 6-course semester that meets it</p>
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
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
          <span className="font-medium text-foreground tabular">{avg.toFixed(4)}</span> semester average. {mixHint(target)}
        </p>
      </div>
    </div>
  )
}
