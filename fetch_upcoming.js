/**
 * Fetch all running courses for Year 2026-2027, Semester 2 (Spring) from IITB ASC.
 *
 * How to use:
 * 1. Open your logged-in ASC tab (https://asc.iitb.ac.in/acadmenu/index.jsp).
 * 2. Press F12 -> Console tab (type `allow pasting` if Chrome asks).
 * 3. Paste this script and press Enter (~2-3 seconds).
 * 4. It will download `running_2026_sem2.json` to your Downloads folder.
 */
(async () => {
  const YEAR = 2026;
  const SEMESTER = 2;
  const CONCURRENCY = 8;

  async function fetchHtml(url) {
    const res = await fetch(url, { credentials: "include" });
    if (res.url.includes("landing.iitb.ac.in")) throw new Error("SESSION_EXPIRED");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  }

  function parseDoc(html) {
    return new DOMParser().parseFromString(html, "text/html");
  }

  function clean(value) {
    return (value || "").replace(/\s+/g, " ").trim();
  }

  function parseDeptLinks(html) {
    const doc = parseDoc(html);
    const links = new Set();

    for (const a of doc.querySelectorAll('a[href*="RunningCourses.jsp"]')) {
      const url = new URL(a.getAttribute("href"), "https://asc.iitb.ac.in/academic/utility/");
      url.searchParams.set("year", String(YEAR));
      url.searchParams.set("semester", String(SEMESTER));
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

      const code = clean(tds[2]?.innerText || tds[2]?.textContent);
      if (!code) continue;

      const course = {
        type: clean(tds[1]?.innerText || tds[1]?.textContent),
        code,
        name: clean(tds[3]?.innerText || tds[3]?.textContent),
        courseType: clean(tds[4]?.innerText || tds[4]?.textContent),
        courseContentCategory: clean(tds[5]?.innerText || tds[5]?.textContent),
        onlyFor2022Entrants: clean(tds[6]?.innerText || tds[6]?.textContent),
        instructor: clean(tds[7]?.innerText || tds[7]?.textContent),
        venue: clean(tds[8]?.innerText || tds[8]?.textContent),
        slot: clean(tds[9]?.innerText || tds[9]?.textContent),
        division: clean(tds[10]?.innerText || tds[10]?.textContent),
        registrationLimit: clean(tds[11]?.innerText || tds[11]?.textContent),
        restrictions: clean(tds[12]?.innerText || tds[12]?.textContent),
        divisionDefinition: clean(tds[13]?.innerText || tds[13]?.textContent),
      };

      if (!courses.has(code)) {
        courses.set(code, {
          year: YEAR,
          semester: SEMESTER,
          ...course,
        });
      }
    }

    return [...courses.values()];
  }

  async function runPool(items, worker, concurrency) {
    const results = new Array(items.length);
    let idx = 0;

    async function next() {
      while (idx < items.length) {
        const i = idx++;
        results[i] = await worker(items[i]);
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(concurrency, items.length) }, next)
    );

    return results;
  }

  try {
    console.log(`Fetching department list for ${YEAR}-${YEAR + 1} Sem ${SEMESTER}...`);

    const deptHtml = await fetchHtml(
      `https://asc.iitb.ac.in/academic/utility/allDept.jsp?year=${YEAR}&semester=${SEMESTER}`
    );

    const deptLinks = parseDeptLinks(deptHtml);
    console.log(`Found ${deptLinks.length} departments. Fetching running courses...`);

    const courseMap = new Map();

    const lists = await runPool(
      deptLinks,
      async (u) => parseRunningCourses(await fetchHtml(u)),
      CONCURRENCY
    );

    for (const list of lists) {
      for (const c of list) {
        if (!courseMap.has(c.code)) courseMap.set(c.code, c);
      }
    }

    const courses = [...courseMap.values()].map((c, i) => ({
      srNo: i + 1,
      ...c,
    }));

    console.log(
      `Done! Found ${courses.length} unique running courses for ${YEAR}-${YEAR + 1} Sem ${SEMESTER}.`
    );

    const payload = {
      generatedAt: new Date().toISOString(),
      year: YEAR,
      semester: SEMESTER,
      courses,
    };

    const blob = new Blob(
      [JSON.stringify(payload, null, 2)],
      { type: "application/json" }
    );

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `running_${YEAR}_sem${SEMESTER}.json`;
    a.click();

    URL.revokeObjectURL(a.href);

  } catch (err) {
    if (err.message === "SESSION_EXPIRED") {
      console.error("ASC session expired. Please refresh/re-login to ASC and run again.");
    } else {
      console.error("Error:", err);
    }
  }
})();
