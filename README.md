# BELaude

**Be loud. Be a laude.**

Compute your University of the Philippines GWA right away, or map the exact semester GWAs you need to graduate Summa, Magna, or Cum laude.

**Live site: [belaude.vercel.app](https://belaude.vercel.app/)**

- **Two tools, one UP rule engine.** Use the **Grade calculator** (`#/gwa`) for instant single-semester or cumulative GWA, or **Check my standing** (`#/calculator`) for a semester-by-semester Latin honors roadmap.
- **Built for UP standards.** 15 UP Cebu study plans are preloaded (with custom units for any UP campus), plus support for T2 transferees (75% residency rule), shiftees and T1 transferees (CWA), irregular/delayed students, failed (`5.00`) and retaken courses, conditional (`4.00`) removal, and underload exceptions (Revised UP Code Art. 410–414).
- **Private.** No sign-up, no server, no uploads. Everything runs locally in your browser.
- **Unofficial.** Made by a UP student. Final honors are determined by the University Registrar.

## Tech stack

<p>
  <a href="https://react.dev"><img src="https://skillicons.dev/icons?i=react" alt="React" height="48" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://skillicons.dev/icons?i=ts" alt="TypeScript" height="48" /></a>
  <a href="https://vite.dev"><img src="https://skillicons.dev/icons?i=vite" alt="Vite" height="48" /></a>
  <a href="https://tailwindcss.com"><img src="https://skillicons.dev/icons?i=tailwind" alt="Tailwind CSS" height="48" /></a>
  <a href="https://vercel.com"><img src="https://skillicons.dev/icons?i=vercel" alt="Vercel" height="48" /></a>
  <a href="https://www.python.org"><img src="https://skillicons.dev/icons?i=py" alt="Python" height="48" /></a>
</p>

| What | Used for |
| --- | --- |
| React 19 + TypeScript 5.9 | Application UI |
| Vite 8 | Dev server and static build |
| Tailwind CSS 4 | Styling and UP editorial design tokens |
| Radix UI, Phosphor Icons | Tabs, popovers, dialogs, icons |
| Vitest | Unit tests for GWA/CWA math, UP policy edge cases, and program data |
| Web3Forms | In-app reports and feedback (never includes grades) |
| Vercel | Static site hosting |
| Python + Pillow | Scripts that build the Braille dot art |

## What it does

- **Standalone Grade Calculator (`#/gwa`):** Enter courses for one or more semesters (or combine a known semester GWA with new courses). Automatically excludes PE, HK, PATHFit, NSTP (CWTS/ROTC/LTS), Residency, DRP, and qualitative grades; handles INC expected grades, 4.00 removal, thesis S grades, and UP Cebu University/College Scholar standing.
- **Latin Honors Roadmap (`#/calculator`):** Pick your UP Cebu program (or custom units), enrollment path (Regular, T2 Transferee, Shiftee/T1, Irregular/Retaker), batch year, and grades (a semester GWA, or a grade for each course already listed from your study plan) to see per-semester targets, what-if plans, academic-style figures (including a projection envelope and `3u/4u/5u` marginal course sensitivity matrix), a shareable 1200×630 roadmap card (no name or grades), and `.json` / `.doc` / print-to-PDF exports.
- **Transcript Check:** Graduates can verify BELaude's computed 4-decimal GWA against their official Transcript of Records.

## Run it locally

Requires [Node.js](https://nodejs.org) 22 or newer and Git.

```bash
git clone https://github.com/Llenoxinn/BELaude.git
cd BELaude
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

### Optional: enable in-app reports

The "Report an error" and "Send feedback" dialogs send through [Web3Forms](https://web3forms.com). Without a key the app works normally, and those dialogs state that reports are disabled.

1. Get a free access key at `web3forms.com`.
2. Copy `.env.example` to `.env.local` and set:
   ```
   VITE_WEB3FORMS_KEY=your-access-key
   ```
3. Restart `npm run dev`.

`.env.local` is gitignored so keys stay out of the repo.

## Scripts

```bash
npm run dev        # local dev server
npm test           # GWA math, UP rules, results, and program data tests
npm run typecheck  # TypeScript check
npm run build      # typecheck + static production build in dist/
npm run preview    # serve dist/ locally
```

## Deploy

Import the repository on Vercel. It detects Vite, builds with `npm run build`, and serves `dist/`. Add `VITE_WEB3FORMS_KEY` under **Settings → Environment Variables** and redeploy. Because BELaude uses hash routing (`#/gwa`, `#/calculator`), any static host works.

## Where things live

- `src/lib/gwa.ts`: core GWA/CWA math (required average, per-semester targets, failed/retaken units, scenarios, semestral standing).
- `src/lib/rules.ts` & `src/data/rules.json`: UP cutoffs, excluded patterns (PE/HK/PATHFit/NSTP), residency thresholds, and grade classification.
- `src/lib/results.ts`: roadmap builder, T2 75% residency check, Art. 414 underload exemptions, and curriculum/GWA unit tallies.
- `src/pages/GradeCalculator.tsx`: standalone UP GWA / Grade Calculator (`#/gwa`).
- `src/pages/Calculator.tsx` & `src/components/calculator/`: 4-step Latin honors roadmap (`#/calculator`).
- `src/data/programs/ucebu.json`: 15 UP Cebu study plans extracted from `prospectus/`.
- `docs/up-rules-research.md`: primary-source UP System & UP Cebu policy notes behind the rules engine.
- `docs/specs/`: feature specifications and task checklists.
- `docs/plan.md`, `docs/design.md`, `docs/ai-declaration.md`: product plan, visual tokens, and AI disclosure.

## Add a program or campus

1. Put the official study plan PDF in `prospectus/`.
2. Add the program to `src/data/programs/ucebu.json`, or copy `_template.json` for a new campus (list each semester's academic units and its courses, excluding PE/PATHFit and NSTP; the course units must add up to the semester's).
3. Add its total to `tests/programs.test.ts` and run `npm test`.

See [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) for branch, commit, and pull request workflow guidelines.
