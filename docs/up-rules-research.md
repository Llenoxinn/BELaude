# UP & UP Cebu Academic Standards Research (GWA, Latin Honors, and Edge Cases)

Last researched: 2026-12-29
Scope: University of the Philippines System (Revised UP Code) and University of the Philippines Cebu (Student Handbook, Office of the University Registrar, and official 2018–2025 study plans in `prospectus/`).

> Unofficial research note for BELaude's rules engine (`src/data/rules.json`, `src/lib/rules.ts`, `src/lib/gwa.ts`, `src/lib/results.ts`). Final academic evaluations always rest with the UP Cebu Office of the University Registrar (OUR) and the student's College Secretary (OCS).

---

## 1. Core GWA Formula & Precision

- **Formula (Weighted Average Grade / Unit-Weighted Average):**
  $$\text{GWA} = \frac{\sum (\text{Numerical Grade} \times \text{Credit Units})}{\sum \text{Credit Units}}$$
- **UP Grading Scale:** `1.00`, `1.25`, `1.50`, `1.75`, `2.00`, `2.25`, `2.50`, `2.75`, `3.00` (passing), `4.00` (conditional), `5.00` (failed). Lower is better.
- **Precision:** Evaluated to **4 decimal places** for Latin honors (`1.4501` falls in Cum Laude, not Magna Cum Laude).
- **Latin Honors Cutoffs (Revised UP Code, Art. 410):**
  - **Summa cum laude:** `1.2000` or better
  - **Magna cum laude:** `1.4500` or better
  - **Cum laude:** `1.7500` or better
- **Sources:**
  - Revised UP Code, Art. 410 (referenced via UPD OUR / UP System academic policies: `https://our.upd.edu.ph`)
  - UP Cebu Office of the University Registrar (`https://our.upcebu.edu.ph`)

---

## 2. Courses Included & Excluded from GWA

| Course / Grade Type | Counts in GWA? | Details & Sources |
| --- | --- | --- |
| Prescribed academic courses & required electives (1.00–5.00) | **Yes** | Revised UP Code Art. 410: all grades in all subjects prescribed in the curriculum, plus subjects qualifying as electives. |
| **PE / HK / PATHFit** | **No** | Mandatory for graduation, excluded from GWA (shown in parentheses e.g. `(2)` in UP Cebu study plans `prospectus/upc-accountancy.pdf`, `prospectus/upc-political-science.pdf`). |
| **NSTP (CWTS / ROTC / LTS)** | **No** | Mandatory for graduation, excluded from GWA (shown in parentheses `(3)` in UP Cebu study plans). |
| **Residency** | **No** | Zero-unit / non-GWA enrollment status used to finish an INC, 4.00, or thesis. |
| **DRP** (Dropped) | **No** | Excluded from GWA. Warning: dropping below 15 units in a regular semester can trigger an underload unless excused. |
| **Qualitative grades (`P`, `F`, `S`, `U`)** | **No** (except Thesis/SP `S`) | Non-numerical grades are excluded from weighted average computation. |
| **Thesis / Special Problem (`190`, `200`, `300`, `400`) with `S`** | **Deferred to final grade** | An `S` in an earlier thesis term resolves at the final numerical grade of the same thesis course once completed (e.g., 3 units `S` + 3 units `1.75` = 6 units at `1.75`). |
| **199 / 299 / 399 courses** | **Yes if numerically graded** | **Bug found in BELaude v1:** UP Cebu study plans list `BA 199.1/199.2` (Business Research I & II), `PS 199.1/199.2` (Research Design / Research in PolSci), `COMM 199.1/199.2`, `MGT 199`, `SS 199`, `D 199.1/199.2`, `SFA 199.1/199.2` as regular 3-unit credit courses (not in parentheses). In UP, `199/299/399` courses count in GWA when given a numerical grade (1.00–5.00), and are only excluded if graded qualitatively (`P/F` or `S/U`). |

---

## 3. Failed (`5.00`), Conditional (`4.00`), Incomplete (`INC`), and Retaken Subjects

### 3.1 Failed Course (`5.00`) & Retaking the Same Subject
- **Does a `5.00` automatically disqualify from Latin honors?**
  - Under the **UP System / Revised UP Code** (including UP Cebu), **no**: there is no system-wide grade floor or automatic bar from a `5.00`, provided the course is retaken and passed and the final weighted average meets the cutoff. *(Exception: UP Visayas has a campus-specific policy barring 4.00/5.00 in prescribed courses.)*
- **How does retaking a failed course affect the GWA formula?**
  - **Both grades count.** UP does **not** overwrite or drop the `5.00` when a student retakes a failed course. Both the original `5.00` attempt and the passing retake remain on the transcript and enter both the numerator (grade points) and denominator (counted units).
  - **Implication for BELaude's math (Bug found in v1):**
    - A failed `3`-unit course adds `3` units to GWA-counted units (`U`) and `5.00 × 3 = 15` grade points to `P`, **without** reducing the remaining curriculum units to pass (`R`).
    - Therefore, the student's **effective final GWA denominator** is:
      $$T_{\text{effective}} = U_{\text{done}} + R_{\text{remaining}}$$
      (which equals $T_{\text{curriculum}} + U_{\text{repeated/failed}}$, e.g., $150 + 3 = 153$, NOT $150$).
    - The exact required average on remaining units is:
      $$\text{required\_avg} = \frac{\text{thr} \times (U_{\text{done}} + R_{\text{remaining}}) - P_{\text{done}}}{R_{\text{remaining}}}$$
    - BELaude v1 erroneously blocked students whenever `done + planned > curriculumTotal` and used `R = T - U` as if a failed course reduced remaining curriculum units.

### 3.2 Conditional Grade (`4.00`) & Removal Exam
- A `4.00` is conditional, not yet a final failure. Students have **1 academic year** (via UP Form 26A, Permit for Removal of Incomplete/4.0 at UP Cebu) to take a removal exam.
- **Passing removal:** Final grade becomes **`3.00`**, which **replaces** `4.00` in the GWA computation (not counted twice).
- **Failing removal or lapsing past 1 year:** Becomes **`5.00`**, which counts permanently in GWA and requires retaking the course.
- **While pending:** Counted at `4.00` in semester GWA until resolved.

### 3.3 Incomplete (`INC`)
- Must be completed within **1 academic year** (UP Form 26A).
- Not counted in GWA while unremoved; BELaude lets students enter an expected completion grade for planning.
- Warning: an unremoved `INC` in a semester disqualifies the student from that semester's University/College Scholar honorific standing until cleared, and dropping/failing to clear units can affect normal load verification.

---

## 4. Transferees (T1 & T2), Shiftees (S1 & S2), and Irregular / Delayed Students

### 4.1 Transferees from Outside UP (T2)
- **Residency requirement (Revised UP Code, Art. 412):** Must complete at least **75%** of the total academic units required for graduation **in UP**, AND be in residence in UP for at least **2 years immediately prior to graduation** (and enrolled during the graduating term).
- **Resident credit only (Revised UP Code, Art. 413):** Only grades earned **in UP** are included in computing the final GWA for Latin honors. Validated/credited courses from the previous university reduce the number of UP units still required to graduate, but their numerical grades from outside UP are **excluded** from the UP GWA.
- **Implication for BELaude:**
  - If a T2 student has $C$ credited units from outside UP in a $T_{\text{curriculum}}$-unit program:
    - Required UP resident units = $T_{\text{curriculum}} - C$.
    - Residency ratio = $(T_{\text{curriculum}} - C) / T_{\text{curriculum}}$.
    - If residency ratio `< 0.75`, warn clearly that the student is **below UP's 75% residency requirement** for Latin honors (must take at least $\lceil 0.75 \times T_{\text{curriculum}} \rceil$ units in UP, or confirm credited units with OUR/OCS).

### 4.2 Shiftees (S1/S2) & UP-to-UP Transferees (T1)
- **Curriculum Weighted Average (CWA) vs. General Weighted Average (GWA):**
  - Under Revised UP Code Art. 410, honors computation includes all subjects **prescribed in the graduating curriculum** plus subjects qualifying as electives in priority order:
    1. Electives taken in the graduating program (chronological),
    2. Acceptable electives from the previous UP program (chronological),
    3. Prescribed courses from the previous UP program qualifying as electives in the new program (chronological).
  - Uncredited courses from the previous UP degree that do **not** map to the new curriculum checklist are excluded from the honors CWA (though they remain on the transcript).
  - If a student failed (`5.00`) a course in their old UP program that **is prescribed** in the new curriculum, both the failed attempt and the passing retake enter the CWA.
  - Confirm credited courses via a **Certification of Subjects Credited** from the College Secretary (OCS).

### 4.2b Maximum Load (Revised UP Code, Art. 340–341)
- At most **18 non-laboratory units, or 21 including laboratory**, unless the curriculum prescribes more for that semester. Midyear is 6 units, up to 9 with the Dean’s permission. Graduating students with very good records may carry more. Source: UP Diliman OUR, [Academic Load](https://our.upd.edu.ph/files/acadinfo/ACADEMIC%20LOAD%20.pdf) (read 2026-12-30).
- BELaude warns when a term ahead needs more than 21 units (9 in midyear) or the study plan’s own load (`maxLoadUnits` in `src/data/rules.json`). It never blocks the plan.

### 4.3 Irregular / Delayed Students & Underloading (Revised UP Code, Art. 414)
- **Delayed graduation / 5+ years:** Taking longer than 4 years does **not** disqualify a student from Latin honors, as long as they did not incur an unexcused underload in any regular semester.
- **Normal load rule (Art. 414):** Candidates for Latin honors must have taken at least **15 academic units** (excluding PE/NSTP) during each regular semester, **or the normal load prescribed in the curriculum if it is less than 15 units** (e.g., UP Cebu's B Sports Science 4th year, 2nd sem prescribes **12 units**).
- **Exceptions to underload disqualification (Bugs found in v1):**
  1. **Graduating / terminal semester:** Taking fewer than 15 units in the final semester before graduation is **exempt** if no other required curriculum units remain.
  2. **Curriculum-prescribed load < 15 units:** Not an underload if matching the curriculum's prescribed load for that term.
  3. **Approved underload permit:** Excused for documented justifiable causes filed with OCS/adviser (health/medical with UHS certification, unavailability of required courses, or working student with employment proof).
  4. **Pandemic remote-learning semesters (AY 2020–21 & AY 2021–22):** UP System memos reduced the minimum regular load to **12 units** during those specific terms.

---

## 5. Semestral Honorific Scholarships (UP Cebu Student Handbook)

- **University Scholar (President's List of Scholars):** Regular semester GWA of **1.4500 or better**.
- **College Scholar (Dean's List of Scholars):** Regular semester GWA of **1.7500 or better** (not already US).
- **Conditions (all required):**
  1. Evaluated on **regular semesters only** — **Midyear terms do not award University/College Scholar** *(Bug found in BELaude v1, which awarded US/CS on midyear terms)*.
  2. Carried at least **15 academic units** (or the normal prescribed load for that semester).
  3. **No failing/conditional grade** (no grade below `3.00`, i.e., no `4.00`, `5.00`, `F`, `U`).
  4. **No unremoved `INC`** in that semester *(Bug found in BELaude v1, which did not check pending INCs)*.
- **Honor Roll (2.00):** Not listed in UP Cebu's official honorific scholarship tiers (used in some other CUs like UPLB). Keep UP Cebu focused on University Scholar and College Scholar (or label clearly when outside UP Cebu).

---

## 6. Academic Calendar (UP Cebu, AY 2026-2027)

| Term | Start of classes | Last day of finals |
|---|---|---|
| 1st sem | Aug 10, 2026 | Dec 18, 2026 |
| 2nd sem | Jan 19, 2027 | Jun 1, 2027 (May 29 for graduating students) |
| Midyear | Jun 11, 2027 | Jul 21, 2027 |

BELaude reuses these month-days for every year (`academicCalendar` in `src/data/rules.json`), so update them when the registrar posts a new calendar. Other campuses can differ by a few days. Source: https://our.upcebu.edu.ph/wp-content/uploads/2026/04/2026-2027-UP-Cebu-Academic-Calendar.pdf

---

## 7. Primary Sources Cited

1. UP Cebu Office of the University Registrar — Study Plans (`prospectus/*.pdf`, `https://our.upcebu.edu.ph`)
2. UP Cebu Student Handbook — Honorific Scholarships, Residency, Underloading, Form 26A (`https://upcebu.edu.ph`, `https://our.upcebu.edu.ph`)
3. Revised University of the Philippines Code, Articles 410–414 — Graduation with Honors, Resident Credit, Normal Load (`https://our.upd.edu.ph`, `https://up.edu.ph`)
4. UP Visayas Graduation Requirements — Campus-specific 4.00/5.00 distinction (`https://our.upv.edu.ph/index.php/academics/graduation/graduation-requirements`)
