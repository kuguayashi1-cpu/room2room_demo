import * as THREE from "three";

const W = 480;
const H = 860;

function wrap(ctx, text, maxWidth) {
  const out = [];
  let line = "";
  for (const ch of text) {
    const next = line + ch;
    if (line && ctx.measureText(next).width > maxWidth) {
      out.push(line);
      line = ch;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export function createPhone() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.92),
    new THREE.MeshBasicMaterial({ map: tex, depthTest: false })
  );
  mesh.renderOrder = 20;
  const group = new THREE.Group();
  group.add(mesh);
  group.visible = false;
  let data = { index: 0, total: 10, q: "", answers: [], draft: "" };
  let zones = [];

  function round(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    zones = [];
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#16150f";
    round(8, 8, W - 16, H - 16, 36);
    ctx.fill();
    ctx.fillStyle = "#f6f1e4";
    round(28, 54, W - 56, H - 86, 22);
    ctx.fill();
    ctx.fillStyle = "#2a291f";
    ctx.font = '22px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`${String(data.index + 1).padStart(2, "0")} / ${String(data.total).padStart(2, "0")}`, 52, 96);
    ctx.font = '40px "PMingLiU", "Microsoft JhengHei", serif';
    const question = wrap(ctx, data.q || "", W - 110);
    question.slice(0, 4).forEach((line, i) => ctx.fillText(line, 52, 156 + i * 48));

    let y = 330;
    (data.answers || []).forEach((answer, i) => {
      const picked = data.draft && data.draft === answer;
      ctx.fillStyle = picked ? "#2a291f" : "#efe6d2";
      round(48, y, W - 96, 64, 16);
      ctx.fill();
      ctx.fillStyle = picked ? "#f6f1e4" : "#2a291f";
      ctx.font = '22px "Microsoft JhengHei", sans-serif';
      const row = wrap(ctx, answer, W - 140);
      ctx.fillText(row[0] || "", 68, y + 40);
      zones.push({ name: "answer", text: answer, x: 48, y, w: W - 96, h: 64 });
      y += 76;
    });

    y = 590;
    ctx.fillStyle = "#fffdf8";
    round(48, y, W - 96, 88, 16);
    ctx.fill();
    ctx.strokeStyle = "#cfc4ae";
    ctx.stroke();
    ctx.fillStyle = data.draft ? "#2a291f" : "#9a917f";
    ctx.font = '22px "PMingLiU", "Microsoft JhengHei", serif';
    const draft = data.draft || "寫在這裡";
    ctx.fillText(wrap(ctx, draft, W - 140)[0] || "", 68, y + 52);
    zones.push({ name: "type", x: 48, y, w: W - 96, h: 88 });

    y = 710;
    ctx.fillStyle = "#efe6d2";
    round(48, y, 160, 58, 18);
    ctx.fill();
    ctx.fillStyle = "#2a291f";
    ctx.font = '24px "Microsoft JhengHei", sans-serif';
    ctx.fillText("跳過", 96, y + 38);
    zones.push({ name: "skip", x: 48, y, w: 160, h: 58 });

    ctx.fillStyle = "#2a291f";
    round(250, y, 180, 58, 18);
    ctx.fill();
    ctx.fillStyle = "#f6f1e4";
    ctx.fillText("送出", 310, y + 38);
    zones.push({ name: "submit", x: 250, y, w: 180, h: 58 });

    ctx.fillStyle = "#8a8170";
    ctx.font = '18px "Microsoft JhengHei", sans-serif';
    ctx.fillText("向上滑，像換一頁", 150, 800);
    tex.needsUpdate = true;
  }

  draw();

  return {
    group,
    mesh,
    set(next) {
      data = { total: 10, answers: [], draft: "", ...next };
      draw();
    },
    zoneAt(uv) {
      if (!uv) return null;
      const px = uv.x * W;
      const py = (1 - uv.y) * H;
      return zones.find((zone) => px >= zone.x && px <= zone.x + zone.w && py >= zone.y && py <= zone.y + zone.h) || null;
    }
  };
}
