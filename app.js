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

function exactValue(cardId) {
  const value = $(cardId).dataset.rawValue;
  return value === undefined ? null : Number(value);
}

function readDistanceCard() {
  const exact = exactValue("remaining-distance-card");
  if (exact !== null) return exact;
  const text = $("remaining-distance").value.trim();
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text)) throw new RangeError("กรุณากรอกระยะทางมากกว่า 0");
  const distance = Number(text.replace(",", "."));
  if (!Number.isFinite(distance) || distance <= 0) throw new RangeError("กรุณากรอกระยะทางมากกว่า 0");
  return distance;
}

function readTimeCard() {
  const exact = exactValue("remaining-time-card");
  if (exact !== null) return exact;
  const parts = ["remaining-hours", "remaining-minutes", "remaining-seconds"].map((id) => $(id).value.trim());
  if (!parts.some(Boolean) || !parts.every((part) => part === "" || /^\d+$/.test(part))) throw new RangeError("กรุณากรอกเวลาให้ถูกต้อง");
  const [hours, minutes, seconds] = parts.map((part) => part === "" ? 0 : Number(part));
  if (minutes > 59 || seconds > 59) throw new RangeError("นาทีและวินาทีต้องอยู่ระหว่าง 0–59");
  const total = totalTime(hours, minutes, seconds);
  if (!Number.isSafeInteger(total) || total <= 0) throw new RangeError("กรุณากรอกเวลามากกว่า 0");
  return total;
}

function readPaceCard() {
  const exact = exactValue("remaining-pace-card");
  if (exact !== null) return exact;
  const parts = [$("remaining-pace-min").value.trim(), $("remaining-pace-sec").value.trim()];
  if (!parts.some(Boolean) || !parts.every((part) => part === "" || /^\d+$/.test(part))) throw new RangeError("กรุณากรอกเพซให้ถูกต้อง");
  const [minutes, seconds] = parts.map((part) => part === "" ? 0 : Number(part));
  if (seconds > 59) throw new RangeError("วินาทีของเพซต้องอยู่ระหว่าง 0–59");
  const pace = totalTime(0, minutes, seconds);
  if (!Number.isSafeInteger(pace) || pace <= 0) throw new RangeError("กรุณากรอกเพซมากกว่า 0");
  return pace;
}

function displayTimeCard(value) {
  const rounded = Math.round(value);
  $("remaining-hours").value = Math.floor(rounded / 3600);
  $("remaining-minutes").value = Math.floor((rounded % 3600) / 60);
  $("remaining-seconds").value = rounded % 60;
}

function displayPaceCard(value) {
  const rounded = Math.round(value);
  $("remaining-pace-min").value = Math.floor(rounded / 60);
  $("remaining-pace-sec").value = rounded % 60;
}

function calculateCard(target) {
  const error = $(`calc-${target}-error`);
  const cardId = `remaining-${target}-card`;
  try {
    let result;
    if (target === "pace") result = readTimeCard() / readDistanceCard();
    if (target === "time") result = readDistanceCard() * readPaceCard();
    if (target === "distance") result = readTimeCard() / readPaceCard();
    if (!Number.isFinite(result) || result <= 0 || !Number.isSafeInteger(Math.ceil(result))) throw new RangeError("ค่าที่กรอกมีขนาดเกินกว่าที่ระบบคำนวณได้");

    $(cardId).dataset.rawValue = String(result);
    if (target === "pace") displayPaceCard(result);
    if (target === "time") displayTimeCard(result);
    if (target === "distance") $("remaining-distance").value = result < 0.0005 ? "< 0.001" : result.toFixed(3);
    error.textContent = "";
  } catch (err) {
    error.textContent = err.message;
  }
}

document.querySelectorAll("[data-calculate]").forEach((button) => button.addEventListener("click", () => calculateCard(button.dataset.calculate)));
document.querySelectorAll("[data-clear]").forEach((button) => button.addEventListener("click", () => {
  const card = $(button.dataset.clear);
  card.querySelectorAll("input").forEach((input) => { input.value = ""; });
  delete card.dataset.rawValue;
  card.querySelector(".calc-error").textContent = "";
}));
document.querySelectorAll("#remaining-time-card input, #remaining-distance-card input, #remaining-pace-card input").forEach((input) => input.addEventListener("input", () => {
  delete input.closest(".calc-card").dataset.rawValue;
  input.closest(".calc-card").querySelector(".calc-error").textContent = "";
}));

const inputsByPanel = {
  pace: ["pace-distance", "pace-hours", "pace-minutes", "pace-seconds"],
  time: ["time-distance", "time-pace-min", "time-pace-sec"],
  distance: ["distance-hours", "distance-minutes", "distance-seconds", "distance-pace-min", "distance-pace-sec"]
};
const updateByPanel = { pace: updatePace, time: updateTime, distance: updateDistance, remaining: updateRemainingPace };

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
document.querySelectorAll(".preset-row button").forEach((button) => button.addEventListener("click", () => {
  const input = button.closest(".field")?.querySelector("input") || button.closest(".calc-card")?.querySelector("#remaining-distance");
  if (!input) return;
  input.value = button.dataset.distance;
  if (input.closest(".calc-card")) delete input.closest(".calc-card").dataset.rawValue;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}));

$("pace-chart-rows").innerHTML = Array.from({ length: 171 }, (_, index) => {
  const kph = (70 + index) / 10;
  const paceKm = 3600 / kph;
  const paceMile = paceKm * 1.609344;
  return `<tr><td>${kph.toFixed(1)}</td><td>${(kph / 1.609344).toFixed(2)}</td><td>${paceClock(paceKm)}</td><td>${paceClock(paceMile)}</td></tr>`;
}).join("");

function showView(view) {
  const calculator = view === "calculator";
  $("calculator-view").hidden = !calculator;
  $("pace-chart-view").hidden = calculator;
  $("show-calculator").classList.toggle("active", calculator);
  $("show-calculator").setAttribute("aria-pressed", String(calculator));
  $("show-chart").classList.toggle("active", !calculator);
  $("show-chart").setAttribute("aria-pressed", String(!calculator));
}

$("show-calculator").addEventListener("click", () => showView("calculator"));
$("show-chart").addEventListener("click", () => showView("chart"));
updatePace();
updateTime();
updateDistance();
