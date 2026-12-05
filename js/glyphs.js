import * as THREE from "three";

const VERT = `
attribute float seed;
uniform float time;
uniform float scatter;
varying float vSeed;
varying float vBright;
void main() {
  vec3 p = position;
  vec3 dir = normalize(p + vec3(0.02, 0.35, 0.02));
  p += dir * scatter * (0.22 + seed * 0.55);
  p.x += sin(time * 0.9 + seed * 12.0) * 0.006;
  p.y += cos(time * 0.7 + seed * 9.0) * 0.004;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (1.45 + scatter * 1.15) * (32.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
  float scan = fract(time * 0.18);
  float along = fract(position.y * 0.42 + seed);
  float d = abs(along - scan);
  d = min(d, 1.0 - d);
  vBright = smoothstep(0.16, 0.0, d);
  vSeed = seed;
}
`;

const FRAG = `
precision highp float;
uniform float time;
uniform float fade;
varying float vSeed;
varying float vBright;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float bit = step(0.5, fract(vSeed * 7.13 + time * 0.17));
  float d;
  if (bit < 0.5) {
    d = abs(length(uv) - 0.23);
  } else {
    d = abs(uv.x);
    if (abs(uv.y) > 0.32) d = 1.0;
  }
  float line = smoothstep(0.09, 0.025, d);
  if (line < 0.05) discard;
  vec3 pink = vec3(1.0, 0.55, 0.74);
  vec3 white = vec3(1.0, 0.96, 0.97);
  vec3 col = mix(pink, white, 0.35 + 0.65 * vBright);
  float alpha = line * (0.72 + 0.28 * vBright) * fade;
  gl_FragColor = vec4(col, alpha);
}
`;

function keepSurface(raw, budget) {
  const count = Math.floor(raw.length / 3);
  if (count <= budget) return raw;
  let min = new THREE.Vector3(Infinity, Infinity, Infinity);
  let max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < raw.length; i += 3) {
    min.x = Math.min(min.x, raw[i]);
    min.y = Math.min(min.y, raw[i + 1]);
    min.z = Math.min(min.z, raw[i + 2]);
    max.x = Math.max(max.x, raw[i]);
    max.y = Math.max(max.y, raw[i + 1]);
    max.z = Math.max(max.z, raw[i + 2]);
  }
  const span = Math.max(max.x - min.x, max.y - min.y, max.z - min.z, 1e-4);
  const cells = 26;
  const size = span / cells;
  const buckets = new Map();
  const keyOf = (x, y, z) => {
    const ix = Math.floor((x - min.x) / size);
    const iy = Math.floor((y - min.y) / size);
    const iz = Math.floor((z - min.z) / size);
    return `${ix},${iy},${iz}`;
  };
  for (let i = 0; i < raw.length; i += 3) {
    const key = keyOf(raw[i], raw[i + 1], raw[i + 2]);
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }
  const edge = [];
  buckets.forEach((list, key) => {
    const [ix, iy, iz] = key.split(",").map(Number);
    let exposed = false;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (!buckets.has(`${ix + dx},${iy + dy},${iz + dz}`)) { exposed = true; break; }
    }
    if (exposed) edge.push(list[0]);
  });
  const source = edge.length > 80 ? edge : raw.map((_, i) => (i % 3 === 0 ? i : -1)).filter((i) => i >= 0);
  const step = Math.max(1, Math.floor(source.length / budget));
  const out = [];
  for (let i = 0; i < source.length && out.length / 3 < budget; i += step) {
    const at = source[i];
    out.push(raw[at], raw[at + 1], raw[at + 2]);
  }
  return out;
}

export function buildGlyphs(model, budget = 1400, fade = 1) {
  model.updateMatrixWorld(true);
  const raw = [];
  const v = new THREE.Vector3();
  model.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
    const attr = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(attr.count / 9000));
    for (let i = 0; i < attr.count; i += step) {
      v.fromBufferAttribute(attr, i).applyMatrix4(obj.matrixWorld);
      raw.push(v.x, v.y, v.z);
    }
    obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if (mat.map) mat.map.dispose();
      mat.dispose();
    });
  });
  const picked = keepSurface(raw, budget);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(Math.max(3, picked.length));
  const seed = new Float32Array(Math.max(1, picked.length / 3));
  if (picked.length) pos.set(picked);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      time: { value: 0 },
      scatter: { value: 0 },
      fade: { value: fade }
    },
    vertexShader: VERT,
    fragmentShader: FRAG
  }));
  points.raycast = () => {};
  points.frustumCulled = false;
  return points;
}
