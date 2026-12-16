/**
 * IITB ASC Course Grading Scraper (Browser Console Edition)
 *
 * How to use:
 * 1. Log into https://asc.iitb.ac.in/acadmenu/index.jsp in Chrome.
 * 2. Click "Grading Statistics" once in the left menu (to ensure the Grading session is active).
 * 3. Press F12 -> Console tab (type `allow pasting` if Chrome asks).
 * 4. Copy-paste this entire script and press Enter.
 * 5. Wait for it to finish — it will automatically download `asc_grades_data.json`.
 */
(async () => {
  // === CONFIGURATION ===
  // Add or remove { year, semester } pairs as needed.
  // semester: 1 = Autumn, 2 = Spring
  const TARGETS = [
    { year: 2026, semester: 1 },
    { year: 2025, semester: 1 },
    { year: 2025, semester: 2 },
    { year: 2024, semester: 1 },
    { year: 2024, semester: 2 },
    { year: 2023, semester: 1 },
    { year: 2023, semester: 2 }
  ];
  const CONCURRENCY = 8; // Polite parallel requests

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function fetchHtml(url, retries = 2) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, { credentials: "include" });
        if (res.url.includes("landing.iitb.ac.in")) {
          throw new Error("SESSION_EXPIRED");
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
      } catch (err) {
        if (err.message === "SESSION_EXPIRED") throw err;
        if (attempt === retries) return null;
        await sleep(300 * (attempt + 1));
      }
    }
    return null;
  }

  function parseDoc(html) {
    return new DOMParser().parseFromString(html, "text/html");
  }

  function parseDeptLinks(html, year, semester) {
    const doc = parseDoc(html);
    const links = new Set();
    for (const a of doc.querySelectorAll('a[href*="RunningCourses.jsp"]')) {
      const href = a.getAttribute("href");
      const url = new URL(href, "https://asc.iitb.ac.in/academic/utility/");
      url.searchParams.set("year", String(year));
      url.searchParams.set("semester", String(semester));
      links.add(url.toString());
    }
    return [...links];
  }

  function parseRunningCourses(html) {
    const doc = parseDoc(html);
    const table = doc.querySelector("#myTable");
    if (!table) return [];
    const courses = new Map();
    for (const tr of table.querySelectorAll("tbody tr")) {
      const tds = tr.querySelectorAll("td");
      if (tds.length < 7) continue;
      const code = tds[2].textContent.replace(/\s+/g, " ").trim();
      const name = tds[3].textContent.replace(/\s+/g, " ").trim();
      const courseType = tds[4].textContent.replace(/\s+/g, " ").trim();
      const instructor = tds[6].textContent.replace(/\s+/g, " ").trim();
      if (code && !courses.has(code)) {
        courses.set(code, { code, name, courseType, instructor });
      }
    }
    return [...courses.values()];
  }

  function parseGradeStats(html) {
    const doc = parseDoc(html);
    const bodyText = doc.body ? doc.body.textContent : "";
    if (!bodyText.includes("Total Grades Given") && !bodyText.includes("Course wise Statistics")) {
      return null;
    }

    // Extract Course Name from the outer table if present
    let courseName = "";
    for (const tr of doc.querySelectorAll("tr")) {
      const cells = [...tr.querySelectorAll("th, td")].map((c) => c.textContent.trim());
      if (cells.length === 2 && cells[0] === "Course Name") {
        courseName = cells[1];
        break;
      }
    }

    // Find leaf section tables (tables that start with "Total Grades Given...")
    const grades = {};
    let total = 0;
    let sections = 0;

    for (const table of doc.querySelectorAll("table")) {
      // Skip outer wrapper tables that contain nested tables
      if (table.querySelector("table")) continue;
      const rows = [...table.querySelectorAll("tr")];
      if (rows.length < 2) continue;

      const firstRowText = rows[0].textContent.trim();
      if (!firstRowText.includes("Total Grades Given")) continue;

      sections += 1;
      for (const tr of rows.slice(1)) {
        const cells = [...tr.querySelectorAll("th, td")].map((c) => c.textContent.trim());
        if (cells.length !== 2) continue;
        const [label, valStr] = cells;
        const val = parseInt(valStr, 10);
        if (Number.isNaN(val)) continue;
        if (label === "Total") {
          total += val;
        } else {
          grades[label] = (grades[label] || 0) + val;
        }
      }
    }

    if (sections === 0 || total === 0) return null;
    return { courseName, sections, total, grades };
  }

  async function runPool(items, worker, concurrency) {
    const results = new Array(items.length);
    let idx = 0;
    async function next() {
      while (idx < items.length) {
        const current = idx++;
        results[current] = await worker(items[current], current);
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, next));
    return results;
  }

  const allRecords = [];
  const startTime = Date.now();

  try {
    for (const { year, semester } of TARGETS) {
      console.log(`\n=== Fetching courses for Year ${year}, Semester ${semester} ===`);
      const deptUrl = `https://asc.iitb.ac.in/academic/utility/allDept.jsp?year=${year}&semester=${semester}`;
      const deptHtml = await fetchHtml(deptUrl);
      if (!deptHtml) {
        console.warn(`Failed to fetch department list for ${year} sem ${semester}`);
        continue;
      }

      const deptLinks = parseDeptLinks(deptHtml, year, semester);
      console.log(`Found ${deptLinks.length} department pages. Fetching course lists...`);

      const courseMap = new Map();
      const deptResults = await runPool(
        deptLinks,
        async (url) => {
          const html = await fetchHtml(url);
          return html ? parseRunningCourses(html) : [];
        },
        CONCURRENCY
      );

      for (const list of deptResults) {
        for (const c of list) {
          if (!courseMap.has(c.code)) courseMap.set(c.code, c);
        }
      }

      const courses = [...courseMap.values()];
      console.log(`Found ${courses.length} unique courses. Fetching grading statistics...`);

      let done = 0;
      let withGrades = 0;
      await runPool(
        courses,
        async (course) => {
          const encoded = encodeURIComponent(course.code);
          const url = `https://asc.iitb.ac.in/academic/Grading/statistics/gradstatforcrse.jsp?year=${year}&semester=${semester}&txtcrsecode=${encoded}&submit=SUBMIT`;
          const html = await fetchHtml(url);
          done++;
          if (html) {
            const stats = parseGradeStats(html);
            if (stats) {
              withGrades++;
              allRecords.push({
                year,
                semester,
                code: course.code,
                name: stats.courseName || course.name,
                courseType: course.courseType,
                instructor: course.instructor,
                sections: stats.sections,
                total: stats.total,
                grades: stats.grades,
              });
            }
          }
          if (done % 50 === 0 || done === courses.length) {
            console.log(`Progress (${year} Sem ${semester}): ${done}/${courses.length} checked, ${withGrades} with grades`);
          }
        },
        CONCURRENCY
      );
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\nDone in ${elapsed}s! Collected ${allRecords.length} course-semester records.`);

    const payload = {
      generatedAt: new Date().toISOString(),
      targets: TARGETS,
      records: allRecords,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "asc_grades_data.json";
    a.click();
  } catch (err) {
    if (err.message === "SESSION_EXPIRED") {
      console.error("ASC session expired or Grading Statistics wasn't opened in the menu. Please click 'Grading Statistics' in the left menu (re-login if prompted) and re-run this script.");
    } else {
      console.error("Scraper error:", err);
    }
  }
})();
