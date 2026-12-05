import { story } from "./story.js?v=41";

const ROOMS = [
  { id: "01", name: "廁所", x: -0.72, y: 0.42 },
  { id: "02", name: "草地", x: 0.72, y: 0.42 },
  { id: "03", name: "問答", x: 0.72, y: -0.46 },
  { id: "04", name: "鏡子", x: -0.72, y: -0.46 }
];

let raf = 0;
let started = performance.now();

function visits() {
  return story.visits || [];
}

function traces() {
  return story.traces || [];
}

export function starStat() {
  const seen = new Set(visits().map((row) => row.roomId));
  if (!seen.size) return "星圖仍是空的 —— 你的第一步，會成為第一顆星";
  return `你走過 ${seen.size} 間房間 · ${visits().length} 次穿行 · ${traces().length} 道痕跡`;
}

function litOrder() {
  const order = [];
  visits().forEach((row) => {
    if (order.indexOf(row.roomId) === -1) order.push(row.roomId);
  });
  return order;
}

function paint(canvas, mini) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = mini ? Math.max(1, rect.width) : window.innerWidth;
  const h = mini ? Math.max(1, rect.height) : window.innerHeight;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!mini) {
    ctx.fillStyle = "#f7f8f6";
    ctx.fillRect(0, 0, w, h);
  }
  const t = (performance.now() - started) / 1000;
  const cx = w / 2;
  const cy = mini ? h / 2 : h / 2 - 20;
  const sx = mini ? w * 0.34 : w * 0.28;
  const sy = mini ? h * 0.3 : h * 0.24;
  const seq = litOrder();
  const count = {};
  const traceCount = {};
  visits().forEach((row) => { count[row.roomId] = (count[row.roomId] || 0) + 1; });
  traces().forEach((row) => { traceCount[row.roomId] = (traceCount[row.roomId] || 0) + 1; });
  const last = seq.length ? seq[seq.length - 1] : "";
  const ink = mini ? "#f7f4ea" : "#243044";
  const pts = {};
  ROOMS.forEach((room) => {
    pts[room.id] = {
      x: cx + room.x * sx + Math.sin(t * 0.35 + room.x * 4) * (mini ? 1.5 : 5),
      y: cy + room.y * sy + Math.cos(t * 0.28 + room.y * 4) * (mini ? 1.5 : 5)
    };
  });
  ctx.lineWidth = mini ? 1.25 : 1.4;
  ctx.strokeStyle = ink;
  for (let i = 0; i < seq.length - 1; i++) {
    const a = pts[seq[i]];
    const b = pts[seq[i + 1]];
    if (!a || !b) continue;
    const bend = i % 2 ? 0.18 : -0.18;
    const mx = (a.x + b.x) / 2 - (b.y - a.y) * bend;
    const my = (a.y + b.y) / 2 + (b.x - a.x) * bend;
    ctx.globalAlpha = mini ? 0.9 : 0.45;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  }
  ROOMS.forEach((room) => {
    const p = pts[room.id];
    const n = count[room.id] || 0;
    const r = mini ? (n ? 3.2 : 2.4) : (n ? 3.2 + Math.sqrt(n) * 1.6 : 3);
    ctx.globalAlpha = n ? 0.95 : 0.4;
    ctx.fillStyle = room.id === last && n ? "#c4554a" : ink;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    if (n) ctx.fill();
    else ctx.stroke();
    if (!mini && n) {
      const marks = Math.min(traceCount[room.id] || 0, 6);
      for (let k = 0; k < marks; k++) {
        const angle = t * 0.45 + k * 1.9;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(angle) * (r + 8 + k * 2.4), p.y + Math.sin(angle) * (r + 8 + k * 2.4), 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = n ? 0.9 : 0.45;
    ctx.font = mini ? "10px Segoe UI, sans-serif" : "13px Segoe UI, sans-serif";
    ctx.fillStyle = ink;
    ctx.fillText(mini ? room.id : `${room.id} ${room.name}`, p.x + r + (mini ? 4 : 8), p.y + (mini ? 3 : 4));
  });
  ctx.globalAlpha = 1;
  const stat = document.getElementById("star-stat");
  if (!mini && stat) stat.textContent = starStat();
}

function frame() {
  const mini = document.getElementById("star-mini-canvas");
  const full = document.getElementById("star-canvas");
  if (mini) paint(mini, true);
  if (full && full.parentElement && !full.parentElement.hidden) paint(full, false);
  raf = requestAnimationFrame(frame);
}

if (!raf) raf = requestAnimationFrame(frame);

export function openStarMap() {
  const node = document.getElementById("starmap");
  node.hidden = false;
  started = performance.now();
}

export function closeStarMap() {
  const node = document.getElementById("starmap");
  if (node) node.hidden = true;
}
