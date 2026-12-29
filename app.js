const $ = (id) => document.getElementById(id);
const numeric = (id) => {
  const input = $(id);
  return input.validity.valid ? input.valueAsNumber : NaN;
};
const pad = (n) => String(n).padStart(2, "0");
const updateCurrentTime = () => {
  const now = new Date();
  $("current-time").textContent = `ตอนนี้เวลา ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
};
updateCurrentTime();
setInterval(updateCurrentTime, 1000);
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
const validResult = (value) => value > 0 && value <= Number.MAX_SAFE_INTEGER;

function renderSplits(targetId, pace, distance, finishTime) {
  const marks = [1, 5, 10, 21.1].filter((d) => d < distance);
  marks.push(distance);
  $(targetId).innerHTML = marks.map((d) => {
    const label = d === distance ? "จบระยะ" : `${d} กม.`;
    const seconds = d === distance ? finishTime : pace * d;
    return `<div class="split-item"><span>${label}</span><strong>${clock(seconds)}</strong></div>`;
  }).join("");
}

function updatePace() {
  const distance = numeric("pace-distance");
  const total = totalTime(numeric("pace-hours"), numeric("pace-minutes"), numeric("pace-seconds"));
  const pace = validResult(distance) ? total / distance : NaN;
  if (!validResult(pace)) {
    $("pace-result").textContent = "—";
    $("split-list").innerHTML = "";
    return;
  }
  $("pace-result").textContent = paceClock(pace);
  renderSplits("split-list", pace, distance, total);
}

function updateTime() {
  const distance = numeric("time-distance");
  const pace = totalTime(0, numeric("time-pace-min"), numeric("time-pace-sec"));
  const total = pace * distance;
  if (!validResult(total)) {
    $("time-result").textContent = "—";
    $("time-splits").innerHTML = "";
    return;
  }
  $("time-result").textContent = clock(total);
  renderSplits("time-splits", pace, distance, total);
}

function updateDistance() {
  const duration = totalTime(numeric("distance-hours"), numeric("distance-minutes"), numeric("distance-seconds"));
  const pace = totalTime(0, numeric("distance-pace-min"), numeric("distance-pace-sec"));
  const distance = duration / pace;
  $("distance-result").textContent = validResult(distance) ? distance.toFixed(2) : "—";
}

function exactValue(cardId) {
  const value = $(cardId).dataset.rawValue;
  return value === undefined ? null : Number(value);
}

const calcGroups = {
  time: { card: "remaining-time-card", error: "calc-time-error", inputs: ["remaining-hours", "remaining-minutes", "remaining-seconds"], label: "เวลา" },
  distance: { card: "remaining-distance-card", error: "calc-distance-error", inputs: ["remaining-distance"], label: "ระยะทาง" },
  pace: { card: "remaining-pace-card", error: "calc-pace-error", inputs: ["remaining-pace-min", "remaining-pace-sec"], label: "เพซ" }
};

function setInputHighlight(id, highlighted) {
  $(id).closest(".input-wrap").classList.toggle("input-missing", highlighted);
}

function validationError(group, inputIds, message) {
  inputIds.forEach((id) => setInputHighlight(id, true));
  $(group.error).textContent = message;
  throw new RangeError(message);
}

function clearCalcHighlights() {
  Object.values(calcGroups).forEach((group) => {
    group.inputs.forEach((id) => setInputHighlight(id, false));
    $(group.error).textContent = "";
  });
}

function missingInputsFor(target) {
  const required = target === "pace" ? ["time", "distance"] : target === "time" ? ["distance", "pace"] : ["time", "pace"];
  const missing = required.filter((name) => calcGroups[name].inputs.every((id) => !$(id).value.trim()));
  missing.forEach((name) => {
    const group = calcGroups[name];
    group.inputs.forEach((id) => setInputHighlight(id, true));
    $(group.error).textContent = `กรุณากรอก${group.label}ที่ต้องใช้คำนวณ`;
  });
  return missing.length > 0;
}

function readDistanceCard() {
  const exact = exactValue("remaining-distance-card");
  if (exact !== null) return exact;
  const text = $("remaining-distance").value.trim();
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text)) validationError(calcGroups.distance, ["remaining-distance"], "กรุณากรอกระยะทางให้ถูกต้อง");
  const distance = Number(text.replace(",", "."));
  if (!Number.isFinite(distance) || distance <= 0) validationError(calcGroups.distance, ["remaining-distance"], "ระยะทางต้องมากกว่า 0");
  return distance;
}

function readTimeCard() {
  const exact = exactValue("remaining-time-card");
  if (exact !== null) return exact;
  const parts = ["remaining-hours", "remaining-minutes", "remaining-seconds"].map((id) => $(id).value.trim());
  const malformed = parts.flatMap((part, index) => part !== "" && !/^\d+$/.test(part) ? [calcGroups.time.inputs[index]] : []);
  if (malformed.length) validationError(calcGroups.time, malformed, "กรุณากรอกเวลาเป็นจำนวนเต็ม");
  const [hours, minutes, seconds] = parts.map((part) => part === "" ? 0 : Number(part));
  if (minutes > 59) validationError(calcGroups.time, ["remaining-minutes"], "นาทีต้องอยู่ระหว่าง 0–59");
  if (seconds > 59) validationError(calcGroups.time, ["remaining-seconds"], "วินาทีต้องอยู่ระหว่าง 0–59");
  const total = totalTime(hours, minutes, seconds);
  if (!Number.isSafeInteger(total) || total <= 0) validationError(calcGroups.time, calcGroups.time.inputs, "เวลาต้องมากกว่า 0 และอยู่ในช่วงที่คำนวณได้");
  return total;
}

function readPaceCard() {
  const exact = exactValue("remaining-pace-card");
  if (exact !== null) return exact;
  const parts = [$("remaining-pace-min").value.trim(), $("remaining-pace-sec").value.trim()];
  const malformed = parts.flatMap((part, index) => part !== "" && !/^\d+$/.test(part) ? [calcGroups.pace.inputs[index]] : []);
  if (malformed.length) validationError(calcGroups.pace, malformed, "กรุณากรอกเพซเป็นจำนวนเต็ม");
  const [minutes, seconds] = parts.map((part) => part === "" ? 0 : Number(part));
  if (seconds > 59) validationError(calcGroups.pace, ["remaining-pace-sec"], "วินาทีของเพซต้องอยู่ระหว่าง 0–59");
  const pace = totalTime(0, minutes, seconds);
  if (!Number.isSafeInteger(pace) || pace <= 0) validationError(calcGroups.pace, calcGroups.pace.inputs, "เพซต้องมากกว่า 0 และอยู่ในช่วงที่คำนวณได้");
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
  const cardId = `remaining-${target}-card`;
  clearCalcHighlights();
  if (missingInputsFor(target)) return;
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
  } catch (err) {
    const targetError = $(`calc-${target}-error`);
    if (!Object.values(calcGroups).some((group) => $(group.error).textContent)) targetError.textContent = err.message;
  }
}

document.querySelectorAll("[data-calculate]").forEach((button) => button.addEventListener("click", () => calculateCard(button.dataset.calculate)));
document.querySelectorAll("[data-clear]").forEach((button) => button.addEventListener("click", () => {
  const card = $(button.dataset.clear);
  card.querySelectorAll("input").forEach((input) => { input.value = ""; setInputHighlight(input.id, false); });
  delete card.dataset.rawValue;
  card.querySelector(".calc-error").textContent = "";
}));
document.querySelectorAll("#remaining-time-card input, #remaining-distance-card input, #remaining-pace-card input").forEach((input) => input.addEventListener("input", () => {
  const card = input.closest(".calc-card");
  delete card.dataset.rawValue;
  card.querySelectorAll("input").forEach((field) => setInputHighlight(field.id, false));
  card.querySelector(".calc-error").textContent = "";
}));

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

Object.entries(inputsByPanel).forEach(([key, ids]) => ids.forEach((id) => {
  const input = $(id);
  input.addEventListener("input", () => {
    const field = input.closest(".field");
    field.classList.toggle("invalid", Boolean(field.querySelector("input:invalid")));
    updateByPanel[key]();
  });
}));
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
