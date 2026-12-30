# Spec: BELaude v2 — Standalone Grade Calculator, UP Standards Accuracy, and Anti-Slop Revamp

Status: Implemented (awaiting independent review & user sign-off)
Branch: `feat/v2-calculator-and-revamp`
Research basis: [docs/up-rules-research.md](../up-rules-research.md)

## Goal

Upgrade BELaude into a dual-mode, UP-accurate academic tool with a clean editorial landing page:
1. Add a **standalone Grade / GWA Calculator** (`#/gwa`) alongside **Check my standing** (`#/calculator`) for students who just want to compute their semester or cumulative GWA without setting up a full degree roadmap.
2. Fix real calculation and UP-policy bugs uncovered against the Revised UP Code (Art. 410–414) and UP Cebu guidelines: failed/retaken subjects, T2 transferees (75% residency & credited units), S1/S2/T1 shiftees (CWA), irregular/delayed students, terminal & approved underloads, 4.00 removal grades, 199 courses, and midyear/INC semestral standing checks.
3. Revamp the landing page, buttons, visual hierarchy, copy, and accessibility — removing all AI-slop patterns (fake macOS window chrome, eyebrow pills, 3-equal-card generic rows, `<kbd>` misuse, duplicate CTAs, flat/weak action buttons, em-dashes in UI).
4. Bring documentation (`README.md`, `docs/design.md`, `docs/plan.md`, `docs/up-rules-research.md`, `docs/ai-declaration.md`) and repo workflow (`.github/` templates, plus local `AGENTS.md` / `CLAUDE.md` / `docs/devlog.md` via `dex-init`) fully up to date.

---

## Expected Behaviors (Checkable)

### A. Calculation & UP Standards Engine (`src/data/rules.json`, `src/lib/rules.ts`, `src/lib/gwa.ts`, `src/lib/results.ts`, `src/lib/state.ts`)
- [ ] **Failed & retaken courses (`5.00`)**: A `5.00` course counts in `U` (GWA-counted units) and `P` (grade points), does **not** count toward completed curriculum units, and automatically increases the effective final GWA denominator (`T_effective = U + R`) instead of blocking the user in `unitsTally` or `computeResults`. Also supports entering extra/repeated units when in GWA-only mode.
- [ ] **Conditional grade (`4.00`)**: In course mode, selecting `4.00` lets the student mark removal status: `Pending (4.00)`, `Passed removal (3.00)` (replaces `4.00` with `3.00` in GWA), or `Lapsed (5.00)` (counts as `5.00` failed/retake).
- [ ] **Transferees (T2 — outside UP)**: Optional student profile setting in Step 1 (`Regular`, `Transferee from outside UP (T2)`, `Shiftee / UP-to-UP transferee`, `Irregular / delayed / retaking`). T2 students can enter credited units from their previous school; those units reduce UP resident units needed (`T_resident = T_curriculum - creditedUnits`), exclude outside grades from GWA, and trigger a clear **75% UP residency check** (plus 2-year residence reminder) if `T_resident / T_curriculum < 0.75`.
- [ ] **Shiftees (S1/S2) & UP-to-UP Transferees (T1)**: Clear inline guidance on Curriculum Weighted Average (CWA) — enter only UP courses credited to the current curriculum (plus any failed attempts of prescribed courses), and a Registrar/OCS Certification of Subjects Credited checklist reminder.
- [ ] **Underload exceptions (UP Code Art. 414)**:
  - Terminal (graduating) semester with `< 15` units is automatically **exempt** from underload warnings.
  - A semester matching its study plan's prescribed load (`< 15`, e.g., B Sports Science 4th yr 2nd sem = 12 units) is **exempt**.
  - Any light regular semester can be toggled as **"Approved underload / pandemic 12-unit term"** so the student's eligibility checklist reflects their real status.
- [ ] **Semestral standing (UP Cebu Student Handbook)**:
  - Awarded only on **regular semesters** (never Midyear).
  - Requires `>= 15` units (or prescribed load), no failing/conditional grade (`4.00`, `5.00`, `F`, `U`), and **no unremoved `INC`**.
  - Uses UP Cebu's official tiers: **University Scholar (≤ 1.45)** and **College Scholar (≤ 1.75)** (with optional Honor Roll ≤ 2.00 clearly labeled for non-UPC campuses).
- [ ] **Excluded courses**: Adds `PATHFit`, `CWTS`, `ROTC`, `LTS` alongside `PE`, `HK`, `NSTP`, `Residency`.
- [ ] **199 / 299 / 399 courses** *(pending user confirmation)*: Counted in GWA when given a numeric grade (1.00–5.00); excluded only when graded qualitatively (`P/F`, `S/U`).
- [ ] **Unit tests**: Every bug fix and new rule above has unit tests written first in `tests/gwa.test.ts`, `tests/results.test.ts`, and `tests/programs.test.ts`, all passing via `npm test`.

### B. Standalone Grade / GWA Calculator (`#/gwa`)
- [ ] Accessible from the header nav, landing page hero/cards, and footer via `#/gwa` (`Calculate my GWA`), with distinct `document.title` and `aria-current="page"` in `SiteHeader`.
- [ ] Works immediately with zero wizard steps: starts with a clean editable semester table (Course code, Units, Grade, quick-add row, clear/reset, optional multi-semester toggle to compute both **Semester GWA** and **Cumulative GWA**).
- [ ] Automatically applies UP rules: excludes PE/HK/PATHFit/NSTP/CWTS/ROTC/LTS/DRP/P/F/S/U, handles `INC` expected grade, `4.00` removal status, and `5.00` retakes.
- [ ] Shows live **GWA (to 4 decimal places)**, **Total grade points ÷ counted units**, **Semestral standing badge** (University Scholar / College Scholar when eligible on a regular semester), **Latin honors bracket equivalent** (informational), and a one-click **"Plan my Latin honors with these grades →"** bridge into `#/calculator` (or quick copy result).
- [ ] Autosaves separately in `localStorage` (`belaude:quick-gwa:v1`) so quick calculations never overwrite a student's full roadmap in `belaude:v1`.

### C. Landing Page Revamp, UI/UX Polish, Accessibility & AI-Slop Removal
- [ ] **Remove AI-slop tells**:
  - Replace the fake macOS 3-dot window (`RoadmapPreview`) in the hero with an authentic, real-UI interactive stage / live preview (no fake browser chrome).
  - Remove the cliché eyebrow pill (`Badge tone="maroon"` above `<h1>`) and replace redundant 3-equal-card `WHY` rows with varied editorial layout rhythm (following `design-taste-frontend`, `seenry/anti-slop`, `impeccable/craft-floor`).
  - Fix `<kbd>` misuse in `HowItWorks` (use semantic `<span>` step numbers).
  - Remove duplicate CTA intent and repetitive micro-taglines; present **two distinct, clearly separated actions**: primary **"Check my standing"** (`#/calculator`) and secondary **"Calculate my GWA"** (`#/gwa`).
  - Remove all em-dashes (`—`) in UI strings/tables (`ScenarioList`, `SemesterChart`, copy) and audit every visible string for plain, honest UP student voice (no AI hype words, no fake-poetic filler).
  - Preserve the author's heartfelt "A note from the developer (removed 2026-12-30 at the owner’s request)", UP Sablay line, Braille sunflower/campus art, and `NashDialog` Easter egg.
- [ ] **Buttons & Tactile Micro-interactions ("pulse to action" done right)**:
  - Upgrade `Button` variants with unmistakable primary CTA prominence (UP Maroon primary action with directional arrow nudge on hover, tactile `active:scale-[0.96]`, crisp 2px focus-visible ring, minimum 44px touch target).
  - Add a restrained, accessible **one-time / bounded pulse-to-action ring** on the hero primary CTA (runs briefly under 5s per WCAG 2.2.2, pauses/disables completely under `prefers-reduced-motion` and the footer `Reduce motion` toggle, and never loops infinitely).
- [ ] **Accessibility pass**:
  - Active nav indicator (`aria-current="page"`), keyboard-reachable controls, `aria-valuetext` on range sliders, `overscroll-behavior: contain` on dialogs, WCAG AA contrast verified across light surfaces and tints, 320px/390px/1440px responsive verification with zero horizontal overflow.

### D. Documentation & Workflow
- [ ] Update `README.md`, `docs/plan.md`, `docs/design.md`, and `docs/ai-declaration.md` to match v2 behavior, dual-mode architecture, and verified UP standards.
- [ ] Browser verification via Playwright (desktop 1440px & mobile 390px + 320px overflow check) across Landing (`/`), Grade Calculator (`#/gwa`), and Standings Roadmap (`#/calculator`).
- [ ] Independent code review subagent (W5 / `dex-flow` gate 3) on a different model after green checks (`npm run typecheck`, `npm test`, `npm run build`).

---

## Out of Scope

- Backend server, user accounts, database, or cloud grade storage (privacy stays 100% browser-local).
- PDF/Excel transcript or CRS auto-import parsers.
- Adding new UP campuses beyond UP Cebu (other campuses continue to use "Own numbers" + the open JSON template).
- Dark mode (deferred; design tokens stay light-mode editorial per `docs/design.md`).
- Deleting or rewriting the author's existing Easter egg (`NashDialog`) or Braille art scripts.

---

## Task List

- [x] **T1 — Repo setup (`dex-init`)**: Write approved local `AGENTS.md`, `CLAUDE.md`, `docs/devlog.md`, `.git/hooks/post-checkout` synced across all worktrees, and tracked `.github/` templates.
- [x] **T2 — Rules & Math Engine (test-first)**: Update `src/data/rules.json`, `src/lib/rules.ts`, `src/lib/gwa.ts`, `src/lib/results.ts`, `src/lib/state.ts`, `src/lib/validate.ts`, and `src/lib/copy.ts` for failed/retaken courses, 4.00 removal, T2 transferees (75% residency), S1/S2/T1 shiftees (CWA), underload exceptions, 199 courses, PATHFit/CWTS/ROTC/LTS, and UP Cebu semestral standing. Add comprehensive tests in `tests/`.
- [x] **T3 — Update Standings Calculator UI**: Wire student situation (Regular / Transferee T2 / Shiftee S1-S2-T1 / Irregular), credited units + 75% residency notice, 4.00 removal picker, retaken/extra units support, and approved/terminal underload toggles into `ProgramStep`, `BatchStep`, `GradesStep`, and `Results`.
- [x] **T4 — Build Standalone Grade Calculator (`#/gwa`)**: Add `/gwa` route in `src/lib/router.ts` and `src/App.tsx`, build `src/pages/GradeCalculator.tsx` (single-sem & multi-sem GWA, UP exclusions, live breakdown, standing badge, handoff to Standings), and wire navigation in `SiteHeader` and `SiteFooter`.
- [x] **T5 — Landing Page Revamp, Buttons, Accessibility & Anti-Slop Pass**: Redesign `src/pages/Landing.tsx`, upgrade `src/components/ui/button.tsx`, `src/components/SiteHeader.tsx`, `src/components/ui/dialog.tsx`, and `src/index.css`; scrub AI-slop copy and em-dashes across the app.
- [x] **T6 — Docs, Checks, Browser Verification & Independent Review**: Update `README.md`, `docs/design.md`, `docs/plan.md`, `docs/ai-declaration.md`; run `npm run typecheck`, `npm test`, `npm run build`; verify desktop/mobile in browser; run independent reviewer subagent (W5); report results.
