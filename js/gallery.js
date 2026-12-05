import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { modelLoader } from "./assets.js?v=14";
import { toParticleCloud } from "./particles.js";

const ITEMS = [
  ["馬桶", "models/compressed_model/floral toilet 3d model.glb", "第一間、第四間", 0xfff1cf],
  ["洗手台", "models/compressed_model/lavender resin sink 3d model.glb", "第一間、第四間", 0xe7c4ff],
  ["淋浴", "models/compressed_model/rainbow shower head 3d model.glb", "第一間、第四間", 0x9ad8ff],
  ["鏡子", "models/compressed_model/mermaid mirror 3d model.glb", "第一間、第四間", 0xe9fff4],
  ["床", "models/compressed_model/flower bed 3d model.glb", "第二間", 0xffe7c8],
  ["書桌", "models/compressed_model/transparent office 3d model.glb", "第二間", 0xc6e4ff],
  ["枕頭", "models/compressed_model/pearl pillow 3d model.glb", "第四間的選擇", 0xfff4e4],
  ["錘子", "models/compressed_model/glass hammer 3d model.glb", "第四間的選擇", 0xd5e6ff],
  ["房間", "models/compressed_model/miniature room 3d model.glb", "問題間", 0xffe3b0]
];

const canvas = document.getElementById("stage");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0xf7f3ea);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf7f3ea);
const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 40);
camera.position.set(1.2, 0.85, 1.8);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.target.set(0, 0.35, 0);
controls.autoRotate = true;
scene.add(new THREE.HemisphereLight(0xfff8ee, 0xc8c0ae, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(2, 3, 2);
scene.add(sun);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(1.5, 40),
  new THREE.MeshStandardMaterial({ color: 0xe7e0d2, roughness: 1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const loader = modelLoader;
let index = 0;
let current = null;
let ticket = 0;

function resize() {
  const w = canvas.clientWidth || 800;
  const h = canvas.clientHeight || 480;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
}

async function show(i) {
  const id = ++ticket;
  index = (i + ITEMS.length) % ITEMS.length;
  const [name, url, where, color] = ITEMS[index];
  document.querySelectorAll("#picks button").forEach((btn, n) => btn.classList.toggle("on", n === index));
  document.getElementById("cap").textContent = name;
  document.getElementById("where").textContent = where;
  const gltf = await loader.loadAsync(encodeURI(url));
  if (id !== ticket) return;
  if (current) {
    scene.remove(current);
    current.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
  }
  current = gltf.scene;
  const points = toParticleCloud(current, color, 12000, {
    blending: THREE.NormalBlending,
    opacity: 0.9,
    size: 0.02
  });
  current.position.set(0, 0, 0);
  current.rotation.set(0, 0, 0);
  current.scale.set(1, 1, 1);
  current.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(current);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 1.15 / Math.max(size.x, size.y, size.z, 0.001);
  current.scale.setScalar(scale);
  current.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  points.material.size = 0.012;
  scene.add(current);
}

const picks = document.getElementById("picks");
ITEMS.forEach((item, n) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = item[0];
  btn.onclick = () => show(n);
  picks.appendChild(btn);
});
resize();
window.addEventListener("resize", resize);
show(0);
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
