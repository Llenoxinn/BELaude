<div align="center">

<img src="public/favicon.svg" alt="BELaude logo: an engraved sunflower" width="96" height="96" />

# BELaude

**Be loud. Be a laude.**

Compute your UP GWA in seconds, or map the exact semester GWA you need to graduate Summa, Magna, or Cum laude.

[**Open BELaude**](https://belaude.vercel.app) · [Report a problem](https://github.com/Llenoxinn/BELaude/issues/new/choose) · [How the rules were checked](docs/up-rules-verification.md)

[![Live site](https://img.shields.io/badge/live-belaude.vercel.app-00573f)](https://belaude.vercel.app)
[![CI](https://github.com/Llenoxinn/BELaude/actions/workflows/ci.yml/badge.svg)](https://github.com/Llenoxinn/BELaude/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-8b1335)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-informational)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-informational)
![Vite 8](https://img.shields.io/badge/Vite-8-informational)

</div>

---

## Two tools, one UP rule engine

| | **Grade calculator** (`#/gwa`) | **Check my standing** (`#/calculator`) |
|---|---|---|
| Answers | "What is my GWA?" | "What do I need next to be a laude?" |
| You enter | Courses, units and grades | Program, batch year and grades so far |
| You get | Semester and cumulative GWA to 4 decimals, scholar standing | Target GWA for every remaining semester, scenarios, a shareable roadmap card |
| Setup | None | About a minute |

## Features

- **Transcript check.** Graduates can check BELaude's 4-decimal GWA against their official Transcript of Records.
- **Figures and exports.** A projection envelope, a `3u/4u/5u` course sensitivity matrix, a shareable 1200×630 roadmap card (no name or grades), and `.json`, `.doc` and print-to-PDF exports.

- **Grade cards.** Save a semester as a Story, Post, Square or 6 × 4 in postcard, in four colors, as PNG, JPG or PDF. Drawn on the device; name and course grades are off by default.
- **UP rules built in.** NSTP, PE, HK, PATHFit and Residency are left out of the GWA automatically, and so are DRP and qualitative grades. INC can take an expected grade, and thesis S grades resolve at the final grade.
- **15 UP Cebu study plans preloaded**, plus custom units for any UP campus.
- **Real student paths.** Regular, T2 transferee (75% residency check), shiftee or T1 transferee (CWA guidance), and irregular or delayed students, including failed (5.00) and retaken courses, 4.00 removal, and underload exceptions.
- **Honest results.** It never rounds in your favour, labels assumptions, and stays kind when a tier is out of reach.
- **Private by design.** No account, no server, no uploads. Your grades stay in your browser (`localStorage`), with JSON backup and restore.
- **Accessible.** Keyboard and screen-reader friendly, 44 px touch targets, WCAG AA contrast, and a Reduce motion switch.

> [!IMPORTANT]
> BELaude is an unofficial student project. Final honors are determined by the University Registrar.

## Quick start

Requires [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/Llenoxinn/BELaude.git
cd BELaude
npm install
npm run dev        # serves on http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm test` | GWA math, UP rules, results and program data tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Typecheck and static production build in `dist/` |
| `npm run preview` | Serve `dist/` locally |

<details>
<summary><b>Optional: enable in-app reports</b></summary>

The "Report an error" and "Send feedback" dialogs send through [Web3Forms](https://web3forms.com). Without a key the app still works, and those dialogs say that reports are off.

1. Get a free access key at web3forms.com.
2. Copy `.env.example` to `.env.local` and set `VITE_WEB3FORMS_KEY=your-access-key`.
3. Restart `npm run dev`.

Reports never include grades.
</details>

<details>
<summary><b>Deploy</b></summary>

Import the repository on [Vercel](https://vercel.com). It detects Vite, builds with `npm run build`, and serves `dist/`. Add `VITE_WEB3FORMS_KEY` under **Settings → Environment Variables**. BELaude uses hash routing (`#/gwa`, `#/calculator`), so any static host works.
</details>

## How it works

The heart of the roadmap is one formula. With `T` total GWA units, `P` grade points so far and `R` units left:

```
required average = (cutoff × T − P) ÷ R
```

Targets are rounded down toward the better grade (1.4167 shows as 1.41), so hitting the number shown always keeps the tier. Honors are compared at 4 decimals, so 1.4501 is Cum laude, not Magna.

| Honor | GWA |
|---|---|
| Summa cum laude | 1.2000 or better |
| Magna cum laude | 1.4500 or better |
| Cum laude | 1.7500 or better |

Each rule is traced to the UP Cebu Student Handbook, the UP Cebu Registrar's notes, or the Revised UP Code in [`docs/up-rules-verification.md`](docs/up-rules-verification.md), which also flags what is still unconfirmed.

## Project structure

```
src/
  lib/gwa.ts              GWA and CWA math, targets, scenarios, semester standing
  lib/rules.ts            grade classification and course exclusions
  lib/results.ts          roadmap builder, residency and underload checks
  data/rules.json         cutoffs and exclusion rules (edit rules here, not in the UI)
  data/programs/          UP Cebu study plans (JSON)
  pages/                  Landing, GradeCalculator (#/gwa), Calculator (#/calculator)
  components/calculator/  the 4-step roadmap
tests/                    Vitest suites
prospectus/               official study plan PDFs the data is checked against
docs/                     plan, design, UP rules research and verification
```

## Contributing

Corrections to study plans and rules are the most valuable help.

1. Put the official study plan PDF in `prospectus/`.
2. Add the program to `src/data/programs/ucebu.json`, or copy `_template.json` for a new campus (list each semester's academic units and its courses, excluding PE/PATHFit and NSTP; the course units must add up to the semester's).
3. Add its total to `tests/programs.test.ts` and run `npm test`.

See [CONTRIBUTING.md](.github/CONTRIBUTING.md) for branches, commits and pull requests.

## Credits and license

Code is [MIT](LICENSE). Fonts (Geist, Young Serif, Noto Sans Symbols 2) are SIL OFL 1.1. Study plans belong to the University of the Philippines. Full attributions are in [CREDITS.md](CREDITS.md).

Made by [Llenoxinn](https://github.com/Llenoxinn), a UP student. Not affiliated with or endorsed by the University of the Philippines.
