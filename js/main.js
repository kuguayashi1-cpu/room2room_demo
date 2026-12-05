import { ST, story, loadStory, saveStory, clearStory } from "./story.js?v=41";
import { remainingMs, formatTime } from "./timer.js?v=41";
import { audio } from "./audio.js?v=39";
import { loadAssetMap } from "./assets.js?v=14";
import { createWorld } from "./world.js?v=63";
import { QUESTIONS, maybeSystemMessage } from "./content.js?v=34";
import * as ui from "./ui.js?v=49";

const pointer = { x: -9999, y: -9999, active: false };
let world;
let modeLock = false;
let queued = null;
let inputLock = false;
let choosing = false;
let drawing = false;

async function boot() {
  try { sessionStorage.removeItem("room2room-boot-error"); } catch (e) { /* ignore */ }
  loadStory();
  const map = await loadAssetMap();
  const canvas = document.getElementById("view");
  world = await createWorld(canvas, map, ui.setLoadProgress);
  world.onWater = (levels) => audio.setWater(levels);
  world.onShake = () => {
    document.body.classList.add("shake");
    setTimeout(() => document.body.classList.remove("shake"), 560);
  };
  ui.setLoadProgress(1);
  await new Promise((resolve) => setTimeout(resolve, 700));
  ui.hideLoad();
  const wakeIntro = () => { if (world) world.warmIntro(); };
  if (window.requestIdleCallback) window.requestIdleCallback(wakeIntro, { timeout: 900 });
  else window.setTimeout(wakeIntro, 280);
  ui.setAudioLabel(story.audioOn !== false);
  bind(canvas);
  window.addEventListener("pointerdown", () => {
    if (audio.ctx || story.audioOn === false) return;
    audio.unlock(true);
    ui.setAudioLabel(true);
  }, { once: true });
  window.addEventListener("resize", () => world.resize());
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => world.resize());
  if (story.startedAt && remainingMs() <= 0 && !story.endingTriggered) {
    story.endingTriggered = true;
    story.endingReason = "timer";
    story.endedAt = story.startedAt + 15 * 60 * 1000;
    saveStory();
  }
  if (story.endingTriggered || story.state === ST.ENDING) {
    story.endingTriggered = false;
    story.endedAt = null;
    story.startedAt = null;
    story.state = ST.INTRO;
    saveStory();
  }
  const initial = story.state;
  await enter(initial, false);
  requestAnimationFrame(loop);
  if (initial === ST.PILLOW_INTERACTION) {
    await world.playPillow();
    endExperience("pillow");
  } else if (initial === ST.HAMMER_INTERACTION) {
    await world.playHammer();
    endExperience("hammer");
  }
}

function loop() {
  requestAnimationFrame(loop);
  const ms = remainingMs();
  ui.setTimer(formatTime(ms), ms <= 60000 && !!story.startedAt);
  if (story.startedAt && !story.endingTriggered && ms <= 0) endExperience("timer");
  if (world) world.update(pointer);
}

async function enter(state, animate = true) {
  if (modeLock) {
    queued = state;
    return;
  }
  if (story.endingTriggered && state !== ST.ENDING) return;
  if (story.state === state && animate) return;
  modeLock = true;
  try {
    if (animate) await ui.fadeOut();
    story.state = state;
    saveStory();
    apply(state);
    if (animate) ui.fadeIn();
  } finally {
    modeLock = false;
  }
  if (story.endingTriggered && story.state !== ST.ENDING) {
    queued = null;
    await enter(ST.ENDING, true);
  } else if (queued) {
    const next = queued;
    queued = null;
    await enter(next, true);
  }
}

function noteRoom(state) {
  const map = {
    [ST.ROOM_01]: "01",
    [ST.ROOM_02]: "02",
    [ST.KEY_FOUND]: "02",
    [ST.QUESTION_ROOM]: "03",
    [ST.ROOM_04]: "04",
    [ST.PILLOW_INTERACTION]: "04",
    [ST.HAMMER_INTERACTION]: "04"
  };
  const roomId = map[state];
  if (!roomId) return;
  if (!story.visits) story.visits = [];
  const last = story.visits[story.visits.length - 1];
  if (last && last.roomId === roomId) return;
  story.visits.push({ roomId, at: Date.now() });
  saveStory();
}

function noteTrace(role) {
  const map = {
    [ST.ROOM_01]: "01",
    [ST.ROOM_02]: "02",
    [ST.KEY_FOUND]: "02",
    [ST.QUESTION_ROOM]: "03",
    [ST.ROOM_04]: "04"
  };
  const roomId = map[story.state];
  if (!roomId || !role) return;
  if (!story.traces) story.traces = [];
  story.traces.push({ roomId, role, at: Date.now() });
  if (story.traces.length > 80) story.traces.shift();
  saveStory();
}

function apply(state) {
  ui.hidePanels();
  ui.setCover(state === ST.INTRO);
  ui.setSkyClock(state === ST.ROOM_02 || state === ST.KEY_FOUND);
  noteRoom(state);
  if (state === ST.INTRO) {
    world.setMode("intro", false);
    ui.showIntro();
    ui.setScene("開場");
    audio.setRoom("room2");
  } else if (state === ST.ROOM_01) {
    world.setMode("room1", true);
    ui.setScene("01");
    ui.setPrompt(window.matchMedia("(pointer: coarse)").matches
      ? "雙擊物件看介紹。再雙擊鏡子，進入下一間。"
      : "點擊物件。再點一次鏡子，進入下一間。");
    audio.setRoom("room1");
  } else if (state === ST.ROOM_02) {
    world.setMode("room2", true);
    ui.setScene("02");
    audio.setRoom("room2");
    if (story.keyFound) ui.showEnterNext().addEventListener("click", () => enter(ST.QUESTION_ROOM));
    else ui.setPrompt(window.matchMedia("(pointer: coarse)").matches
      ? "雙擊物件看介紹。再雙擊鑰匙。"
      : "點擊物件。再點一次鑰匙。");
  } else if (state === ST.KEY_FOUND) {
    world.setMode("room2", true);
    ui.setScene("02");
    audio.setRoom("room2");
    ui.showKeyDialog();
    } else if (state === ST.QUESTION_ROOM) {
    world.setMode("questions", false);
    ui.setScene("03");
    audio.setRoom("other");
    if (story.questionIndex >= 10) finishQuestions();
    else openQuestion();
  } else if (state === ST.ROOM_04) {
    world.setMode("room4", true);
    world.importMirror(story.mirrorPNG);
    ui.setScene("04");
    audio.setRoom("room1");
    if (story.room4Phase === "choice") {
      world.showChoice(true);
      ui.showChoice();
    } else {
      world.showChoice(false);
      ui.showMirrorTools(story.mirrorStrokes >= 1);
    }
  } else if (state === ST.PILLOW_INTERACTION || state === ST.HAMMER_INTERACTION) {
    world.setMode("room4", false);
    world.showChoice(true);
    ui.setScene("04");
    ui.setPrompt(state === ST.PILLOW_INTERACTION ? "枕頭" : "錘子");
    audio.setRoom("room1");
  } else if (state === ST.ENDING) {
    returnHome();
  }
}

function returnHome() {
  story.endingTriggered = false;
  story.endingReason = null;
  story.endedAt = null;
  story.startedAt = null;
  story.questionIndex = 0;
  story.skipCount = 0;
  story.records = [];
  story.keyFound = false;
  story.room4Phase = "draw";
  story.mirrorStrokes = 0;
  story.mirrorPNG = "";
  inputLock = false;
  choosing = false;
  drawing = false;
  seen.clear();
  world.cancelPlay();
  world.showChoice(false);
  world.resetMirror();
  world.thaw();
  saveStory();
  enter(ST.INTRO, false);
}

function endExperience(reason) {
  if (story.endingTriggered) return;
  story.endingTriggered = true;
  story.endingReason = reason;
  story.endedAt = Date.now();
  story.state = ST.ENDING;
  saveStory();
  world.cancelPlay();
  inputLock = true;
  ui.hidePanels();
  ui.brighten();
  audio.setRoom("other");
  window.setTimeout(() => {
    returnHome();
    ui.reveal();
  }, 1700);
}

function openQuestion() {
  ui.prepareQuestion(story.questionIndex);
}

async function finishQuestions() {
  if (story.skipCount >= QUESTIONS.length) {
    inputLock = true;
    await ui.showAward(QUESTIONS.length);
    inputLock = false;
  }
  if (story.endingTriggered) return;
  inputLock = true;
  await ui.showRoomReport(story.records);
  inputLock = false;
  if (!story.endingTriggered) enter(ST.ROOM_04);
}

function afterQuestion(message) {
  if (story.endingTriggered) return;
  if (story.questionIndex >= QUESTIONS.length) {
    finishQuestions();
    return;
  }
  openQuestion();
  if (message) ui.toast(message);
}

function submitAnswer() {
  if (inputLock || story.state !== ST.QUESTION_ROOM || story.endingTriggered) return;
  story.records.push({ index: story.questionIndex, skipped: false, text: ui.answerValue(), extra: ui.answerExtra() });
  story.questionIndex += 1;
  saveStory();
  afterQuestion(maybeSystemMessage());
}

function skipQuestion() {
  if (inputLock || story.state !== ST.QUESTION_ROOM || story.endingTriggered) return;
  story.skipCount += 1;
  story.records.push({ index: story.questionIndex, skipped: true, text: "" });
  story.questionIndex += 1;
  saveStory();
  afterQuestion(null);
}

async function choose(which) {
  if (choosing || story.endingTriggered) return;
  if (story.state !== ST.ROOM_04 || story.room4Phase !== "choice") return;
  choosing = true;
  story.room4Phase = "draw";
  const next = which === "pillow" ? ST.PILLOW_INTERACTION : ST.HAMMER_INTERACTION;
  await enter(next);
  if (story.endingTriggered) return;
  if (which === "pillow") await world.playPillow();
  else await world.playHammer();
  if (!story.endingTriggered) endExperience(which);
}

const seen = new Set();
let lastPick = 0;
let lastVideo = 0;
let lastPointerType = "mouse";

function onClick(x, y) {
  if (inputLock || story.endingTriggered || modeLock) return;
  const now = performance.now();
  if (now - lastPick < 40) return;
  lastPick = now;
  if (ui.dossierRole()) {
    ui.hideDossier();
    world.reform();
    return;
  }
  if (story.state === ST.ROOM_04 && story.room4Phase !== "choice") return;
  const hit = world.pick(x, y);
  if (!hit || !hit.role || hit.role === "mirrorDraw" || hit.role === "miniatureRoom") return;
  if (hit.role === "clip") {
    noteTrace("clip");
    const stamp = performance.now();
    if (lastPointerType === "touch" || stamp - lastVideo < 420) ui.openViewer(hit.src || "media/video1.mp4");
    lastVideo = stamp;
    return;
  }
  if (String(hit.role).startsWith("tissue")) {
    noteTrace(hit.role);
    ui.showLetter(hit.role);
    return;
  }
  const exploring = story.state === ST.ROOM_01 || story.state === ST.ROOM_02 || story.state === ST.KEY_FOUND || story.state === ST.ROOM_04;
  if (!exploring) return;
  const role = hit.role;
  if (!seen.has(role)) {
    seen.add(role);
    noteTrace(role);
    world.disperse(role);
    ui.showDossier(role);
    return;
  }
  world.reform();
  if (story.state === ST.ROOM_01 && role === "mirror") enter(ST.ROOM_02);
  else if ((story.state === ST.ROOM_02 || story.state === ST.KEY_FOUND) && role === "key") {
    story.keyFound = true;
    world.showKey();
    saveStory();
    enter(ST.KEY_FOUND);
  } else if (story.state === ST.ROOM_04 && story.room4Phase === "choice") {
    if (role === "pillow") choose("pillow");
    if (role === "hammer") choose("hammer");
  }
}

function bind(canvas) {
  ui.bindClick("start-btn", () => {
    if (world) world.primeClips();
    story.startedAt = story.startedAt || Date.now();
    story.audioOn = story.audioOn !== false;
    saveStory();
    audio.unlock(story.audioOn);
    ui.setAudioLabel(story.audioOn);
    enter(ST.ROOM_01);
  });
  ui.bindClick("star-btn", () => ui.showStarMap());
  ui.bindClick("star-mini", () => ui.showStarMap());
  ui.bindClick("star-close", () => ui.hideStarMap());
  ui.bindClick("audio-btn", () => {
    const next = !audio.enabled;
    if (!audio.ctx) audio.unlock(next);
    else audio.setEnabled(next);
    story.audioOn = next;
    saveStory();
    ui.setAudioLabel(next);
  });
  ui.bindClick("q-submit", submitAnswer);
  ui.bindClick("letter-close", () => ui.hideLetter());
  ui.bindClick("viewer-close", () => ui.closeViewer());
  ui.bindClick("dossier-close", () => { ui.hideDossier(); if (world) world.reform(); });
  ui.bindClick("q-close", skipQuestion);
  ui.bindClick("key-close", () => enter(ST.ROOM_02));
  ui.bindClick("choice-close", () => ui.hideChoice());
  ui.bindClick("home-btn", () => returnHome());
  ui.bindClick("choice-home", () => returnHome());
  ["letter", "viewer", "dossier"].forEach((id) => {
    document.getElementById(id).addEventListener("click", (event) => {
      if (event.target.id !== id) return;
      if (id === "letter") ui.hideLetter();
      if (id === "viewer") ui.closeViewer();
      if (id === "dossier") { ui.hideDossier(); if (world) world.reform(); }
    });
  });
  ui.bindClick("q-skip", skipQuestion);
  ui.bindClick("key-enter", () => enter(ST.QUESTION_ROOM));
  ui.bindClick("key-stay", () => enter(ST.ROOM_02));
  ui.bindClick("clear-mirror", () => {
    world.resetMirror();
    story.mirrorStrokes = 0;
    story.mirrorPNG = "";
    saveStory();
    ui.setFinishEnabled(false);
  });
  ui.bindClick("finish-mirror", () => {
    if (story.mirrorStrokes < 1) return;
    story.room4Phase = "choice";
    story.mirrorPNG = world.exportMirror();
    saveStory();
    ui.hidePanels();
    world.showChoice(true);
    ui.showChoice();
    ui.setScene("04");
  });
  document.getElementById("mirror-bar").addEventListener("pointerdown", (event) => event.stopPropagation());
  ui.onDraft(() => {});
  document.querySelectorAll(".swatch").forEach((button) => {
    button.addEventListener("click", () => {
      world.setBrush(button.dataset.color);
      document.querySelectorAll(".swatch").forEach((el) => el.classList.remove("selected"));
      button.classList.add("selected");
    });
  });
  ui.bindClick("choose-pillow", () => choose("pillow"));
  ui.bindClick("choose-hammer", () => choose("hammer"));
  document.getElementById("dossier").addEventListener("click", () => {
    ui.hideDossier();
    if (world) world.reform();
  });
  ui.bindClick("restart", () => {
    clearStory();
    location.reload();
  });

  let down = null;
  const fingers = new Set();
  let pinch = false;
  let touchDrew = false;
  let lastTap = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (story.state === ST.QUESTION_ROOM) return;
    lastPointerType = event.pointerType || "mouse";
    const touch = lastPointerType === "touch";
    if (touch) {
      fingers.add(event.pointerId);
      if (fingers.size > 1) pinch = true;
      if (world) world.primeClips();
    }
    pointer.active = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (touch && fingers.size > 1) {
      if (drawing) {
        drawing = false;
        world.endStroke();
        world.setOrbit(true);
      }
      down = null;
      return;
    }
    down = { x: event.clientX, y: event.clientY, lx: event.clientX, ly: event.clientY, moved: 0, t: performance.now(), id: event.pointerId };
    if (!pinch && story.state === ST.ROOM_04 && story.room4Phase !== "choice" && !story.endingTriggered && world.paint(event.clientX, event.clientY, true)) {
      drawing = true;
      if (!touch) world.setOrbit(false);
      if (world.strokes >= 1) {
        story.mirrorStrokes = world.strokes;
        ui.setFinishEnabled(true);
      }
    }
  });
  window.addEventListener("pointermove", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
    if (down && event.pointerId === down.id && (event.clientX || event.clientY)) {
      down.moved = Math.max(down.moved, Math.hypot(event.clientX - down.x, event.clientY - down.y));
      down.lx = event.clientX;
      down.ly = event.clientY;
    }
    if (drawing) {
      world.paint(event.clientX, event.clientY, false);
      if (world.strokes >= 1) {
        story.mirrorStrokes = world.strokes;
        ui.setFinishEnabled(true);
      }
      ui.moveCue(0, 0, "");
      return;
    }
    if (story.endingTriggered || story.state === ST.INTRO || story.state === ST.QUESTION_ROOM) {
      ui.moveCue(0, 0, "");
      return;
    }
    const hit = world.pick(event.clientX, event.clientY);
    ui.moveCue(event.clientX, event.clientY, hit ? hit.label : "");
  });
  window.addEventListener("pointerup", (event) => {
    const touch = (event.pointerType || lastPointerType) === "touch";
    if (touch) fingers.delete(event.pointerId);
    const wasDrawing = drawing;
    if (drawing && !(touch && fingers.size > 0)) {
      drawing = false;
      world.setOrbit(true);
      world.endStroke();
      story.mirrorStrokes = world.strokes;
      story.mirrorPNG = world.exportMirror();
      saveStory();
    }
    if (!down || (touch && event.pointerId !== down.id)) {
      if (fingers.size === 0) pinch = false;
      return;
    }
    if (touch) {
      touchDrew = wasDrawing;
      if (fingers.size === 0) pinch = false;
      return;
    }
    const moved = Math.max(down.moved, Math.hypot(event.clientX - down.x, event.clientY - down.y));
    down = null;
    if (!pinch && !wasDrawing && moved < 18) onClick(event.clientX, event.clientY);
  });
  canvas.addEventListener("touchend", (event) => {
    const point = event.changedTouches && event.changedTouches[0];
    const spot = down;
    const drew = touchDrew;
    touchDrew = false;
    down = null;
    if (!point || !spot || pinch || drew) {
      if (fingers.size === 0) pinch = false;
      return;
    }
    const x = point.clientX || spot.lx;
    const y = point.clientY || spot.ly;
    if (spot.moved < 36) {
      const now = performance.now();
      if (lastTap && now - lastTap.t < 480 && Math.hypot(x - lastTap.x, y - lastTap.y) < 56) {
        lastTap = null;
        onClick(x, y);
      } else {
        lastTap = { t: now, x, y };
      }
    } else {
      lastTap = null;
    }
    if (fingers.size === 0) pinch = false;
  }, { passive: true });
  window.addEventListener("pointercancel", (event) => {
    fingers.delete(event.pointerId);
    if (fingers.size === 0) pinch = false;
  });
}

boot().catch((err) => {
  console.error(err);
  const msg = err && err.stack ? err.stack : String(err);
  try { sessionStorage.setItem("room2room-boot-error", msg); } catch (e) { /* ignore */ }
  const load = document.getElementById("load-text");
  if (load) load.textContent = "載入失敗";
});
