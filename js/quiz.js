import { QUESTIONS } from "./content.js?v=33";

let answer = { text: "", extra: {} };

export function mountQuestion(index) {
  const data = QUESTIONS[index];
  answer = { text: "", extra: { kind: data.kind } };
  const stage = document.getElementById("q-stage");
  stage.replaceChildren();
  document.getElementById("q-num").textContent = `${String(index + 1).padStart(2, "0")} / 10`;
  document.getElementById("q-text").textContent = data.q;
  document.getElementById("question").hidden = false;
  const build = {
    bananas, draw, room, boundary, body, love, seen, memory, letter, take
  }[data.kind];
  if (build) build(stage);
}

export function collectAnswer() {
  return { text: answer.text || "", extra: answer.extra };
}

function note(stage, placeholder) {
  const field = document.createElement("textarea");
  field.className = "serif";
  field.placeholder = placeholder;
  field.addEventListener("input", () => { answer.extra.note = field.value; });
  stage.appendChild(field);
  return field;
}

function bananas(stage) {
  const row = document.createElement("div");
  row.className = "bananas";
  for (let i = 0; i <= 10; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "banana";
    button.textContent = String(i);
    button.addEventListener("click", () => {
      answer.extra.count = i;
      answer.text = `${i} 根香蕉`;
      row.querySelectorAll("button").forEach((el) => el.classList.toggle("selected", el === button));
    });
    row.appendChild(button);
  }
  stage.appendChild(row);
  const hint = document.createElement("p");
  hint.className = "q-hint";
  hint.textContent = "0 是今天幾乎不喜歡自己，10 是今天跟自己相處得很舒服。這不是分數。";
  stage.appendChild(hint);
  note(stage, "為什麼是這個數字？可以不寫。");
}

function draw(stage) {
  const canvas = document.createElement("canvas");
  canvas.width = 560;
  canvas.height = 300;
  canvas.className = "draw-pad";
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fffdfb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#d4537a";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  let drawing = false;
  let last = null;
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height)
    };
  };
  canvas.addEventListener("pointerdown", (event) => {
    drawing = true;
    last = point(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    const next = point(event);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    last = next;
  });
  canvas.addEventListener("pointerup", () => { drawing = false; });
  const board = document.createElement("div");
  board.className = "scrap-board";
  const tools = document.createElement("div");
  tools.className = "q-tools";
  const split = document.createElement("button");
  split.type = "button";
  split.className = "ghost";
  split.textContent = "拆開";
  const reshuffle = document.createElement("button");
  reshuffle.type = "button";
  reshuffle.className = "ghost";
  reshuffle.textContent = "重新拼貼";
  const finish = document.createElement("button");
  finish.type = "button";
  finish.className = "primary";
  finish.textContent = "完成";
  const scatter = () => {
    board.querySelectorAll(".scrap").forEach((piece) => {
      piece.style.left = `${8 + Math.random() * 62}%`;
      piece.style.top = `${8 + Math.random() * 48}%`;
      piece.style.transform = `rotate(${(Math.random() - 0.5) * 28}deg)`;
    });
  };
  const remember = () => {
    const pieces = [...board.querySelectorAll(".scrap")].map((piece) => ({
      left: piece.style.left,
      top: piece.style.top,
      transform: piece.style.transform
    }));
    answer.extra.pieces = pieces;
    answer.extra.image = canvas.toDataURL("image/jpeg", 0.62);
    answer.text = pieces.length ? "一幅被重新拼過的畫" : "一幅畫";
  };
  split.addEventListener("click", () => {
    const url = canvas.toDataURL("image/jpeg", 0.62);
    board.replaceChildren();
    const cols = 3;
    const rows = 2;
    const clips = [
      "polygon(6% 14%, 78% 0, 100% 22%, 92% 88%, 18% 100%, 0 62%)",
      "polygon(12% 0, 100% 8%, 86% 74%, 100% 100%, 8% 82%, 0 28%)",
      "polygon(0 6%, 70% 0, 100% 36%, 78% 100%, 10% 88%, 18% 40%)",
      "polygon(8% 0, 92% 12%, 100% 70%, 64% 100%, 0 78%, 16% 30%)",
      "polygon(0 18%, 40% 0, 100% 16%, 88% 100%, 22% 86%, 10% 48%)",
      "polygon(18% 0, 100% 10%, 84% 58%, 100% 100%, 0 82%, 8% 34%)"
    ];
    for (let i = 0; i < cols * rows; i++) {
      const piece = document.createElement("div");
      piece.className = "scrap";
      piece.style.backgroundImage = `url(${url})`;
      piece.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
      piece.style.backgroundPosition = `${(i % cols) * 50}% ${Math.floor(i / cols) * 100}%`;
      piece.style.clipPath = clips[i];
      board.appendChild(piece);
      let ox = 0;
      let oy = 0;
      let sx = 0;
      let sy = 0;
      piece.addEventListener("pointerdown", (event) => {
        sx = event.clientX;
        sy = event.clientY;
        ox = piece.offsetLeft;
        oy = piece.offsetTop;
        piece.setPointerCapture(event.pointerId);
      });
      piece.addEventListener("pointermove", (event) => {
        if (!piece.hasPointerCapture(event.pointerId)) return;
        piece.style.left = `${ox + event.clientX - sx}px`;
        piece.style.top = `${oy + event.clientY - sy}px`;
      });
    }
    scatter();
    remember();
  });
  reshuffle.addEventListener("click", () => { scatter(); remember(); });
  finish.addEventListener("click", remember);
  tools.append(split, reshuffle, finish);
  stage.append(canvas, tools, board);
}

function room(stage) {
  const area = document.createElement("div");
  area.className = "empty-room";
  const things = ["床", "窗", "植物", "椅子", "鎖住的門", "鏡子", "燈", "不知名的東西"];
  const tray = document.createElement("div");
  tray.className = "chip-row";
  things.forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = name;
    button.addEventListener("click", () => {
      const item = document.createElement("div");
      item.className = "placed";
      item.textContent = name;
      item.style.left = `${18 + Math.random() * 55}%`;
      item.style.top = `${18 + Math.random() * 50}%`;
      area.appendChild(item);
      drag(item, area);
      answer.extra.placed = [...area.querySelectorAll(".placed")].map((el) => el.textContent);
      answer.text = answer.extra.placed.join("、");
    });
    tray.appendChild(button);
  });
  stage.append(area, tray);
  note(stage, "為什麼你想把它放在這裡？可以不寫。");
}

function boundary(stage) {
  const wrap = document.createElement("div");
  wrap.className = "boundary";
  const ring = document.createElement("div");
  ring.className = "ring";
  const me = document.createElement("div");
  me.className = "me";
  me.textContent = "我";
  const other = document.createElement("div");
  other.className = "other";
  other.textContent = "別人";
  wrap.append(ring, me, other);
  const range = document.createElement("input");
  range.type = "range";
  range.min = "36";
  range.max = "150";
  range.value = "88";
  const apply = () => {
    ring.style.width = `${range.value}px`;
    ring.style.height = `${range.value}px`;
    answer.extra.distance = Number(range.value);
    answer.text = `界線 ${range.value}`;
  };
  range.addEventListener("input", apply);
  apply();
  stage.append(wrap, range);
  note(stage, "你希望別人怎樣知道你的界線？");
}

function body(stage) {
  const regions = ["頭", "胸口", "肚子", "手", "腿", "整個身體"];
  const row = document.createElement("div");
  row.className = "chip-row";
  regions.forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = name;
    button.addEventListener("click", () => {
      answer.extra.region = name;
      answer.text = name;
      row.querySelectorAll("button").forEach((el) => el.classList.toggle("selected", el === button));
    });
    row.appendChild(button);
  });
  stage.appendChild(row);
  note(stage, "它想說什麼？");
}

function love(stage) {
  const symbols = ["擁抱", "安靜的陪伴", "自由", "被傾聽", "身體上的靠近", "尊重私人空間", "很小的日常"];
  const picked = new Set();
  const row = document.createElement("div");
  row.className = "chip-row";
  symbols.forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = name;
    button.addEventListener("click", () => {
      if (picked.has(name)) picked.delete(name);
      else picked.add(name);
      button.classList.toggle("selected", picked.has(name));
      answer.extra.ways = [...picked];
      answer.text = [...picked].join("、");
    });
    row.appendChild(button);
  });
  stage.appendChild(row);
  note(stage, "還有沒有一種方式，是別人未必知道，但你其實很在意的？");
}

function seen(stage) {
  const pair = document.createElement("div");
  pair.className = "overlap";
  const shown = document.createElement("div");
  shown.className = "blob shown";
  shown.textContent = "給別人看的";
  const kept = document.createElement("div");
  kept.className = "blob kept";
  kept.textContent = "留給自己的";
  pair.append(shown, kept);
  const range = document.createElement("input");
  range.type = "range";
  range.min = "0";
  range.max = "100";
  range.value = "40";
  const apply = () => {
    const gap = (100 - Number(range.value)) * 0.7;
    shown.style.transform = `translateX(${-gap}px)`;
    kept.style.transform = `translateX(${gap}px)`;
    answer.extra.overlap = Number(range.value);
    answer.text = `重疊 ${range.value}`;
  };
  range.addEventListener("input", apply);
  apply();
  stage.append(pair, range);
  note(stage, "你覺得兩者之間最大的距離是什麼？");
}

function memory(stage) {
  const box = document.createElement("div");
  box.className = "memory-box";
  const field = document.createElement("input");
  field.className = "serif";
  field.placeholder = "一個詞，或很短的一句";
  const word = document.createElement("div");
  word.className = "memory-word";
  box.appendChild(word);
  const choices = document.createElement("div");
  choices.className = "chip-row";
  ["留下", "放在外面", "藏起來"].forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = name;
    button.addEventListener("click", () => {
      answer.extra.keep = name;
      answer.text = field.value.trim();
      word.textContent = answer.text;
      word.classList.add("in");
      if (name === "藏起來") word.classList.add("hidden-word");
      else word.classList.remove("hidden-word");
      choices.querySelectorAll("button").forEach((el) => el.classList.toggle("selected", el === button));
    });
    choices.appendChild(button);
  });
  field.addEventListener("input", () => { answer.text = field.value.trim(); });
  stage.append(field, box, choices);
}

function letter(stage) {
  const paper = document.createElement("textarea");
  paper.className = "serif letter-paper";
  paper.maxLength = 400;
  const count = document.createElement("p");
  count.className = "q-hint";
  count.textContent = "0 / 400";
  paper.addEventListener("input", () => {
    answer.text = paper.value.trim();
    count.textContent = `${paper.value.length} / 400`;
  });
  stage.append(paper, count);
  paper.addEventListener("change", () => paper.classList.add("folded"));
}

function take(stage) {
  const things = ["鑰匙", "一張紙巾", "一根香蕉", "枕頭", "鏡子的碎片", "一小盞光", "一個空盒子"];
  const row = document.createElement("div");
  row.className = "chip-row";
  things.forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = name;
    button.addEventListener("click", () => {
      answer.extra.object = name;
      answer.text = name;
      row.querySelectorAll("button").forEach((el) => el.classList.toggle("selected", el === button));
    });
    row.appendChild(button);
  });
  stage.appendChild(row);
  note(stage, "為什麼是它？");
}

function drag(node, bounds) {
  let sx = 0;
  let sy = 0;
  let ox = 0;
  let oy = 0;
  node.addEventListener("pointerdown", (event) => {
    sx = event.clientX;
    sy = event.clientY;
    ox = node.offsetLeft;
    oy = node.offsetTop;
    node.setPointerCapture(event.pointerId);
  });
  node.addEventListener("pointermove", (event) => {
    if (!node.hasPointerCapture(event.pointerId)) return;
    const maxX = Math.max(0, bounds.clientWidth - node.offsetWidth);
    const maxY = Math.max(0, bounds.clientHeight - node.offsetHeight);
    const x = Math.min(maxX, Math.max(0, ox + event.clientX - sx));
    const y = Math.min(maxY, Math.max(0, oy + event.clientY - sy));
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
  });
}
