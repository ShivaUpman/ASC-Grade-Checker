/**
 * ResoBin Data Fetcher
 * 
 * Run this script in Chrome DevTools Console on https://resobin.gymkhana.iitb.ac.in/courses
 * while you are logged in.
 * 
 * This script will:
 * 1. Prompt you to paste the content of running_2026_sem2.json
 * 2. Fetch course descriptions and reviews from ResoBin API
 * 3. Download the data as resobin_data.json
 * 
 * NOTE: This may take 5-10 minutes for 1004 courses due to rate limiting.
 */

(async function() {
  const BASE_URL = "https://resobin.gymkhana.iitb.ac.in/api";
  const BATCH_SIZE = 10;
  const DELAY_MS = 500;
  
  console.log("=== ResoBin Data Fetcher ===");
  console.log("Please paste the content of running_2026_sem2.json when prompted...");
  
  // Get running courses data
  let runningData;
  try {
    const txt = prompt("Paste the content of running_2026_sem2.json:");
    if (!txt) {
      console.error("No data provided. Aborting.");
      return;
    }
    runningData = JSON.parse(txt);
  } catch (e) {
    console.error("Failed to parse JSON:", e);
    return;
  }
  
  const courses = runningData.courses || [];
  console.log(`Found ${courses.length} courses in running_2026_sem2.json`);
  
  const resobinData = { courses: {} };
  let successCount = 0;
  let errorCount = 0;
  
  // Process courses in batches
  for (let i = 0; i < courses.length; i += BATCH_SIZE) {
    const batch = courses.slice(i, i + BATCH_SIZE);
    console.log(`Processing batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(courses.length / BATCH_SIZE)} (${i + 1}-${Math.min(i + BATCH_SIZE, courses.length)})...`);
    
    for (const course of batch) {
      // Normalize course code: "AE 152" -> "AE152"
      const code = String(course.code || "").replace(/\s+/g, "");
      
      if (!code) {
        console.warn(`Skipping course with no code:`, course);
        continue;
      }
      
      try {
        // Initialize course entry
        resobinData.courses[code] = {
          code: code,
          title: course.name || "",
          description: "",
          reviews: []
        };
        
        // Fetch course info (description)
        const infoRes = await fetch(`${BASE_URL}/courses/${code}`);
        if (infoRes.ok) {
          const info = await infoRes.json();
          if (info.description) {
            resobinData.courses[code].description = info.description;
          }
          if (info.title) {
            resobinData.courses[code].title = info.title;
          }
        }
        
        // Fetch reviews
        const revRes = await fetch(`${BASE_URL}/courses/${code}/reviews`);
        if (revRes.ok) {
          const revData = await revRes.json();
          // Handle different response formats
          const reviews = revData.results || revData.reviews || revData || [];
          resobinData.courses[code].reviews = Array.isArray(reviews) ? reviews : [];
        }
        
        successCount++;
        const reviewCount = resobinData.courses[code].reviews.length;
        console.log(`✓ ${code}: ${reviewCount} review${reviewCount !== 1 ? 's' : ''}`);
        
      } catch (e) {
        errorCount++;
        console.error(`✗ Error fetching ${code}:`, e.message);
        // Keep the course entry even if fetch failed (with empty data)
        if (!resobinData.courses[code]) {
          resobinData.courses[code] = {
            code: code,
            title: course.name || "",
            description: "",
            reviews: []
          };
        }
      }
    }
    
    // Delay between batches to avoid rate limiting
    if (i + BATCH_SIZE < courses.length) {
      console.log(`Waiting ${DELAY_MS}ms before next batch...`);
      await new Promise(r => setTimeout(r, DELAY_MS));
    }
  }
  
  // Download the JSON file
  console.log(`\n=== Fetch Complete ===`);
  console.log(`Success: ${successCount} courses`);
  console.log(`Errors: ${errorCount} courses`);
  console.log(`Total entries: ${Object.keys(resobinData.courses).length}`);
  console.log("Downloading resobin_data.json...");
  
  const blob = new Blob([JSON.stringify(resobinData, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "resobin_data.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  console.log("Done! Check your Downloads folder for resobin_data.json");
})();
