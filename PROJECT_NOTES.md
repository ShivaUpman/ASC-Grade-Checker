# IITB ASC Grade Checker — Project Reference & Progress

## Overview
Automated pipeline to fetch all course grading statistics from the IIT Bombay ASC portal (`https://asc.iitb.ac.in/acadmenu/index.jsp`), rank courses by **AA %**, **AB %**, and **AA + AB %**, and explore results via CSV, Excel, and an interactive HTML dashboard.

---

## Project Files
- **`browser_scraper.js`** — Browser DevTools Console script that runs inside a logged-in ASC tab, discovers all departments and running courses, fetches grading statistics across semesters, aggregates multi-section courses, and downloads `asc_grades_data.json`.
- **`fetch_upcoming.js`** — Fast (~2–3s) browser Console script that fetches all running courses for **Year 2026–2027, Semester 2 (Spring)**, including assigned instructors, slots (`slots`, `slot`, `slotDetails`), and venues, and downloads `running_2026_sem2.json`.
- **`fetch_resobin.js`** — Browser Console script that runs on `resobin.gymkhana.iitb.ac.in/courses` (while logged in) to fetch course descriptions and reviews via the ResoBin API, and downloads `resobin_data.json`.
- **`rank_courses.py`** — Python CLI & report generator that loads `asc_grades_data.json` and optionally `running_2026_sem2.json` and `resobin_data.json` (from the workspace or `~/Downloads`), computes the 3 rankings + Spring 2026-27 instructor comparison, and exports CSVs, an Excel workbook, and `output/dashboard.html`.
- **`output/dashboard.html`** — Self-contained interactive HTML dashboard with real-time filtering and sorting. Includes ResoBin description and review columns when `--resobin` is used.
- **`output/asc_grading_rankings.xlsx`** — Excel workbook (`Rank by AA+AB`, `Rank by AA`, `Rank by AB`, `All Offerings`).
- **`output/ranked_by_AA.csv`**, **`output/ranked_by_AB.csv`**, **`output/ranked_by_AA_AB.csv`** — Ranked CSV exports.

---

## How the ASC Portal Endpoints Work
1. **Department List:**
   `https://asc.iitb.ac.in/academic/utility/allDept.jsp?year=<YEAR>&semester=<SEM>`
   - Returns links to `RunningCourses.jsp?deptcd=<PREFIXES>&year=<YEAR>&semester=<SEM>`
   - Semester codes: `1` = Autumn, `2` = Spring, `3` = Summer, `4` = Winter
2. **Running Courses per Department:**
   `https://asc.iitb.ac.in/academic/utility/RunningCourses.jsp?deptcd=<PREFIXES>&year=<YEAR>&semester=<SEM>`
   - Course list is in `#myTable` (`Course Code`, `Course Name`, `Course Type`, `Instructor(s)`, etc.).
   - Course Types observed: `Theory`, `Lab`, `Seminar`, `Project Stage 1`, `Project Stage 2`, `Other Project`, `Non-credit`.
3. **Course Grading Statistics:**
   `https://asc.iitb.ac.in/academic/Grading/statistics/gradstatforcrse.jsp?year=<YEAR>&semester=<SEM>&txtcrsecode=<ENCODED_CODE>&submit=SUBMIT`
   - Requires an active ASC session (click **Grading Statistics** once in the left menu before running `browser_scraper.js`; otherwise requests redirect to `landing.iitb.ac.in`).
   - Courses with multiple divisions/sections (e.g., `CS 101` sections `D2` and `D4`) render separate leaf `<table>` blocks starting with `"Total Grades Given..."`; the scraper sums counts across all sections.

---

## Current Dataset & Status
- **Collected:** 7,018 course-semester records (`asc_grades_data.json`) across years `2023–2026`, semesters `1` and `2`.
- **Dashboard (`output/dashboard.html`) supports:**
  - Ranking by **AA + AB %**, **AA %**, or **AB %**
  - View mode toggle: **Semester-wise** vs **Combined Across Filtered Semesters**
  - Filters: **Year**, **Semester**, **Course Type** (`Theory`, `Lab`, etc.), **Department**, **Course Level** (`1xx`–`8xx`), **Min Students**, **Only Running in 2026-27 Sem 2**, **Prof Match** (`Same Prof`, `Shared Prof`, `Different Prof`, `No Past Data`), **Slot (2026-27 Sem 2)**, and text **Search** (code / name / instructor / slot)
  - **Instructor comparison:** Parses multi-instructor ASC strings (`I - Prof A I - Prof B`) and compares Spring 2026-27 instructors against each historical offering.
  - **ResoBin integration (optional):** When `--resobin resobin_data.json` is passed, the dashboard shows two additional columns:
    - **Description (ResoBin)**: Course description with a "Read" button to view full text
    - **Reviews (ResoBin)**: Review count with a button to view all reviews in a modal
- **Pending user step (for Spring 2026-27 + Slots):** Run `fetch_upcoming.js` in Chrome DevTools Console to download `running_2026_sem2.json`, then re-run `python rank_courses.py --min-students 12 --no-aggregate`.
- **Optional ResoBin data:** Run `fetch_resobin.js` on `resobin.gymkhana.iitb.ac.in/courses` (logged in) to fetch course descriptions and reviews, then use `--resobin resobin_data.json` with `rank_courses.py`.
- **Windows Excel lock handling:** If `output/asc_grading_rankings.xlsx` is open in Excel, `rank_courses.py` falls back to writing `output/asc_grading_rankings_<timestamp>.xlsx` instead of failing.

---

## Usage Quick Reference
1. **Scrape fresh data (in Chrome DevTools Console on `asc.iitb.ac.in`):**
   - Open **Grading Statistics** in the left ASC menu.
   - Open `F12` → **Console**, paste `browser_scraper.js`, and press `Enter`.
   - Edit `TARGETS` at the top of `browser_scraper.js` to change `{ year, semester }` pairs.
2. **Fetch upcoming Spring 2026-27 running courses, instructors, & slots:**
   - Open `F12` → **Console** on your logged-in ASC tab, paste `fetch_upcoming.js`, and press `Enter` to download `running_2026_sem2.json`.
3. **Fetch ResoBin course descriptions & reviews (optional):**
   - Open `https://resobin.gymkhana.iitb.ac.in/courses` in Chrome (logged in).
   - Open `F12` → **Console**, paste `fetch_resobin.js`, and press `Enter`.
   - When prompted, paste the content of `running_2026_sem2.json`.
   - Wait for completion (~5-10 minutes for 1004 courses) and download `resobin_data.json`.
4. **Generate rankings & dashboard:**
   ```powershell
   python rank_courses.py --min-students 12 --no-aggregate
   ```
   With ResoBin data:
   ```powershell
   python rank_courses.py --resobin resobin_data.json --min-students 12 --no-aggregate
   ```
   Optional flags: `--input <path>`, `--upcoming <path>`, `--resobin <path>`, `--dept CS,HS`, `--min-students 20`, `--top 25`, `--no-aggregate`.

---

## Ideas for Future Improvements
- **Full grade distribution in dashboard:** Show `BB`, `BC`, `CC`, `CD`, `DD`, `FF`/`FR` counts or a mini stacked bar chart per row, plus average grade / CPI-equivalent score (e.g., weighted average of 10, 9, 8, 7, 6, 5, 4).
- **Consistency / variance metric:** Highlight courses that consistently have high `AA + AB %` across 3+ offerings.
- **CSV export button in `dashboard.html`:** Allow downloading the currently filtered/sorted table directly from the browser.
- **Cross-semester instructor comparison:** Group by `(code, instructor)` to see how grading varies by professor.
- **Cleanup:** Temporary inspection files (`asc_samples.json`, `grade_sample.html`, `grading_result*`, `running_courses*`, `Welcome to ASC !*`) can be deleted whenever no longer needed.
