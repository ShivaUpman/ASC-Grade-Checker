# IITB ASC Grade Checker

An automated data pipeline and interactive dashboard to scrape historical course grading statistics from the IIT Bombay ASC portal, cross-reference upcoming Spring 2026–27 courses (slots & instructors), integrate ResoBin course reviews, and rank courses by **AA %**, **AB %**, and **AA + AB %**.

---

## Features

- **Automated Scraping:** Fetches department lists, running courses, and historical grade distributions (`2023–2026`) directly via authenticated browser sessions, automatically aggregating multi-section courses.
- **Upcoming Semester Matching:** Compares Spring 2026–27 instructors against historical offerings (`Same Prof`, `Shared Prof`, `Different Prof`, `No Past Data`) and maps course slots and venues.
- **ResoBin Integration:** Attaches course descriptions and student reviews from ResoBin directly into the dashboard.
- **Interactive Dashboard & Exports:** Generates a self-contained HTML dashboard with live filtering/sorting, alongside ranked CSVs and a multi-sheet Excel workbook.

---

## Repository Structure

| File | Description |
| :--- | :--- |
| `browser_scraper.js` | DevTools console script to scrape historical grading statistics from ASC into `asc_grades_data.json`. |
| `fetch_upcoming.js` | Fast (~2–3s) console script to fetch Spring 2026–27 courses, instructors, slots, and venues into `running_2026_sem2.json`. |
| `fetch_resobin.js` | Console script for ResoBin to fetch course descriptions and reviews into `resobin_data.json`. |
| `rank_courses.py` | CLI generator that processes scraped JSON files and builds the dashboard, Excel workbook, and CSVs. |
| `output/dashboard.html` | Self-contained interactive HTML dashboard. |
| `output/asc_grading_rankings.xlsx` | Multi-sheet Excel report (`Rank by AA+AB`, `Rank by AA`, `Rank by AB`, `All Offerings`). |
| `output/ranked_by_*.csv` | Ranked CSV exports for AA, AB, and combined AA+AB percentages. |

---

## Setup & Usage

### 1. Scrape Historical Grades (ASC)
1. Log in to [ASC](https://asc.iitb.ac.in/acadmenu/index.jsp) and click **Grading Statistics** in the left menu to initialize the session.
2. Open DevTools (`F12` → **Console**), paste the contents of `browser_scraper.js` (edit `TARGETS` at the top if needed), and press `Enter`.
3. Save the downloaded `asc_grades_data.json` into your workspace or `~/Downloads`.

### 2. Fetch Upcoming Spring 2026–27 Courses
1. In the same logged-in ASC tab, open the **Console**, paste `fetch_upcoming.js`, and press `Enter`.
2. Save the downloaded `running_2026_sem2.json`.

### 3. Fetch ResoBin Reviews *(Optional)*
1. Log in to [ResoBin](https://resobin.gymkhana.iitb.ac.in/courses) and open the **Console**.
2. Paste `fetch_resobin.js`, press `Enter`, and paste the contents of `running_2026_sem2.json` when prompted.
3. Wait (~5–10 mins) for `resobin_data.json` to download.

### 4. Generate Rankings & Dashboard
Run `rank_courses.py` (automatically detects the standard JSON filenames in the workspace or `~/Downloads`). If the downloaded upcoming file has a suffix such as `(1)`, pass it explicitly:

```bash
# Standard run
python rank_courses.py --min-students 12 --no-aggregate

# Use a suffixed upcoming file
python rank_courses.py --upcoming "running_2026_sem2 (1).json" --min-students 12 --no-aggregate

# With ResoBin descriptions and reviews
python rank_courses.py --upcoming "running_2026_sem2 (1).json" --resobin resobin_data.json --min-students 12 --no-aggregate
```

#### CLI Options
- `--input <path>`: Path to `asc_grades_data.json`
- `--upcoming <path>`: Path to `running_2026_sem2.json`
- `--resobin <path>`: Path to `resobin_data.json`
- `--dept CS,HS`: Filter by specific department codes
- `--min-students <int>`: Minimum class size threshold (default varies)
- `--top <int>`: Limit console/summary output to top $N$ courses
- `--no-aggregate`: Keep offerings separated by semester rather than pooling across years

---

## Dashboard Capabilities

Open `output/dashboard.html` in any browser to explore the data:
- **Metrics & Views:** Rank by `AA + AB %`, `AA %`, or `AB %`; toggle between **Semester-wise** and **Combined** views.
- **Granular Filtering:** Filter by Year, Semester, Course Type (`Theory`, `Lab`, `Seminar`, etc.), Course Category, Department, Course Level (`1xx`–`8xx`), Minimum Students, Spring 2026–27 Availability, Instructor Match, and Slot. The Course Category filter also includes **No Advance Course**, which excludes courses categorized as Advanced Course.
- **Search & Modals:** Instant keyword search across codes, titles, professors, and slots, plus modal popups for full ResoBin descriptions and student reviews.
