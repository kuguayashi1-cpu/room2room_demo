import { PROFILES, awardFor, LETTERS, pickRoomEnding, roomQuote } from "./content.js?v=34";
import { mountQuestion, collectAnswer } from "./quiz.js?v=36";
import { openStarMap, closeStarMap, starStat } from "./starmap.js?v=45";

const $ = (id) => document.getElementById(id);

export function setLoadProgress(ratio) {
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  $("bar-fill").style.width = `${pct}%`;
  $("load-text").textContent = `載入中 ${pct}%`;
}

export function hideLoad() {
  const node = $("load");
  node.classList.add("out");
  setTimeout(() => { node.hidden = true; }, 620);
}

export function setTimer(text, urgent) {
  const node = $("clock");
  const parts = String(text || "15:00").split(":");
  const min = $("clock-min");
  const sec = $("clock-sec");
  if (min && sec) {
    min.textContent = parts[0] || "15";
    sec.textContent = parts[1] || "00";
  } else {
    node.textContent = text;
  }
  node.classList.toggle("urgent", urgent);
}

export function setCover(on) {
  document.body.classList.toggle("cover", !!on);
}

export function setSkyClock(on) {
  document.body.classList.toggle("sky-clock", !!on);
}

export function setScene(label) {
  $("scene-label").textContent = label;
}

export function setPrompt(text) {
  $("prompt").textContent = text || "";
  $("prompt-bar").hidden = !text && !$("prompt-actions").childElementCount;
}

export function setAudioLabel(on) {
  $("audio-text").textContent = on ? "聲音 開" : "聲音 關";
}

export function fadeOut() {
  $("veil").classList.add("on");
  return new Promise((resolve) => setTimeout(resolve, 420));
}

export function fadeIn() {
  $("veil").classList.remove("on");
}

let awardHolding = false;

export function hidePanels() {
  closeStarMap();
  ["intro", "question", "award", "review", "report", "key-dialog", "mirror-bar", "choice", "ending", "toast", "dossier", "letter", "viewer", "starmap"].forEach((id) => {
    if (id === "award" && awardHolding) return;
    $(id).hidden = true;
  });
  openProfile = null;
  $("prompt-actions").replaceChildren();
  $("cue").style.opacity = "0";
}

let openProfile = null;

export function showDossier(role) {
  const profile = PROFILES[role];
  if (!profile) return false;
  openProfile = role;
  $("d-kicker").textContent = `${profile.index} / ${profile.en}`;
  $("d-name").textContent = profile.name;
  $("d-role").textContent = profile.role;
  $("d-body").textContent = profile.body;
  $("d-tip").textContent = `溫馨提示：${profile.tip}`;
  $("dossier").hidden = false;
  return true;
}

export function hideDossier() {
  openProfile = null;
  $("dossier").hidden = true;
}

export function dossierRole() {
  return openProfile;
}

export function showIntro() {
  $("intro").hidden = false;
  const note = $("star-intro");
  if (note) note.textContent = starStat();
  setPrompt("");
}

export function showStarMap() {
  openStarMap();
}

export function hideStarMap() {
  closeStarMap();
}

export function prepareQuestion(index) {
  mountQuestion(index);
  setPrompt("");
}

export function answerValue() {
  return collectAnswer().text;
}

export function answerExtra() {
  return collectAnswer().extra;
}

export function showLetter(id) {
  const letter = LETTERS.find((item) => item.id === id);
  if (!letter) return;
  $("letter-title").textContent = letter.title;
  $("letter-body").textContent = letter.body;
  $("letter-back").textContent = letter.back;
  $("letter").hidden = false;
}

export function hideLetter() {
  $("letter").hidden = true;
}

export function openViewer(src) {
  const video = $("viewer-video");
  video.src = src;
  video.muted = false;
  $("viewer").hidden = false;
  video.play().catch(() => {});
}

export function closeViewer() {
  const video = $("viewer-video");
  video.pause();
  $("viewer").hidden = true;
}

export function brighten() {
  $("dawn").classList.add("on");
}

export function reveal() {
  $("dawn").classList.remove("on");
}

export function hideChoice() {
  $("choice").hidden = true;
}

export function setDraft(text) {
  const field = $("q-input");
  if (field) field.value = text;
}

export function onDraft(fn) {
  const field = $("q-input");
  if (field) field.addEventListener("input", fn);
}

export function toast(text) {
  const node = $("toast");
  node.textContent = text;
  node.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { node.hidden = true; }, 2600);
}

export function showAward(count) {
  const award = awardFor(count);
  awardHolding = true;
  $("question").hidden = true;
  $("award-title-zh").textContent = award.zh;
  $("award-title-en").textContent = award.en;
  $("award-extra").hidden = !award.special;
  $("award").hidden = false;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      awardHolding = false;
      $("award").hidden = true;
      $("award-continue").removeEventListener("click", finish);
      $("award-close").removeEventListener("click", finish);
      resolve();
    };
    $("award-continue").addEventListener("click", finish);
    $("award-close").addEventListener("click", finish);
  });
}

export function showReview() {
  $("review").hidden = false;
  return new Promise((resolve) => {
    const finish = () => {
      $("review").hidden = true;
      $("review-continue").removeEventListener("click", finish);
      resolve();
    };
    $("review-continue").addEventListener("click", finish);
  });
}

export function showKeyDialog() {
  $("key-dialog").hidden = false;
  setPrompt("");
}

export function showEnterNext() {
  const actions = $("prompt-actions");
  actions.replaceChildren();
  const button = document.createElement("button");
  button.type = "button";
  button.id = "enter-next";
  button.textContent = "進入";
  actions.appendChild(button);
  setPrompt("找到鑰匙了。要進入下一個房間嗎？");
  return button;
}

export function showMirrorTools(canFinish) {
  $("mirror-bar").hidden = false;
  $("finish-mirror").disabled = !canFinish;
  setPrompt("在鏡面上畫");
}

export function setFinishEnabled(on) {
  $("finish-mirror").disabled = !on;
}

export function showChoice() {
  $("choice").hidden = false;
  setPrompt("");
}

export function showEnding() {
  $("ending").hidden = false;
  setPrompt("");
}

export function moveCue(x, y, text) {
  const cue = $("cue");
  if (!text) {
    cue.style.opacity = "0";
    return;
  }
  cue.textContent = text;
  cue.style.left = `${x + 14}px`;
  cue.style.top = `${y - 12}px`;
  cue.style.opacity = "1";
}

export function bindClick(id, fn) {
  $(id).addEventListener("click", fn);
}

function drawRoomDiagram(canvas, shape, marks) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.strokeStyle = "#425066";
  ctx.lineWidth = 3;
  ctx.fillRect(48, 36, w - 96, h - 72);
  ctx.strokeRect(48, 36, w - 96, h - 72);
  ctx.lineWidth = 2;
  if (shape !== "noexit") ctx.strokeRect(w / 2 - 22, h - 72, 44, 36);
  const windowOn = shape === "neverhad" ? !!(marks && marks.window) : shape !== "nowindow" && shape !== "noexit";
  if (windowOn) ctx.strokeRect(w - 150, 58, 52, 36);
  if (shape === "childhood" || (marks && marks.bed)) ctx.strokeRect(78, h - 118, 96, 36);
  if (shape === "lost") {
    ctx.beginPath();
    ctx.moveTo(70, 50);
    ctx.lineTo(150, 78);
    ctx.lineTo(120, 120);
    ctx.stroke();
  }
  if (shape === "lastnight") {
    ctx.beginPath();
    ctx.arc(120, 78, 16, 0.4, Math.PI * 1.7);
    ctx.stroke();
  }
  if (shape === "letter" || (marks && marks.lamp)) {
    ctx.strokeRect(w - 150, 112, 40, 28);
    ctx.beginPath();
    ctx.moveTo(w - 150, 126);
    ctx.lineTo(w - 130, 140);
    ctx.lineTo(w - 110, 126);
    ctx.stroke();
  }
  if (shape === "redacted") {
    ctx.fillStyle = "#425066";
    ctx.fillRect(90, 78, 180, 10);
    ctx.fillRect(90, 100, 120, 10);
  }
  if (marks && marks.label) {
    ctx.fillStyle = "#425066";
    ctx.font = "28px Microsoft JhengHei, sans-serif";
    ctx.fillText(marks.label.slice(0, 18), 86, 92);
  }
}

function field(placeholder) {
  const input = document.createElement("textarea");
  input.placeholder = placeholder;
  input.maxLength = 80;
  return input;
}

function button(label, primary) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = primary ? "primary" : "ghost";
  node.textContent = label;
  return node;
}

export function showRoomReport(records) {
  const ending = pickRoomEnding(records);
  const quote = roomQuote(records);
  const hash = Math.abs(ending.id.split("").reduce((n, ch) => n + ch.charCodeAt(0), quote.length + 17));
  $("question").hidden = true;
  $("report-no").textContent = `ARCHIVE NO. R2R-${String(hash).padStart(4, "0")} · 屬於這一次回答`;
  $("report-title").textContent = ending.cn;
  $("report-en").textContent = ending.en;
  $("report-desc").textContent = quote ? `${ending.desc}\n\n你留下的一句：「${quote}」` : ending.desc;
  const play = $("report-play");
  play.replaceChildren();
  const canvas = $("report-shape");
  const marks = {};
  const redraw = () => drawRoomDiagram(canvas, ending.shape, marks);
  redraw();
  if (ending.play === "place") {
    const input = field(ending.id === "childhood" ? "留下一件東西的名字" : "想放進這間房間的一句話");
    const put = button("放進去", true);
    put.addEventListener("click", () => {
      const text = input.value.trim();
      if (!text) return;
      marks.label = text;
      if (ending.id === "childhood") marks.bed = true;
      redraw();
      put.disabled = true;
    });
    play.append(input, put);
  } else if (ending.play === "fade") {
    const input = field("寫一句正在離開的話");
    const put = button("讓它消失", true);
    put.addEventListener("click", () => {
      const text = input.value.trim();
      if (!text) return;
      put.disabled = true;
      input.disabled = true;
      const line = document.createElement("p");
      line.className = "serif";
      play.append(line);
      const chars = text.split("");
      let step = 0;
      const timer = setInterval(() => {
        step += 1;
        line.textContent = chars.map((ch, i) => (i < step ? "　" : ch)).join("");
        if (step >= chars.length) clearInterval(timer);
      }, 160);
    });
    play.append(input, put);
  } else if (ending.play === "hold") {
    const hold = button("按住，讓時間存在", true);
    const bar = document.createElement("div");
    bar.className = "hold-bar";
    const fill = document.createElement("div");
    fill.className = "hold-fill";
    bar.append(fill);
    const note = document.createElement("p");
    note.className = "serif";
    let start = 0;
    let frame = 0;
    const stop = (ok) => {
      if (!start) return;
      cancelAnimationFrame(frame);
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      start = 0;
      hold.disabled = true;
      note.textContent = ok ? `你守住了 ${seconds} 秒。房間裡沒有別人看見。` : `你在第 ${seconds} 秒鬆開了。`;
    };
    const tick = () => {
      const p = Math.min((performance.now() - start) / 3000, 1);
      fill.style.width = `${p * 100}%`;
      if (p >= 1) stop(true);
      else frame = requestAnimationFrame(tick);
    };
    hold.addEventListener("pointerdown", (event) => {
      if (start || hold.disabled) return;
      event.preventDefault();
      start = performance.now();
      tick();
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((name) => hold.addEventListener(name, () => stop(false)));
    play.append(hold, bar, note);
  } else if (ending.play === "toggles") {
    const row = document.createElement("div");
    row.className = "chip-row";
    [["窗", "window"], ["床", "bed"], ["燈", "lamp"]].forEach(([label, key]) => {
      const chip = button(label, false);
      chip.addEventListener("click", () => {
        marks[key] = !marks[key];
        chip.classList.toggle("primary", marks[key]);
        chip.classList.toggle("ghost", !marks[key]);
        redraw();
      });
      row.append(chip);
    });
    play.append(row);
  } else if (ending.play === "keyhole") {
    const hole = document.createElement("div");
    hole.className = "keyhole";
    const line = document.createElement("p");
    line.className = "serif";
    line.textContent = quote || "鎖孔後面只有一句沒有署名的話：我曾經也在這裡。";
    hole.append(line);
    const aim = (event) => {
      const rect = hole.getBoundingClientRect();
      hole.style.setProperty("--x", `${event.clientX - rect.left}px`);
      hole.style.setProperty("--y", `${event.clientY - rect.top}px`);
    };
    hole.addEventListener("pointermove", aim);
    hole.addEventListener("pointerdown", aim);
    play.append(hole);
  } else if (ending.play === "echo") {
    const input = field("留下半句夢話");
    const put = button("讓它重複", true);
    put.addEventListener("click", () => {
      const text = input.value.trim();
      if (!text) return;
      put.disabled = true;
      const echo = document.createElement("p");
      echo.className = "serif";
      const tail = text.slice(-4);
      echo.textContent = `${tail}……${tail}……${tail.slice(-2)}……`;
      play.append(echo);
    });
    play.append(input, put);
  } else if (ending.play === "stay") {
    const row = document.createElement("div");
    row.className = "chip-row";
    const note = document.createElement("p");
    note.className = "serif";
    ["三分鐘", "一整夜", "先不離開"].forEach((label) => {
      const chip = button(label, false);
      chip.addEventListener("click", () => {
        note.textContent = `你選擇了${label}。門還在，但它不催你。`;
        marks.label = label;
        redraw();
      });
      row.append(chip);
    });
    play.append(row, note);
  } else if (ending.play === "redact") {
    const source = quote || "有一句話曾經寫在這裡。";
    const hidden = source.replace(/[^\s，。]/g, "█");
    const line = document.createElement("p");
    line.className = "serif";
    line.textContent = hidden;
    const peek = button("看回原文", false);
    peek.addEventListener("click", () => {
      const open = line.textContent === source;
      line.textContent = open ? hidden : source;
      peek.textContent = open ? "看回原文" : "再塗上";
    });
    play.append(line, peek);
  } else if (ending.play === "letter") {
    const input = field("寫給這間房間的一句話");
    const put = button("封好，寄出", true);
    const note = document.createElement("p");
    note.className = "serif";
    put.addEventListener("click", () => {
      const text = input.value.trim();
      if (!text) return;
      put.disabled = true;
      input.disabled = true;
      note.textContent = "回信將在 3 秒後抵達。";
      let left = 3;
      const timer = setInterval(() => {
        left -= 1;
        if (left > 0) {
          note.textContent = `回信將在 ${left} 秒後抵達。`;
          return;
        }
        clearInterval(timer);
        note.textContent = `回信：我讀到了「${text.slice(0, 24)}」。房間把它收在沒有地址的那一側。`;
      }, 1000);
    });
    play.append(input, put, note);
  }
  $("report").hidden = false;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      $("report").hidden = true;
      $("report-next").removeEventListener("click", finish);
      $("report-close").removeEventListener("click", finish);
      resolve();
    };
    $("report-next").addEventListener("click", finish);
    $("report-close").addEventListener("click", finish);
  });
}
