const $ = (s) => document.querySelector(s);
$("#go").addEventListener("click", () => {
  const campus = $("#campus").value.trim().toUpperCase();
  const ys = $("#ys").value.trim().toUpperCase();
  const m = ($("#code").value.trim().toUpperCase()).match(/\b([A-Z]{2,4})\s+(\d{3}[A-Z]?)\b/);
  if (!m) {
    alert("Invalid code (try like 'CPSC 221')");
    return;
  }

  chrome.runtime.sendMessage({
    type: "FETCH_GRADES",
    payload: { campus, yearsession: ys, subject: m[1], course: m[2] }
  }, (resp) => {
    if (!resp?.ok) {
      alert(`Failed to load data: ${resp.error}`);
      return;
    }
    renderGrades(resp.data);
  });
});

function renderGrades(data) {
  const resultCard = $("#result-card");
  resultCard.style.display = "block";

  // Populate dropdown
  const select = $("#section-select");
  select.innerHTML = "";
  data.forEach((d, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = `${d.section} (${d.educators || "N/A"})`;
    select.appendChild(opt);
  });

  // Default to OVERALL section if present, else first
  let idx = data.findIndex((d) => d.section === "OVERALL");
  if (idx === -1) idx = 0;
  select.value = idx;

  // Initial render
  updateSection(data[idx]);

  // On section change
  select.onchange = () => updateSection(data[select.value]);
}

function updateSection(d) {
  $("#avg").textContent = d.average?.toFixed(2) ?? "—";
  $("#median").textContent = d.median ?? "—";
  $("#high").textContent = d.high ?? "—";
  $("#low").textContent = d.low ?? "—";
  $("#educator").textContent = d.educators ?? "—";

  renderDistributionChart(d.grades);
}

function renderDistributionChart(grades) {
  const ctx = $("#chart");
  ctx.innerHTML = "";

  const entries = Object.entries(grades || {}).sort((a, b) => {
    const aRange = a[0] === "<50%" ? 0 : parseInt(a[0]);
    const bRange = b[0] === "<50%" ? 0 : parseInt(b[0]);
    return aRange - bRange;
  });

  const max = Math.max(...entries.map(e => e[1]));
  
  ctx.style.display = "flex";
  ctx.style.alignItems = "flex-end";
  ctx.style.height = "200px"; 
  ctx.style.gap = "4px";
  
  entries.forEach(([range, count]) => {
    const bar = document.createElement("div");
    bar.style.width = "30px"; 
    bar.style.height = `${(count / max) * 100}%`; 
    bar.style.background = "#4CAF50";
    bar.title = `${range}: ${count}`;
    ctx.appendChild(bar);
  });
}







