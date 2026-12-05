import * as THREE from "three";
import { GRASS_EN, GRASS_ZH } from "./content.js";

function makeTexture(phrase, chinese, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = chinese ? '64px "Noto Serif TC", "PMingLiU", serif' : '54px "Segoe UI", "Helvetica Neue", sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText(phrase, 8, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const width = Math.min(1.35, Math.max(0.28, ctx.measureText(phrase).width / 430));
  return { tex, width };
}

export function createGrass() {
  const group = new THREE.Group();
  const phrases = [];
  GRASS_ZH.forEach((text) => phrases.push({ text, chinese: true }));
  GRASS_EN.forEach((text) => phrases.push({ text, chinese: false }));

  const blades = [];
  const placed = [];
  const perPhrase = 3;
  const blocked = (x, z) => (
    Math.hypot(x + 2.0, z + 0.65) < 1.45 ||
    Math.hypot(x - 1.55, z + 0.82) < 1.15
  );
  const spot = () => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.2 + Math.random() * 6.2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (blocked(x, z)) continue;
      if (placed.every((item) => Math.hypot(item.x - x, item.z - z) > 1.05)) {
        placed.push({ x, z });
        return { x, z };
      }
    }
    const angle = Math.random() * Math.PI * 2;
    const radius = 2 + Math.random() * 6;
    const fallback = { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
    placed.push(fallback);
    return fallback;
  };
  const inks = ["#e06a12", "#e6b423", "#f7f4ea"];
  phrases.forEach((phrase, phraseIndex) => {
    const { tex, width } = makeTexture(phrase.text, phrase.chinese, inks[phraseIndex % 3]);
    const geo = new THREE.PlaneGeometry(width, 0.24);
    geo.translate(0, 0.12, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      depthWrite: true
    });
    const mesh = new THREE.InstancedMesh(geo, mat, perPhrase);
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < perPhrase; i++) {
      const point = spot();
      const base = {
        x: point.x,
        z: point.z,
        rotY: (Math.random() - 0.5) * 0.9,
        rotZ: (Math.random() - 0.5) * 0.55,
        rotX: -0.15 + Math.random() * 0.5,
        sy: 0.85 + Math.random() * 1.9,
        sx: 0.75 + Math.random() * 0.7,
        ox: 0,
        oz: 0,
        rz: 0,
        rx: 0,
        scatter: phraseIndex % 4 === 0 ? 1 : 0.55
      };
      blades.push(base);
      dummy.position.set(base.x, 0, base.z);
      dummy.rotation.set(base.rotX, base.rotY, base.rotZ);
      dummy.scale.set(base.sx, base.sy, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.userData.bases = mesh.userData.bases || [];
      mesh.userData.bases.push(base);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  });

  const api = {
    group,
    mouse: null,
    setMouse(x, z) {
      this.mouse = { x, z };
    },
    clearMouse() {
      this.mouse = null;
    },
    update() {
      const dummy = new THREE.Object3D();
      const time = performance.now() * 0.001;
      group.children.forEach((mesh) => {
        const bases = mesh.userData.bases || [];
        bases.forEach((base, i) => {
          let tx = 0;
          let tz = 0;
          let rz = 0;
          let rx = 0;
          if (this.mouse) {
            const dx = base.x - this.mouse.x;
            const dz = base.z - this.mouse.z;
            const dist = Math.hypot(dx, dz);
            const radius = 0.72;
            if (dist < radius && dist > 0.001) {
              const f = (1 - dist / radius) * base.scatter;
              tx = (dx / dist) * f * 0.42;
              tz = (dz / dist) * f * 0.42;
              rz = Math.sign(dx || 1) * f * 0.9;
              rx = f * 0.45;
            }
          }
          base.ox += (tx - base.ox) * 0.08;
          base.oz += (tz - base.oz) * 0.08;
          base.rz += (rz - base.rz) * 0.08;
          base.rx += (rx - base.rx) * 0.08;
          const wind = Math.sin(time * 1.55 + base.x * 2.2 + base.z * 1.4) * 0.32;
          const gust = Math.sin(time * 0.65 + base.z * 1.8) * 0.08;
          dummy.position.set(base.x + base.ox, 0, base.z + base.oz);
          dummy.rotation.set(base.rotX + base.rx + gust, base.rotY, base.rotZ + base.rz + wind);
          dummy.scale.set(base.sx, base.sy, 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
  };
  return api;
}
