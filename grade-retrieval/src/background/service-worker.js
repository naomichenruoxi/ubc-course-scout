const API = "https://ubcgrades.com/api/v3";
const TTL_MS = 24 * 60 * 60 * 1000;

async function fetchJson(path) {
  const res = await fetch(`${API}${path}`, { credentials: "omit" });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

async function getCourseGrades(campus, yearsession, subj, course) {
  return fetchJson(`/grades/${campus}/${yearsession}/${subj}/${course}`);
}


chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type !== "FETCH_GRADES") return;

  const { campus, yearsession, subject, course } = msg.payload;
  const key = `v2:${campus}:${yearsession}:${subject}:${course}`;

  (async () => {
    try {
      const cached = (await chrome.storage.local.get(key))[key];
      if (cached && Date.now() - cached.savedAt < TTL_MS) {
        console.log("Using cached result for", key);
        sendResponse({ ok: true, data: cached.data });
        return;
      }

      // Otherwise, fetch new data
      const data = await getCourseGrades(campus, yearsession, subject, course);
      await chrome.storage.local.set({ [key]: { savedAt: Date.now(), data } });
      sendResponse({ ok: true, data });
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
  })();

  return true; 
});

