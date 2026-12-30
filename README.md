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
| You get | Semester and cumulative GWA to 4 decimals, scholar standing, a grade card to share | Target GWA for every remaining semester, scenarios, a roadmap card |
| Setup | None | About a minute |

## Features

### Grade calculator

- Enter each course, or type a semester GWA you already know. Add as many semesters and midyear terms as you need.
- NSTP, PE, HK, PATHFit and Residency are left out of the GWA, and so are DRP and qualitative grades. An INC can take an expected grade, and a thesis S resolves at the final grade.
- Impossible entries, such as 300 units or a GWA of 9, show an error and are not counted.
- **Make a card** turns a semester, or all of them, into an image. Choose Story, Post, Square or a 6 × 4 in postcard, one of four colors, and PNG, JPG or PDF. Name, message and course grades are off until you add them.

<p align="center">
  <img src="docs/images/grade-cards.jpg" alt="Four sample grade cards in paper, green, maroon and sunflower yellow, each showing a semester GWA of 1.3000 and an engraved sunflower" width="760" />
</p>

### Check my standing

- 15 UP Cebu study plans with their courses already listed, or your own unit totals for any UP campus.
- Regular students, T2 transferees (75% residency check), shiftees and T1 transferees (CWA guidance), and irregular or delayed students. Failed and retaken courses, 4.00 removal and excused underloads are handled.
- Try a GWA for a future semester and see where you would graduate.
- Warnings when a semester is an underload, or when the plan needs more units than UP normally allows (21 in a semester, 9 in midyear, or the program's own load if higher).
- Charts, a course sensitivity table, a roadmap card without your name or grades, and `.json`, `.doc` and print-to-PDF exports.
- Graduates can check BELaude's GWA against their Transcript of Records.

### Everywhere

- Your grades stay in your browser (`localStorage`). There is no account and no grade upload. Roadmap data can be backed up to a JSON file and restored.
- GWAs are never rounded in your favor, and assumptions are labeled.
- Built for phones first, with 44 px touch targets, keyboard and screen-reader support, WCAG AA contrast and a Reduce motion switch.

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

Import the repository on [Vercel](https://vercel.com). It detects Vite, builds with `npm run build`, and serves `dist/`. Add `VITE_WEB3FORMS_KEY` under **Settings → Environment Variables**. BELaude uses hash routing (`#/gwa`, `#/calculator`), so any static host works. The security headers in `vercel.json` only apply on Vercel; set the same ones on another host.

The key is read at build time, so redeploy after changing it.
</details>

<details>
<summary><b>Announce a new release</b></summary>

The What's new dialog appears once per device. For the next release, edit the text in `src/components/WhatsNew.tsx` and change `RELEASE` so it shows again.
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

Each rule is traced to the UP Cebu Student Handbook, the UP Cebu Registrar's notes, or the Revised UP Code in [`docs/up-rules-verification.md`](docs/up-rules-verification.md), which also flags what is still unconfirmed. The maximum load rule (Art. 340–341) is in [`docs/up-rules-research.md`](docs/up-rules-research.md).

## Project structure

```
src/
  lib/gwa.ts              GWA and CWA math, targets, scenarios, semester standing
  lib/rules.ts            grade classification and course exclusions
  lib/results.ts          roadmap builder, residency, underload and maximum load checks
  lib/quickGwa.ts         grade calculator data and saving
  lib/gradeCard.ts        grade card drawing and PNG, JPG, PDF export
  data/rules.json         cutoffs, load limits and exclusions (edit rules here, not in the UI)
  data/programs/          UP Cebu study plans (JSON)
  pages/                  Landing, GradeCalculator (#/gwa), Calculator (#/calculator)
  components/             shared UI, intro, grade card and What's new dialogs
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
