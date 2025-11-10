// Heuristics: look for patterns like "CPSC 221", "STAT 200", etc.
// Adjust selectors/regex as Workday changes.
const COURSE_REGEX = /\b([A-Z]{2,4})\s+(\d{3}[A-Z]?)\b/;

function findCourseOnPage() {
  // 1) Try prominent headers
  const candidates = [
    document.querySelector("h1, h2, [data-automation-id='pageHeaderTitle']"),
    ...Array.from(document.querySelectorAll("h1,h2,h3,td,span,div"))
  ].filter(Boolean);

  for (const el of candidates) {
    const text = (el.textContent || "").toUpperCase();
    const m = text.match(COURSE_REGEX);
    if (m) return { subject: m[1], course: m[2], anchor: el };
  }
  return null;
}

function ensurePanel(rootAfterEl) {
  if (document.getElementById("ubc-grades-panel")) return null;

  const wrap = document.createElement("div");
  wrap.id = "ubc-grades-panel";
  wrap.innerHTML = `
    <button id="ubc-grades-btn" class="ubc-grades-pill">Show Grades</button>
    <div id="ubc-grades-card" class="ubc-grades-card" style="display:none">
      <div class="ubc-grades-row" id="ubc-grades-meta"></div>
      <div class="ubc-grades-row"><strong>Average:</strong> <span id="ubc-avg">—</span></div>
      <div class="ubc-grades-row"><strong>Pass %:</strong> <span id="ubc-pass">—</span></div>
      <div class="ubc-grades-row"><strong>Distribution:</strong> <span id="ubc-dist">—</span></div>
      <div class="ubc-grades-row small" id="ubc-note"></div>
    </div>`;
  rootAfterEl.parentElement.insertBefore(wrap, rootAfterEl.nextSibling);
  return wrap;
}

async function main() {
  const detected = findCourseOnPage();
  if (!detected) return;

  const campus = "UBCV";        // or read from chrome.storage / options
  const yearsession = guessYearsession(); // e.g. "2025W" (fallback UI if unknown)

  const panel = ensurePanel(detected.anchor);
  if (!panel) return;

  panel.querySelector("#ubc-grades-btn").addEventListener("click", () => {
    const card = panel.querySelector("#ubc-grades-card");
    card.style.display = card.style.display === "none" ? "block" : "none";

    // lazy-load on first open
    if (!card.dataset.loaded) {
      card.dataset.loaded = "1";
      fetchCourseStats({ campus, yearsession, subject: detected.subject, course: detected.course }, card);
    }
  });
}

async function guessYearsession() {
  try {
    const res = await fetch("https://ubcgrades.com/api/v3/yearsessions/UBCV");
    const years = await res.json();
    return years[years.length - 1]; // latest available
  } catch {
    // fallback if fetch fails
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    return (m >= 5 && m <= 8) ? `${y}S` : `${y}W`;
  }
}

function fetchCourseStats({ campus, yearsession, subject, course }, card) {
  card.querySelector("#ubc-grades-meta").textContent = `${campus} · ${yearsession} · ${subject} ${course}`;
  chrome.runtime.sendMessage({
    type: "FETCH_GRADES",
    payload: { campus, yearsession, subject, course }
  }, (resp) => {
    const note = card.querySelector("#ubc-note");
    if (!resp?.ok) {
      note.textContent = `Failed to load data: ${resp?.error || "unknown error"}`;
      return;
    }

    // The v3 /grades response includes distributions per letter band.
    // Show quick summary; you can enhance with a canvas chart.
    const data = resp.data;

    // Example fields vary by endpoint; handle defensively:
    const avg = data?.average || data?.course_average || "—";
    const pass = data?.pass_percent ?? data?.pass_percentage ?? "—";
    const dist = data?.distribution || data?.distributions || data;

    card.querySelector("#ubc-avg").textContent = avg === "—" ? "—" : Number(avg).toFixed(2);
    card.querySelector("#ubc-pass").textContent = pass === "—" ? "—" : `${Number(pass).toFixed(1)}%`;
    card.querySelector("#ubc-dist").textContent = Array.isArray(dist) ? `[${dist.length} buckets]` : "See details";

    note.textContent = resp.cached ? "cached • from UBCGrades v3" : "from UBCGrades v3";
  });
}

main();
