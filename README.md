<div align="center">

<img src="public/favicon.svg" alt="BELaude logo: a sunflower" width="96" height="96" />

# BELaude

A GWA calculator and Latin honors planner for UP students.

[**Open BELaude**](https://belaude.vercel.app) · [Report a problem](https://github.com/Llenoxinn/BELaude/issues/new/choose)

[![CI](https://github.com/Llenoxinn/BELaude/actions/workflows/ci.yml/badge.svg)](https://github.com/Llenoxinn/BELaude/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-8b1335)](LICENSE)

</div>

BELaude tells you your GWA, then works out the grades you still need to graduate with honors. It runs in your browser, needs no account, and never uploads your grades.

> [!IMPORTANT]
> BELaude is an unofficial student project. The University Registrar decides final honors.

## What it does

**Grade calculator.** Enter your courses, or a semester GWA you already know. PE and NSTP are left out, and INC, 4.00 removals, failed courses and retakes are handled. You can save the result as a card.

**Excel and screenshot import.** Import an .xlsx file, or screenshots of your grades, to fill them in. There is no required layout: BELaude finds your courses and grades, and fills missing units, semesters and program from its study plans. Files and pictures are read in your browser and never uploaded.

**Check my standing.** Pick your program and batch, add your grades so far, and see the GWA you need each semester for Summa, Magna or Cum laude. It covers regular students, transferees, shiftees and irregular students, and warns you about underloads and semesters with more units than UP normally allows.

**Cards.** Save your GWA or your roadmap as an image to post or print: four sizes, four colors, as PNG, JPG or PDF. Your name, course grades and past GWAs stay off unless you add them.

BELaude has 15 UP Cebu study plans built in. Students from other campuses can enter their own unit totals.

<p align="center">
  <img src="docs/images/grade-cards.jpg" alt="Four sample grade cards in white, green, maroon and yellow, each showing a semester GWA of 1.3000" width="720" />
</p>

## The math

```
GWA needed = (cutoff × total units − grade points so far) ÷ units left
```

| Honor | Final GWA |
|---|---|
| Summa cum laude | 1.2000 or better |
| Magna cum laude | 1.4500 or better |
| Cum laude | 1.7500 or better |

GWAs are compared at four decimals and never rounded in your favor: 1.4501 is Cum laude, not Magna. The [rules check](docs/up-rules-verification.md) lists the UP source for each rule and what is still unconfirmed.

## Run it locally

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/Llenoxinn/BELaude.git
cd BELaude
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | Purpose |
|---|---|
| `npm test` | Run the tests |
| `npm run typecheck` | Check types |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Serve that build |

**Feedback form (optional).** It sends through [Web3Forms](https://web3forms.com). Copy `.env.example` to `.env.local` and set `VITE_WEB3FORMS_KEY`. Everything else works without it.

**Deploying.** Import the repository on [Vercel](https://vercel.com) and add the same key under Environment Variables. The key is read at build time, so redeploy after changing it. Any static host works, but the security headers in `vercel.json` apply only on Vercel.

## Find your way around

| Path | Contents |
|---|---|
| `src/lib/` | GWA math, UP rules, results and exports |
| `src/data/rules.json` | Cutoffs, load limits and excluded courses |
| `src/data/programs/` | Study plans |
| `src/pages/`, `src/components/` | The interface |
| `tests/` | Tests for the math, rules and data |
| `prospectus/` | Official study plan PDFs the data is checked against |

Built with React 19, TypeScript, Vite 8 and Tailwind CSS 4.

## Contributing

Corrections to study plans and UP rules help the most. To add a program:

1. Put its official study plan PDF in `prospectus/`.
2. Add it to `src/data/programs/ucebu.json`. For another campus, start from `_template.json`.
3. Add its total units to `tests/programs.test.ts` and run `npm test`.

[CONTRIBUTING.md](.github/CONTRIBUTING.md) covers branches, commits and pull requests.

## License

The code is [MIT](LICENSE). Fonts, images and study plans are credited in [CREDITS.md](CREDITS.md).

Made by [Llenoxinn](https://github.com/Llenoxinn), a UP student. Not affiliated with or endorsed by the University of the Philippines.
