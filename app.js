const $ = (id) => document.getElementById(id);
const numeric = (id) => Number($(id).value) || 0;
const pad = (n) => String(n).padStart(2, "0");
const clock = (seconds, withHours = true) => {
  seconds = Math.max(0, Math.round(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return withHours || h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
const paceClock = (seconds) => {
  seconds = Math.max(0, Math.round(seconds));
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
};
const totalTime = (h, m, s) => h * 3600 + m * 60 + s;

function renderSplits(targetId, pace, distance) {
  const marks = [1, 5, 10, 21.1].filter((d) => d < distance - 0.001);
  if (distance > 0) marks.push(distance);
  const unique = [...new Set(marks.map((d) => Math.round(d * 100) / 100))].slice(0, 8);
  $(targetId).innerHTML = unique.map((d) => `<div class="split-item"><span>${d === distance ? "จบระยะ" : `${d} กม.`}</span><strong>${clock(pace * d)}</strong></div>`).join("");
}

function updatePace() {
  const distance = numeric("pace-distance");
  const total = totalTime(numeric("pace-hours"), numeric("pace-minutes"), numeric("pace-seconds"));
  if (distance <= 0 || total <= 0) { $("pace-result").textContent = "—"; $("split-list").innerHTML = ""; return; }
  const pace = total / distance;
  $("pace-result").textContent = paceClock(pace);
  renderSplits("split-list", pace, distance);
}

function updateTime() {
  const distance = numeric("time-distance");
  const pace = totalTime(0, numeric("time-pace-min"), numeric("time-pace-sec"));
  if (distance <= 0 || pace <= 0) { $("time-result").textContent = "—"; $("time-splits").innerHTML = ""; return; }
  $("time-result").textContent = clock(pace * distance);
  renderSplits("time-splits", pace, distance);
}

function updateDistance() {
  const duration = totalTime(numeric("distance-hours"), numeric("distance-minutes"), numeric("distance-seconds"));
  const pace = totalTime(0, numeric("distance-pace-min"), numeric("distance-pace-sec"));
  $("distance-result").textContent = duration > 0 && pace > 0 ? (duration / pace).toFixed(2) : "—";
}

const inputsByPanel = {
  pace: ["pace-distance", "pace-hours", "pace-minutes", "pace-seconds"],
  time: ["time-distance", "time-pace-min", "time-pace-sec"],
  distance: ["distance-hours", "distance-minutes", "distance-seconds", "distance-pace-min", "distance-pace-sec"]
};
const updateByPanel = { pace: updatePace, time: updateTime, distance: updateDistance };

document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => {
  const key = tab.id.replace("tab-", "");
  document.querySelectorAll(".tab").forEach((item) => {
    const selected = item === tab;
    item.classList.toggle("active", selected);
    item.setAttribute("aria-selected", String(selected));
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    const selected = panel.id === `panel-${key}`;
    panel.classList.toggle("active", selected);
    panel.hidden = !selected;
  });
}));

Object.entries(inputsByPanel).forEach(([key, ids]) => ids.forEach((id) => $(id).addEventListener("input", updateByPanel[key])));
updatePace();
updateTime();
updateDistance();
