import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadGltf, loadTexture } from "./assets.js?v=14";
import { createGrass } from "./grass.js?v=49";
import { buildGlyphs } from "./glyphs.js?v=45";
import { LETTERS } from "./content.js?v=33";

const LAYOUT = {
  toilet: { pos: [-1.96, 0, -1.32], rot: 0.15, h: 0.95 },
  sink: { pos: [1.12, 0, -1.95], rot: 0, h: 0.9 },
  shower: { pos: [2.28, 0, 0.32], rot: -0.2, h: 1.55 },
  mirror: { pos: [1.12, 1.85, -2.62], rot: 0, h: 1.2 },
  bed: { pos: [-3.7, 0, -0.4], rot: 0.08, h: 1.28 },
  desk: { pos: [3.15, 0, -1.45], rot: -0.12, h: 1.55 },
  pillow: { pos: [0, 0, 0], rot: 0.2, h: 0.26 },
  hammer: { pos: [0, 0, 0], rot: 0.4, h: 0.78 },
  miniatureRoom: { pos: [0, 0, 0], rot: 0.2, h: 72 }
};

const LABELS = {
  toilet: "馬桶",
  sink: "洗手台",
  shower: "淋浴",
  mirror: "鏡子",
  bed: "床",
  desk: "書桌",
  pillow: "枕頭",
  hammer: "錘子",
  key: "鑰匙",
  miniatureRoom: "房間"
};

function fitToHeight(object, height) {
  object.position.set(0, 0, 0);
  object.rotation.set(0, 0, 0);
  object.scale.set(1, 1, 1);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  object.scale.setScalar(height / Math.max(size.y, 1e-5));
  object.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(object);
  const center = fitted.getCenter(new THREE.Vector3());
  object.position.set(-center.x, -fitted.min.y, -center.z);
}

function tag(root, role, label) {
  root.userData.role = role;
  root.userData.label = label;
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData.role = role;
      obj.userData.label = label;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (mat) mat.side = THREE.DoubleSide;
      });
    }
  });
}

function makeSky() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#f6e7c4");
  sky.addColorStop(0.28, "#9ec4de");
  sky.addColorStop(0.62, "#d5ead0");
  sky.addColorStop(1, "#c6d59a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = "rgba(255, 196, 156, 0.9)";
  ctx.beginPath();
  ctx.arc(820, 78, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  for (let i = 0; i < 16; i++) {
    const x = (i * 97) % 980;
    const y = 30 + (i % 5) * 38;
    const rx = 46 + (i % 4) * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKey() {
  const group = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff6f8 })
  );
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xffb7cf, transparent: true, opacity: 0.62, depthWrite: false })
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.028, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd6e6 })
  );
  ring.rotation.x = Math.PI / 2.2;
  const light = new THREE.PointLight(0xffd0e2, 9, 7);
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 12, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  group.add(glow, ring, sphere, light, hit);
  tag(group, "key", LABELS.key);
  return group;
}

function inkLines(model) {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0x1c2a3a, transparent: true, opacity: 0.92 });
  model.updateMatrixWorld(true);
  model.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
    const pos = obj.geometry.attributes.position;
    const index = obj.geometry.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    const step = Math.max(1, Math.floor(triCount / 700));
    const out = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const edge = (ia, ib) => {
      a.fromBufferAttribute(pos, ia).applyMatrix4(obj.matrixWorld);
      b.fromBufferAttribute(pos, ib).applyMatrix4(obj.matrixWorld);
      out.push(a.x, a.y, a.z, b.x, b.y, b.z);
    };
    if (index) {
      for (let i = 0; i + 2 < index.count; i += 3 * step) {
        edge(index.getX(i), index.getX(i + 1));
        edge(index.getX(i + 1), index.getX(i + 2));
        edge(index.getX(i + 2), index.getX(i));
      }
    } else {
      for (let i = 0; i + 2 < pos.count; i += 3 * step) {
        edge(i, i + 1);
        edge(i + 1, i + 2);
        edge(i + 2, i);
      }
    }
    if (!out.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    const lines = new THREE.LineSegments(geo, mat);
    lines.raycast = () => {};
    group.add(lines);
  });
  return group;
}

function sunshineBoard() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  const ribs = 7;
  const w = 128 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * w;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "rgba(255,255,255,0.08)");
    g.addColorStop(0.16, "rgba(255,255,255,0.92)");
    g.addColorStop(0.42, "rgba(214,232,244,0.16)");
    g.addColorStop(0.7, "rgba(255,255,255,0.62)");
    g.addColorStop(1, "rgba(176,198,214,0.1)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w + 1, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function boardMaterial(repeatX, repeatY, opacity, writeDepth) {
  const map = sunshineBoard();
  map.repeat.set(repeatX, repeatY);
  return new THREE.MeshStandardMaterial({
    map,
    color: 0xfff7fb,
    side: THREE.DoubleSide,
    transparent: true,
    opacity,
    roughness: 0.4,
    metalness: 0,
    depthWrite: !!writeDepth,
    emissive: 0xffd4e6,
    emissiveIntensity: 0.05
  });
}

function floralTile() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f6f3ec";
  ctx.fillRect(0, 0, 512, 512);
  const relief = (draw) => {
    ctx.save();
    ctx.translate(1.5, 2);
    ctx.strokeStyle = "rgba(176, 168, 154, 0.55)";
    ctx.fillStyle = "rgba(186, 178, 164, 0.28)";
    draw();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    draw();
  };
  const tile = (ox, oy, kind) => {
    ctx.save();
    ctx.translate(ox + 6, oy + 6);
    ctx.fillStyle = "#fbf9f4";
    ctx.fillRect(0, 0, 244, 244);
    ctx.strokeStyle = "rgba(214, 208, 196, 0.9)";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 238, 238);
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    if (kind === "lattice") {
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const x = 22 + i * 52;
          const y = 22 + j * 52;
          relief(() => {
            ctx.strokeRect(x, y, 34, 34);
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 17);
            ctx.lineTo(x + 28, y + 17);
            ctx.moveTo(x + 17, y + 6);
            ctx.lineTo(x + 17, y + 28);
            ctx.stroke();
          });
        }
      }
    } else if (kind === "flower") {
      relief(() => {
        ctx.beginPath();
        ctx.arc(122, 122, 86, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          ctx.beginPath();
          ctx.ellipse(122 + Math.cos(a) * 36, 122 + Math.sin(a) * 36, 16, 34, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(122, 122, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else {
      relief(() => {
        ctx.beginPath();
        ctx.moveTo(122, 28);
        ctx.lineTo(214, 122);
        ctx.lineTo(122, 216);
        ctx.lineTo(30, 122);
        ctx.closePath();
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const x = 122 + Math.cos(a) * 78;
          const y = 122 + Math.sin(a) * 78;
          ctx.beginPath();
          ctx.arc(x, y, 8, 0, Math.PI * 2);
          ctx.fill();
          for (let p = 0; p < 6; p++) {
            const b = (p / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(x + Math.cos(b) * 12, y + Math.sin(b) * 12, 4, 7, b, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      });
    }
    ctx.restore();
  };
  tile(0, 0, "lattice");
  tile(256, 0, "flower");
  tile(0, 256, "flower");
  tile(256, 256, "diamond");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeMirror(renderer) {
  const rt = new THREE.WebGLRenderTarget(640, 640);
  const mirrorCam = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rt.texture },
      textureMatrix: { value: textureMatrix },
      tint: { value: new THREE.Color(0xd7e7f3) }
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec3 tint;
      varying vec4 vUv;
      void main() {
        vec4 base = texture2DProj(tDiffuse, vUv);
        gl_FragColor = vec4(mix(base.rgb, tint, 0.08), 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 7.6), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.002;
  mesh.raycast = () => {};
  const normal = new THREE.Vector3();
  const reflectorWorldPosition = new THREE.Vector3();
  const cameraWorldPosition = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const lookAtPosition = new THREE.Vector3(0, 0, -1);
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const reflectorPlane = new THREE.Plane();
  mesh.userData.renderMirror = (scene, camera) => {
    scene.updateMatrixWorld();
    reflectorWorldPosition.setFromMatrixPosition(mesh.matrixWorld);
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    const floorY = reflectorWorldPosition.y;
    mirrorCam.position.set(
      cameraWorldPosition.x,
      floorY - (cameraWorldPosition.y - floorY),
      cameraWorldPosition.z
    );
    camera.getWorldDirection(lookAtPosition);
    lookAtPosition.y = -lookAtPosition.y;
    target.copy(mirrorCam.position).add(lookAtPosition);
    mirrorCam.up.set(0, -1, 0);
    mirrorCam.lookAt(target);
    mirrorCam.near = camera.near;
    mirrorCam.far = camera.far;
    mirrorCam.fov = camera.fov;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.updateProjectionMatrix();
    mirrorCam.updateMatrixWorld();
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(mirrorCam.projectionMatrix);
    textureMatrix.multiply(mirrorCam.matrixWorldInverse);
    textureMatrix.multiply(mesh.matrixWorld);
    mesh.visible = false;
    const previous = renderer.getRenderTarget();
    const previousXr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(rt);
    renderer.render(scene, mirrorCam);
    renderer.xr.enabled = previousXr;
    renderer.setRenderTarget(previous);
    mesh.visible = true;
  };
  return mesh;
}

function buildSkybox(tex) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(80, 80, 80),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, depthTest: false })
  );
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  group.visible = false;
  return group;
}

function paintCloud() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const puff = (x, y, rx, ry, alpha) => {
    const g = ctx.createRadialGradient(x, y, rx * 0.15, x, y, rx);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.55, `rgba(255,255,255,${alpha * 0.55})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  puff(150, 150, 90, 48, 0.95);
  puff(230, 132, 110, 58, 0.92);
  puff(320, 156, 96, 46, 0.9);
  puff(190, 168, 70, 34, 0.85);
  puff(280, 170, 64, 30, 0.8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addHitBox(wrap) {
  const box = new THREE.Box3().setFromObject(wrap);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(size.x, 0.25), Math.max(size.y, 0.25), Math.max(size.z, 0.2)),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  wrap.worldToLocal(center);
  hit.position.copy(center);
  wrap.add(hit);
}

function makeMist() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform float time;
      void main() {
        vec3 dir = normalize(vPos);
        float y = dir.y * 0.5 + 0.5;
        vec3 c0 = vec3(0.898, 0.416, 0.702);
        vec3 c1 = vec3(0.937, 0.529, 0.745);
        vec3 c2 = vec3(0.976, 0.639, 0.796);
        vec3 c3 = vec3(0.988, 0.737, 0.843);
        vec3 c4 = vec3(1.000, 0.808, 0.902);
        float flow = sin(dir.x * 2.1 + time * 0.42) * 0.5 + sin(dir.z * 1.6 - time * 0.28 + y * 2.2) * 0.5;
        float band = clamp((y - 0.08) / 0.72 + flow * 0.14, 0.0, 1.0);
        float t = band * 4.0;
        vec3 col = mix(c0, c1, clamp(t, 0.0, 1.0));
        col = mix(col, c2, clamp(t - 1.0, 0.0, 1.0));
        col = mix(col, c3, clamp(t - 2.0, 0.0, 1.0));
        col = mix(col, c4, clamp(t - 3.0, 0.0, 1.0));
        float grain = fract(sin(dot(dir.xy * 48.0 + vec2(time * 0.17, time * 0.11), vec2(12.9898, 78.233))) * 43758.5453);
        col += (grain - 0.5) * 0.025;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(36, 28, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

function paintTissue(letter) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f4efe4";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "rgba(180, 160, 130, 0.35)";
  ctx.strokeRect(8, 8, 496, 304);
  ctx.fillStyle = "#5c4d42";
  ctx.font = "28px KaiTi, STKaiti, PMingLiU, serif";
  const lines = letter.body.split("\n").slice(0, 6);
  lines.forEach((line, i) => ctx.fillText(line, 28, 58 + i * 36));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function trackPaper(mesh, parent, origin, rot, phase) {
  mesh.rotation.x = -Math.PI / 2 + (phase - 1) * 0.03;
  mesh.rotation.z = rot;
  mesh.position.set(origin[0], 0.03, origin[1]);
  mesh.userData.drift = { ox: origin[0], oz: origin[1], rot, phase, radius: 0.16 + (phase % 3) * 0.05 };
  parent.add(mesh);
  return mesh;
}

function shown(object) {
  let node = object;
  while (node) {
    if (node.visible === false) return false;
    node = node.parent;
  }
  return true;
}

export async function createWorld(canvas, map, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0xe56ab3);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07080c, 0.028);
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.08, 500);
  camera.position.set(0, 1.5, 3.55);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.02;
  controls.maxPolarAngle = Math.PI - 0.02;
  controls.minDistance = 0.45;
  controls.maxDistance = 16;
  controls.enablePan = true;
  controls.target.set(0, 0.9, -0.35);

  scene.add(new THREE.AmbientLight(0xfff1f6, 0.28));
  const hemi = new THREE.HemisphereLight(0xffe4f0, 0x6a8a48, 0.36);
  const sun = new THREE.DirectionalLight(0xfff3d4, 3.4);
  sun.position.set(8, 6.2, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 32;
  sun.shadow.camera.left = -11;
  sun.shadow.camera.right = 11;
  sun.shadow.camera.top = 11;
  sun.shadow.camera.bottom = -11;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  const warm = new THREE.DirectionalLight(0xffd0e2, 0.45);
  warm.position.set(-5, 6, -3);
  scene.add(warm);
  const fill = new THREE.PointLight(0xffe7f2, 1.1, 16);
  fill.position.set(0.2, 2.4, 1.6);
  scene.add(hemi, sun, fill);

  const skyTex = makeSky();

  const room1 = new THREE.Group();
  const room2 = new THREE.Group();
  const questionRoom = new THREE.Group();
  questionRoom.visible = false;
  const sandbox = new THREE.Group();
  room1.add(sandbox);
  const phoneView = window.matchMedia("(pointer: coarse)").matches;
  const parkVideo = (src) => {
    const el = document.createElement("video");
    el.src = src;
    el.loop = true;
    el.muted = true;
    el.playsInline = true;
    el.preload = phoneView ? "auto" : "none";
    el.setAttribute("muted", "");
    el.setAttribute("playsinline", "");
    el.setAttribute("webkit-playsinline", "true");
    el.style.cssText = phoneView
      ? "position:fixed;left:0;top:0;width:160px;height:90px;opacity:0.01;pointer-events:none;z-index:-1;"
      : "position:fixed;left:-9999px;width:2px;height:2px;opacity:0;pointer-events:none";
    document.body.appendChild(el);
    let tex;
    if (phoneView) {
      const board = document.createElement("canvas");
      board.width = 480;
      board.height = 270;
      const ctx = board.getContext("2d", { alpha: false, desynchronized: true });
      tex = new THREE.CanvasTexture(board);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      el._paint = () => {
        if (el.readyState < 2) return;
        ctx.drawImage(el, 0, 0, board.width, board.height);
        tex.needsUpdate = true;
      };
    } else {
      tex = new THREE.VideoTexture(el);
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    return { el, tex };
  };
  const floorVideo = parkVideo("media/video2.mp4");
  const showerVideo = parkVideo("media/video1.mp4");
  const floorTex = floorVideo.tex;
  const showerTex = showerVideo.tex;
  const papers = [];
  const hangClip = (media, src, x, y, w, h) => {
    const group = new THREE.Group();
    group.position.set(x, y, -1.545);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.07, h + 0.07, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xfff6fa, roughness: 0.35, transparent: true, opacity: 0.78 })
    );
    frame.castShadow = true;
    frame.receiveShadow = true;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: media.tex, toneMapped: false })
    );
    screen.position.z = 0.016;
    group.add(frame, screen);
    group.traverse((obj) => {
      obj.userData.role = "clip";
      obj.userData.label = "影像";
      obj.userData.src = src;
    });
    sandbox.add(group);
  };
  hangClip(showerVideo, "media/video1.mp4", -1.42, 1.78, 0.5, 0.46);
  hangClip(floorVideo, "media/video2.mp4", -0.46, 1.74, 0.86, 0.5);
  const spots = [
    { at: [-0.28, 0.42], rot: 0.35, phase: 0.2 },
    { at: [0.02, 0.12], rot: -0.55, phase: 1.4 },
    { at: [-0.58, 0.78], rot: 1.1, phase: 2.6 }
  ];
  LETTERS.forEach((letter, i) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.23),
      new THREE.MeshBasicMaterial({ map: paintTissue(letter), side: THREE.DoubleSide, toneMapped: false })
    );
    mesh.userData.role = letter.id;
    mesh.userData.label = "紙巾";
    papers.push(trackPaper(mesh, sandbox, spots[i].at, spots[i].rot, spots[i].phase));
  });
  const intro = new THREE.Group();
  const introGround = new THREE.Mesh(
    new THREE.CircleGeometry(11, 56),
    new THREE.MeshBasicMaterial({ color: 0xc5d59a })
  );
  introGround.rotation.x = -Math.PI / 2;
  introGround.position.y = -0.02;
  intro.add(introGround);
  scene.add(room1, room2, questionRoom, intro);
  let introToilet = null;
  let preview = true;

  scene.add(camera);
  const mist = makeMist();
  camera.add(mist);

  const starPositions = new Float32Array(480 * 3);
  for (let i = 0; i < 480; i++) {
    const r = 8 + Math.random() * 28;
    const a = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.35) * 16;
    starPositions[i * 3] = Math.cos(a) * r;
    starPositions[i * 3 + 1] = y;
    starPositions[i * 3 + 2] = Math.sin(a) * r - 2;
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(starPositions, 3)),
    new THREE.PointsMaterial({ color: 0xf4efe2, size: 0.045, sizeAttenuation: true })
  );
  scene.add(stars);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(9, 48),
    new THREE.MeshLambertMaterial({ color: 0x39ff4a })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.015;
  ground.receiveShadow = true;
  room2.add(ground);
  const runners = [0xfff6ea, 0xff7a2a].map((color) => {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat);
    head.position.y = 1.22;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 4, 8), mat);
    torso.position.y = 0.82;
    const limb = () => new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.32, 3, 6), mat);
    const legL = limb();
    const legR = limb();
    const armL = limb();
    const armR = limb();
    legL.position.set(-0.08, 0.32, 0);
    legR.position.set(0.08, 0.32, 0);
    armL.position.set(-0.18, 0.96, 0);
    armR.position.set(0.18, 0.96, 0);
    group.add(head, torso, legL, legR, armL, armR);
    group.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; } });
    group.userData.legs = [legL, legR];
    group.userData.arms = [armL, armR];
    room2.add(group);
    return group;
  });
  const scrapGeos = [
    new THREE.SphereGeometry(0.055, 8, 6),
    new THREE.CapsuleGeometry(0.028, 0.11, 2, 5),
    new THREE.BoxGeometry(0.08, 0.04, 0.04)
  ];
  const scraps = [];
  const bathScraps = [];
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3aa0e8,
    emissive: 0x1568b0,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.42,
    roughness: 0.04,
    metalness: 0.02,
    depthWrite: false
  });
  const dropPiece = (runner, phase, parent, bag, floorY, material) => {
    const mesh = new THREE.Mesh(
      material ? scrapGeos[0] : scrapGeos[bag.length % scrapGeos.length],
      material || runner.children[0].material
    );
    mesh.raycast = () => {};
    const limb = Math.random() < 0.5 ? runner.userData.arms[0] : runner.userData.legs[1];
    const pos = new THREE.Vector3();
    limb.getWorldPosition(pos);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random(), Math.random(), Math.random());
    mesh.scale.setScalar(material ? 0.9 + Math.random() * 1.05 : 0.75 + Math.random() * 0.7);
    parent.add(mesh);
    const kick = material ? 0.12 + Math.random() * 0.28 : 0.55 + Math.random() * 0.9;
    const spread = material ? 0.18 : 0.6;
    bag.push({
      mesh,
      on: true,
      floorY,
      v: new THREE.Vector3(-Math.sin(phase) * kick * 0.35 + (Math.random() - 0.5) * spread, 0.7 + Math.random() * 0.8, Math.cos(phase) * kick * 0.35 + (Math.random() - 0.5) * spread),
      spin: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6)
    });
  };
  const dropScrap = (runner, phase) => dropPiece(runner, phase, room2, scraps, 0.05);
  const makeWalker = (color) => {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat);
    head.position.y = 1.22;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 4, 8), mat);
    torso.position.y = 0.82;
    const limb = () => new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.32, 3, 6), mat);
    const legL = limb();
    const legR = limb();
    const armL = limb();
    const armR = limb();
    legL.position.set(-0.08, 0.32, 0);
    legR.position.set(0.08, 0.32, 0);
    armL.position.set(-0.18, 0.96, 0);
    armR.position.set(0.18, 0.96, 0);
    group.add(head, torso, legL, legR, armL, armR);
    group.traverse((obj) => { if (obj.isMesh) obj.raycast = () => {}; });
    group.userData.legs = [legL, legR];
    group.userData.arms = [armL, armR];
    return group;
  };
  const bathLoop = [
    new THREE.Vector3(-1.75, 0, 1.35),
    new THREE.Vector3(1.75, 0, 1.35),
    new THREE.Vector3(1.75, 0, 1.22),
    new THREE.Vector3(0.40, 0, 1.22),
    new THREE.Vector3(0.40, 0, 0.18),
    new THREE.Vector3(-1.55, 0, 0.18),
    new THREE.Vector3(-1.75, 0, 0.42)
  ];
  const bathSegs = bathLoop.map((a, i) => {
    const b = bathLoop[(i + 1) % bathLoop.length];
    return { a, b, len: a.distanceTo(b) };
  });
  const bathLap = bathSegs.reduce((sum, seg) => sum + seg.len, 0);
  const bathWalker = makeWalker(0xfff6ea);
  bathWalker.scale.setScalar(0.78);
  room1.add(bathWalker);
  let bathDist = 0;
  const stepBath = (dt, t) => {
    bathDist += dt * 0.62;
    let along = bathDist % bathLap;
    let spot = bathSegs[0];
    for (const seg of bathSegs) {
      if (along <= seg.len) { spot = seg; break; }
      along -= seg.len;
    }
    const k = along / spot.len;
    bathWalker.position.lerpVectors(spot.a, spot.b, k);
    const dx = spot.b.x - spot.a.x;
    const dz = spot.b.z - spot.a.z;
    bathWalker.rotation.y = Math.atan2(dx, dz);
    const swing = Math.sin(t * 7.5) * 0.48;
    bathWalker.userData.legs[0].rotation.x = swing;
    bathWalker.userData.legs[1].rotation.x = -swing;
    bathWalker.userData.arms[0].rotation.x = -swing * 0.8;
    bathWalker.userData.arms[1].rotation.x = swing * 0.8;
    if (Math.random() < dt * 1.35) dropPiece(bathWalker, bathWalker.rotation.y, room1, bathScraps, 0.06, waterMat);
  };
  const settleBag = (bag, dt) => {
    bag.forEach((scrap) => {
      if (!scrap.on) return;
      scrap.v.y -= 9.4 * dt;
      scrap.mesh.position.addScaledVector(scrap.v, dt);
      scrap.mesh.rotation.x += scrap.spin.x * dt;
      scrap.mesh.rotation.z += scrap.spin.z * dt;
      if (scrap.mesh.position.y < scrap.floorY) {
        scrap.mesh.position.y = scrap.floorY;
        if (scrap.v.lengthSq() < 0.4) {
          scrap.on = false;
          scrap.v.set(0, 0, 0);
          return;
        }
        scrap.v.y = Math.abs(scrap.v.y) * 0.32;
        scrap.v.x *= 0.62;
        scrap.v.z *= 0.62;
      }
    });
  };

  const cloudTex = paintCloud();
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8 + (i % 4) * 0.55, 0.85 + (i % 3) * 0.18),
      new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    cloud.position.set(-8 + (i % 7) * 2.4, 2.7 + (i % 4) * 0.55, -1.2 - (i % 5) * 0.7);
    cloud.scale.setScalar(1.7 + (i % 3) * 0.45);
    cloud.userData.speed = 0.16 + (i % 5) * 0.05;
    cloud.userData.baseY = cloud.position.y;
    room2.add(cloud);
    clouds.push(cloud);
  }
  const introClouds = [];
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.95),
      new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    cloud.position.set(-8 + i * 2.2, 2.6 + (i % 3) * 0.45, -4.2);
    cloud.userData.speed = 0.12 + (i % 4) * 0.04;
    cloud.userData.baseY = cloud.position.y;
    intro.add(cloud);
    introClouds.push(cloud);
  }
  const meadowCount = 280;
  const meadowPos = new Float32Array(meadowCount * 3);
  const meadowBase = [];
  for (let i = 0; i < meadowCount; i++) {
    const r = 0.8 + Math.random() * 7.6;
    const a = Math.random() * Math.PI * 2;
    const y = 1.4 + Math.random() * 4.2;
    meadowPos[i * 3] = Math.cos(a) * r;
    meadowPos[i * 3 + 1] = y;
    meadowPos[i * 3 + 2] = Math.sin(a) * r;
    meadowBase.push({ x: meadowPos[i * 3], y, z: meadowPos[i * 3 + 2], p: Math.random() * Math.PI * 2 });
  }
  const meadowStars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(meadowPos, 3)),
    new THREE.PointsMaterial({ color: 0xfff6d2, size: 0.11, transparent: true, opacity: 0.95, depthWrite: false })
  );
  room2.add(meadowStars);
  room1.visible = false;
  room2.visible = false;
  intro.visible = true;
  scene.background = skyTex;
  scene.fog.color.set(0xc5dff0);
  scene.fog.density = 0.012;
  camera.position.set(0.15, 1.9, 7.4);
  camera.lookAt(0, 1.25, 0);
  const previewStarted = performance.now();
  function previewLoop() {
    if (!preview) return;
    const t = (performance.now() - previewStarted) / 1000;
    if (introToilet) {
      introToilet.rotation.y = t * 0.55;
      if (introToilet.material && introToilet.material.uniforms) introToilet.material.uniforms.time.value = t;
    }
    introClouds.forEach((cloud) => {
      cloud.position.x += cloud.userData.speed * 0.016;
      if (cloud.position.x > 10) cloud.position.x = -10;
      cloud.position.y = cloud.userData.baseY + Math.sin(t * 0.6 + cloud.position.x) * 0.08;
    });
    renderer.render(scene, camera);
    requestAnimationFrame(previewLoop);
  }
  previewLoop();

  const wraps = {};
  const M = {
    porcelain: new THREE.MeshStandardMaterial({ color: 0xedf2f5, roughness: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0x8c9ead, roughness: 0.28, metalness: 0.65 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0x8ccce0, roughness: 0.08, metalness: 0.15 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x75b8db, roughness: 0.08, transparent: true, opacity: 0.24, depthWrite: false }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7a4721, roughness: 0.8 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x4d2b14, roughness: 0.82 }),
    mattress: new THREE.MeshStandardMaterial({ color: 0xe0e6db, roughness: 0.9 }),
    pillow: new THREE.MeshStandardMaterial({ color: 0xf0d1b8, roughness: 0.86 }),
    desk: new THREE.MeshStandardMaterial({ color: 0x945e33, roughness: 0.7 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x594738, roughness: 0.8 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x59331a, roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x2e7a33, roughness: 0.9 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x737a7a, roughness: 0.95 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xeba629, roughness: 0.35, metalness: 0.45 }),
    hammerWood: new THREE.MeshStandardMaterial({ color: 0x6b3d1a, roughness: 0.8 }),
    hammerMetal: new THREE.MeshStandardMaterial({ color: 0x616e7a, roughness: 0.32, metalness: 0.7 })
  };
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x6d3554, transparent: true, opacity: 0.88 });
  Object.values(M).forEach((mat) => {
    mat.transparent = true;
    if (mat !== M.glass) mat.opacity = 0.46;
    mat.roughness = Math.min(mat.roughness, 0.32);
    mat.emissive = mat.color.clone();
    mat.emissiveIntensity = 0.1;
    mat.depthWrite = mat === M.glass ? false : true;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = 1;
    mat.polygonOffsetUnits = 1;
  });
  const dress = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 18), edgeMat);
    lines.raycast = () => {};
    lines.renderOrder = 3;
    mesh.add(lines);
    return mesh;
  };
  const boxOf = (parent, pos, size, material, rot) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    dress(mesh);
    parent.add(mesh);
    return mesh;
  };
  const cylOf = (parent, pos, size, material, rot) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 16), material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(size[0], size[1], size[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    dress(mesh);
    parent.add(mesh);
    return mesh;
  };
  const sphOf = (parent, pos, size, material) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(size[0], size[1], size[2]);
    dress(mesh);
    parent.add(mesh);
    return mesh;
  };
  const adopt = (group, role, parent, hidden) => {
    tag(group, role, LABELS[role] || role);
    parent.add(group);
    addHitBox(group);
    if (hidden) group.visible = false;
    wraps[role] = group;
    return group;
  };
  const shell = (w, h, d, pos, opacity, receive) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boardMaterial(Math.max(3, w * 1.6), Math.max(2, h), opacity, receive));
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.receiveShadow = !!receive;
    mesh.castShadow = false;
    mesh.raycast = () => {};
    sandbox.add(mesh);
  };
  shell(4, 0.08, 3.2, [0, -0.04, 0], 0.82, true);
  shell(4, 2.4, 0.12, [0, 1.2, -1.66], 0.48, false);
  shell(0.12, 2.4, 3.2, [-2.06, 1.2, 0], 0.48, false);
  shell(0.12, 2.4, 3.2, [2.06, 1.2, 0], 0.48, false);

  const toilet = new THREE.Group();
  toilet.position.set(-1.12, 0, -0.78);
  cylOf(toilet, [0, 0.10, 0.07], [0.46, 0.20, 0.58], M.porcelain);
  sphOf(toilet, [0, 0.29, 0.10], [0.25, 0.15, 0.32], M.porcelain);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.25, 8, 18), M.porcelain);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(0.19, 0.025, 0.25);
  seat.position.set(0, 0.405, 0.10);
  dress(seat);
  toilet.add(seat);
  boxOf(toilet, [0, 0.55, -0.25], [0.44, 0.48, 0.17], M.porcelain);
  boxOf(toilet, [0, 0.43, -0.20], [0.42, 0.045, 0.16], M.porcelain);
  adopt(toilet, "toilet", sandbox);

  const sink = new THREE.Group();
  sink.position.set(0.65, 0, -1.16);
  boxOf(sink, [0, 0.35, -0.08], [0.38, 0.70, 0.16], M.porcelain);
  boxOf(sink, [0, 0.78, 0.08], [0.70, 0.16, 0.50], M.porcelain);
  cylOf(sink, [0, 0.98, -0.08], [0.055, 0.22, 0.055], M.chrome);
  cylOf(sink, [0, 0.99, 0.03], [0.25, 0.045, 0.045], M.chrome, [0, 0, Math.PI / 2]);
  cylOf(sink, [-0.22, 0.91, -0.08], [0.07, 0.05, 0.07], M.chrome, [Math.PI / 2, 0, 0]);
  cylOf(sink, [0.22, 0.91, -0.08], [0.07, 0.05, 0.07], M.chrome, [Math.PI / 2, 0, 0]);
  adopt(sink, "sink", sandbox);

  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(0.65, 1.55, -1.585);
  boxOf(mirrorGroup, [0, 0, 0], [0.82, 0.57, 0.035], M.mirror);
  boxOf(mirrorGroup, [0, 0.315, 0.01], [0.90, 0.04, 0.05], M.chrome);
  boxOf(mirrorGroup, [0, -0.315, 0.01], [0.90, 0.04, 0.05], M.chrome);
  boxOf(mirrorGroup, [-0.43, 0, 0.01], [0.04, 0.67, 0.05], M.chrome);
  boxOf(mirrorGroup, [0.43, 0, 0.01], [0.04, 0.67, 0.05], M.chrome);
  adopt(mirrorGroup, "mirror", sandbox);

  const shower = new THREE.Group();
  shower.position.set(1.34, 0, 0.18);
  boxOf(shower, [0, 0.04, 0], [0.84, 0.08, 0.84], M.porcelain);
  cylOf(shower, [0.32, 0.98, -0.29], [0.055, 1.86, 0.055], M.chrome);
  cylOf(shower, [0.15, 1.88, -0.29], [0.36, 0.045, 0.045], M.chrome, [0, 0, Math.PI / 2]);
  cylOf(shower, [0, 1.86, -0.29], [0.34, 0.055, 0.34], M.chrome);
  cylOf(shower, [0.32, 0.82, -0.37], [0.13, 0.075, 0.13], M.chrome, [Math.PI / 2, 0, 0]);
  cylOf(shower, [0.12, 1.15, -0.37], [0.035, 0.60, 0.035], M.chrome);
  cylOf(shower, [0.22, 1.45, -0.37], [0.22, 0.035, 0.035], M.chrome, [0, 0, Math.PI / 2]);
  boxOf(shower, [-0.43, 1.05, 0], [0.035, 1.85, 0.82], M.glass);
  adopt(shower, "shower", sandbox);

  const bed = new THREE.Group();
  bed.position.set(-2.0, 0, -0.65);
  boxOf(bed, [0, 0.24, 0], [1.80, 0.28, 2.10], M.wood);
  boxOf(bed, [0, 0.48, 0.04], [1.68, 0.22, 1.96], M.mattress);
  boxOf(bed, [0, 0.70, -1.04], [1.84, 0.82, 0.12], M.woodDark);
  [[-0.76, -0.88], [0.76, -0.88], [-0.76, 0.88], [0.76, 0.88]].forEach((p) => {
    cylOf(bed, [p[0], 0.07, p[1]], [0.10, 0.14, 0.10], M.woodDark);
  });
  sphOf(bed, [0, 0.67, -0.72], [0.42, 0.12, 0.24], M.pillow);
  adopt(bed, "bed", room2);

  const desk = new THREE.Group();
  desk.position.set(1.55, 0, -0.82);
  boxOf(desk, [0, 0.72, 0], [1.42, 0.09, 0.66], M.desk);
  [[-0.61, -0.23], [0.61, -0.23], [-0.61, 0.23], [0.61, 0.23]].forEach((p) => {
    boxOf(desk, [p[0], 0.35, p[1]], [0.10, 0.70, 0.10], M.woodDark);
  });
  adopt(desk, "desk", room2);

  const chair = new THREE.Group();
  chair.position.set(1.55, 0, 0.22);
  boxOf(chair, [0, 0.45, 0], [0.52, 0.09, 0.50], M.chair);
  boxOf(chair, [0, 0.78, 0.24], [0.52, 0.70, 0.08], M.chair);
  [[-0.20, -0.18], [0.20, -0.18], [-0.20, 0.18], [0.20, 0.18]].forEach((p) => {
    cylOf(chair, [p[0], 0.22, p[1]], [0.07, 0.44, 0.07], M.woodDark);
  });
  room2.add(chair);

  const pillow = new THREE.Group();
  pillow.position.set(0.10, 0.08, 1.02);
  pillow.rotation.y = 0.30;
  sphOf(pillow, [0, 0, 0], [0.42, 0.12, 0.24], M.pillow);
  adopt(pillow, "pillow", room1, true);

  const hammer = new THREE.Group();
  hammer.position.set(0.78, 0.055, 0.88);
  hammer.rotation.y = -0.42;
  boxOf(hammer, [0, 0.045, 0], [0.46, 0.055, 0.055], M.hammerWood);
  boxOf(hammer, [0.22, 0.105, 0], [0.18, 0.12, 0.13], M.hammerMetal);
  boxOf(hammer, [0.315, 0.145, 0.035], [0.10, 0.045, 0.035], M.hammerMetal, [0, 0, 0.25]);
  boxOf(hammer, [0.315, 0.145, -0.035], [0.10, 0.045, 0.035], M.hammerMetal, [0, 0, 0.25]);
  adopt(hammer, "hammer", room1, true);

  const scenery = new THREE.Group();
  const addTree = (x, z, s) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    cylOf(tree, [0, 0.45, 0], [0.16, 0.90, 0.16], M.trunk);
    sphOf(tree, [0, 1.10, 0], [0.48, 0.52, 0.48], M.leaf);
    sphOf(tree, [0.12, 1.52, 0.08], [0.36, 0.42, 0.36], M.leaf);
    scenery.add(tree);
  };
  addTree(-4.7, -2.8, 1);
  addTree(4.5, -3.0, 1.15);
  addTree(4.8, 2.5, 0.9);
  addTree(-4.2, 2.8, 0.85);
  sphOf(scenery, [-3.6, 0.12, 1.4], [0.35, 0.18, 0.28], M.rock);
  sphOf(scenery, [3.3, 0.10, 1.6], [0.28, 0.14, 0.22], M.rock);
  scenery.traverse((obj) => { if (obj.isMesh) obj.raycast = () => {}; });
  room2.add(scenery);

  if (onProgress) onProgress(1);
  let introWarm = false;
  function warmIntro() {
    if (introWarm) return;
    introWarm = true;
    const budget = Math.min(window.innerWidth, window.innerHeight) < 820 ? 700 : 1400;
    loadGltf("models/runtime/toilet.glb").then((gltf) => {
      const model = gltf.scene;
      fitToHeight(model, 0.95);
      const donor = new THREE.Group();
      model.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const mesh = new THREE.Mesh(obj.geometry, new THREE.MeshBasicMaterial());
        mesh.matrix.copy(obj.matrixWorld);
        mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
        donor.add(mesh);
      });
      introToilet = buildGlyphs(donor, budget, 0.68);
      introToilet.scale.setScalar(3.6);
      intro.add(introToilet);
    }).catch((err) => console.warn(err));
  }

  const idleDissolve = { target: 0, amount: 0, update() {} };
  let bedDissolve = idleDissolve;
  let deskDissolve = idleDissolve;
  let panorama = null;
  const rest = Promise.resolve();

  const mirrorCanvas = document.createElement("canvas");
  mirrorCanvas.width = 512;
  mirrorCanvas.height = 512;
  const mirrorCtx = mirrorCanvas.getContext("2d");
  const mirrorTexture = new THREE.CanvasTexture(mirrorCanvas);
  mirrorTexture.colorSpace = THREE.SRGBColorSpace;
  let brush = "#1a1a1a";
  let lastUV = null;
  let strokes = 0;

  function paintGlass() {
    const w = mirrorCanvas.width;
    const h = mirrorCanvas.height;
    mirrorCtx.clearRect(0, 0, w, h);
    mirrorCtx.fillStyle = "rgba(190, 220, 226, 0.16)";
    mirrorCtx.fillRect(0, 0, w, h);
    mirrorTexture.needsUpdate = true;
    strokes = 0;
  }
  paintGlass();

  wraps.mirror.updateWorldMatrix(true, true);
  const mirrorBox = new THREE.Box3().setFromObject(wraps.mirror);
  const mirrorSize = mirrorBox.getSize(new THREE.Vector3());
  const mirrorCenter = mirrorBox.getCenter(new THREE.Vector3());
  const drawPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(0.45, mirrorSize.x * 0.86), Math.max(0.6, mirrorSize.y * 0.88)),
    new THREE.MeshBasicMaterial({ map: mirrorTexture, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false })
  );
  drawPlane.position.set(mirrorCenter.x, mirrorCenter.y, mirrorBox.max.z + 0.025);
  drawPlane.userData.role = "mirrorDraw";
  drawPlane.userData.label = "鏡子";
  drawPlane.renderOrder = 4;
  drawPlane.visible = false;
  room1.add(drawPlane);

  const key = createKey();
  key.position.set(0.86, 0.16, 0.88);
  key.scale.setScalar(0.72);
  room2.add(key);
  wraps.key = key;
  let waterTick = 0;
  let videoPaint = 0;
  let frameAcc = 0;
  const idleGrass = { group: new THREE.Group(), setMouse() {}, clearMouse() {}, update() {} };
  let grass = idleGrass;
  room2.add(grass.group);
  let grassReady = false;
  function ensureGrass() {
    if (grassReady) return;
    grassReady = true;
    room2.remove(grass.group);
    grass = createGrass();
    room2.add(grass.group);
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundPoint = new THREE.Vector3();
  const clock = new THREE.Clock();
  let mode = "room1";
  let still = false;
  function syncVideo() {
    const on = room1.visible && !still;
    const phone = window.matchMedia("(pointer: coarse)").matches;
    [floorVideo.el, showerVideo.el].forEach((el) => {
      if (on) {
        const pending = el.play();
        if (pending && pending.catch) pending.catch(() => {});
      } else if (!(phone && el.dataset.primed === "1")) {
        el.pause();
      }
    });
  }
  let drawing = false;
  let choiceVisible = false;
  let play = null;
  let shards = null;
  let burst = null;
  const pulses = [];
  const blend = {
    on: false,
    t: 0,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3()
  };

  room2.visible = false;
  let visual = "room1";

  function resize() {
    const view = window.visualViewport;
    const width = view ? view.width : window.innerWidth;
    const height = view ? view.height : window.innerHeight;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  function setNdc(x, y) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((x - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((y - rect.top) / rect.height) * 2 + 1;
  }

  function startBlend(pos, target) {
    blend.on = true;
    blend.t = 0;
    blend.from.copy(camera.position);
    blend.to.set(pos[0], pos[1], pos[2]);
    blend.fromTarget.copy(controls.target);
    blend.toTarget.set(target[0], target[1], target[2]);
    controls.enabled = false;
  }

  function applyCamera(modeName, animate) {
    const presets = {
      intro: { pos: [0.15, 1.9, 7.4], target: [0, 1.25, 0], min: 2, max: 16 },
      room1: { pos: [0, 2.49, 4.99], target: [0, 0.85, 0.05], min: 0.45, max: 14 },
      room2: { pos: [3.23, 3.35, 7.23], target: [0, 0.55, 0], min: 0.7, max: 18 },
      questions: { pos: [0.15, 3.35, 9.35], target: [0.15, 3.2, 6.55], min: 1.8, max: 18 },
      room4: { pos: [0.65, 1.70, -0.62], target: [0.65, 1.42, -1.58], min: 0.42, max: 2.15 }
    };
    const preset = presets[modeName] || presets.room1;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    controls.touches.ONE = coarse && modeName === "room4" ? -1 : 0;
    controls.touches.TWO = 2;
    controls.minDistance = preset.min;
    controls.maxDistance = modeName === "room4" && coarse ? 5 : preset.max;
    let pos = preset.pos;
    let target = preset.target;
    if (modeName === "room4" && coarse) {
      pos = [0.65, 1.92, 0.35];
      target = [0.65, 1.42, -1.58];
    }
    if (modeName === "room4") {
      controls.minAzimuthAngle = -0.42;
      controls.maxAzimuthAngle = 0.42;
      controls.minPolarAngle = 1.02;
      controls.maxPolarAngle = 1.72;
    } else {
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      controls.minPolarAngle = 0.02;
      controls.maxPolarAngle = Math.PI - 0.02;
    }
    if (animate) startBlend(pos, target);
    else {
      camera.position.set(pos[0], pos[1], pos[2]);
      controls.target.set(target[0], target[1], target[2]);
      camera.lookAt(controls.target);
      controls.enabled = modeName === "room1" || modeName === "room2";
    }
  }

  function proximity(object, pointerNdc) {
    if (!object || !object.visible) return 0;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(object, true);
    if (hits.length) return 1;
    const center = new THREE.Vector3();
    new THREE.Box3().setFromObject(object).getCenter(center);
    center.project(camera);
    const dist = Math.hypot(center.x - pointerNdc.x, center.y - pointerNdc.y);
    return THREE.MathUtils.clamp(1 - dist / 0.46, 0, 1);
  }

  const api = {
    canvas,
    strokes: 0,
    onShake: null,
    onWater: null,
    resize,
    setBrush(color) { brush = color; },
    exportMirror() { return mirrorCanvas.toDataURL("image/jpeg", 0.72); },
    importMirror(url) {
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        mirrorCtx.drawImage(img, 0, 0, mirrorCanvas.width, mirrorCanvas.height);
        mirrorTexture.needsUpdate = true;
      };
      img.src = url;
    },
    resetMirror() {
      paintGlass();
      this.strokes = 0;
    },
    crackMirror() {
      const w = mirrorCanvas.width;
      const h = mirrorCanvas.height;
      const cx = w * 0.52;
      const cy = h * 0.48;
      mirrorCtx.save();
      mirrorCtx.strokeStyle = "rgba(255,255,255,0.88)";
      mirrorCtx.lineWidth = 3;
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        mirrorCtx.beginPath();
        mirrorCtx.moveTo(cx, cy);
        let x = cx;
        let y = cy;
        for (let step = 1; step <= 5; step++) {
          x = cx + Math.cos(angle + Math.sin(i + step) * 0.2) * step * 78;
          y = cy + Math.sin(angle + Math.cos(i * 1.3)) * step * 70;
          mirrorCtx.lineTo(x, y);
        }
        mirrorCtx.stroke();
      }
      mirrorCtx.restore();
      mirrorTexture.needsUpdate = true;
    },
    setMode(next, animate) {
      mode = next;
      const changed = visual !== next;
      const bathroom = next === "room1" || next === "room4";
      room1.visible = bathroom;
      room2.visible = next === "room2";
      intro.visible = next === "intro";
      questionRoom.visible = false;
      if (panorama) panorama.visible = false;
      mist.visible = bathroom || next === "questions";
      stars.visible = false;
      drawPlane.visible = next === "room4";
      if (next === "room2") ensureGrass();
      if (next === "questions") {
        scene.background = null;
        renderer.setClearColor(0xe56ab3);
        scene.fog.color.set(0xf9a3cb);
        scene.fog.density = 0.003;
        if (changed) applyCamera("questions", false);
        controls.enabled = false;
      } else if (next === "intro") {
        scene.background = skyTex;
        scene.fog.color.set(0xc5dff0);
        scene.fog.density = 0.01;
        if (changed) applyCamera("intro", false);
        controls.enabled = false;
      } else if (next === "room2") {
        scene.background = skyTex;
        scene.fog.color.set(0xb7d4ea);
        scene.fog.density = 0.012;
        if (changed) applyCamera("room2", animate);
      } else if (next === "room4" || next === "room1") {
        scene.background = null;
        renderer.setClearColor(0xe56ab3);
        scene.fog.color.set(0xf9a3cb);
        scene.fog.density = 0.003;
        if (changed) applyCamera(next, animate);
        controls.enabled = !still && !blend.on;
      }
      if (next === "intro" && bathScraps.length) {
        bathScraps.forEach((scrap) => room1.remove(scrap.mesh));
        bathScraps.length = 0;
        bathDist = 0;
      }
      if (next === "room2") {
        key.visible = true;
        controls.enabled = !still && !blend.on;
      }
      visual = next;
      syncVideo();
      if (!choiceVisible) {
        if (wraps.pillow) wraps.pillow.visible = false;
        if (wraps.hammer) wraps.hammer.visible = false;
      }
    },
    freeze() {
      controls.enabled = false;
      still = true;
      syncVideo();
    },
    thaw() {
      still = false;
      syncVideo();
    },
    resumeVideo() { syncVideo(); },
    primeClips() {
      if (!window.matchMedia("(pointer: coarse)").matches) return;
      [floorVideo.el, showerVideo.el].forEach((el) => {
        el.muted = true;
        el.playsInline = true;
        el.setAttribute("playsinline", "");
        el.setAttribute("webkit-playsinline", "true");
        el.style.cssText = "position:fixed;left:0;top:0;width:12px;height:12px;opacity:0.02;pointer-events:none;";
        el.dataset.primed = "1";
        if (el.readyState === 0) el.load();
        const pending = el.play();
        if (pending && pending.catch) pending.catch(() => {});
      });
    },
    warmIntro,
    setOrbit(on) { controls.enabled = on && !still; },
    pan(x, z) {
      controls.target.x += x;
      controls.target.z += z;
    },
    showChoice(on) {
      choiceVisible = on;
      const apply = () => {
        if (!wraps.pillow || !wraps.hammer) return;
        wraps.pillow.visible = on;
        wraps.hammer.visible = on;
        if (!on) return;
        wraps.pillow.position.set(0.10, 0.08, 1.02);
        wraps.pillow.rotation.y = 0.30;
        wraps.hammer.position.set(0.78, 0.055, 0.88);
        wraps.hammer.rotation.y = -0.42;
      };
      if (wraps.pillow && wraps.hammer) apply();
      else rest.then(apply);
    },
    focus(role) {
      if (role === "desk") startBlend([0.1, 1.15, -0.25], [0.1, 0.65, -1.75]);
      if (role === "bed") startBlend([0.05, 1.2, 1.55], [0.05, 0.4, -0.05]);
    },
    pulse(role) {
      const obj = wraps[role];
      if (obj) pulses.push({ obj, t: 0 });
    },
    showKey() { key.visible = true; },
    disperse(role) {
      const wrap = wraps[role];
      if (wrap) wrap.userData.scatter = 1;
    },
    reform() {
      Object.values(wraps).forEach((wrap) => {
        if (wrap) wrap.userData.scatter = 0;
      });
    },
    pick(x, y) {
      setNdc(x, y);
      raycaster.setFromCamera(ndc, camera);
      const roots = [];
      if (room1.visible) roots.push(room1);
      if (room2.visible) roots.push(room2);
      const hits = raycaster.intersectObjects(roots, true);
      for (const hit of hits) {
        if (!shown(hit.object)) continue;
        let node = hit.object;
        while (node) {
          if (node.userData && node.userData.role) {
            return { role: node.userData.role, label: node.userData.label || "", src: node.userData.src || "", uv: hit.uv, point: hit.point };
          }
          node = node.parent;
        }
      }
      return null;
    },
    paint(x, y, start) {
      if (mode !== "room4" || !drawPlane.visible) return false;
      setNdc(x, y);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(drawPlane, false);
      let uv = hits[0] && hits[0].uv;
      if (!uv) {
        const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -drawPlane.position.z);
        const point = new THREE.Vector3();
        if (!raycaster.ray.intersectPlane(plane, point)) {
          lastUV = null;
          return false;
        }
        const hw = drawPlane.geometry.parameters.width / 2;
        const hh = drawPlane.geometry.parameters.height / 2;
        const dx = point.x - drawPlane.position.x;
        const dy = point.y - drawPlane.position.y;
        if (Math.abs(dx) > hw || Math.abs(dy) > hh) {
          lastUV = null;
          return false;
        }
        uv = { x: (dx / hw + 1) / 2, y: (dy / hh + 1) / 2 };
      }
      const px = uv.x * mirrorCanvas.width;
      const py = (1 - uv.y) * mirrorCanvas.height;
      mirrorCtx.lineCap = "round";
      mirrorCtx.lineJoin = "round";
      mirrorCtx.strokeStyle = brush;
      mirrorCtx.lineWidth = 16;
      mirrorCtx.beginPath();
      if (start || !lastUV) {
        mirrorCtx.moveTo(px, py);
        mirrorCtx.lineTo(px + 0.2, py + 0.2);
      } else {
        mirrorCtx.moveTo(lastUV.x, lastUV.y);
        mirrorCtx.lineTo(px, py);
      }
      mirrorCtx.stroke();
      lastUV = { x: px, y: py };
      mirrorTexture.needsUpdate = true;
      strokes += 1;
      this.strokes = strokes;
      return true;
    },
    endStroke() { lastUV = null; },
    playPillow() {
      this.showChoice(true);
      return new Promise((resolve) => {
        const start = () => {
          if (!wraps.pillow) { resolve(); return; }
          play = { kind: "pillow", t: 0, resolve, from: wraps.pillow.position.clone() };
        };
        if (wraps.pillow) start();
        else rest.then(start);
      });
    },
    playHammer() {
      this.showChoice(true);
      return new Promise((resolve) => {
        const start = () => {
          if (!wraps.hammer) { resolve(); return; }
          play = {
            kind: "hammer",
            t: 0,
            resolve,
            from: wraps.hammer.position.clone(),
            rot: wraps.hammer.rotation.z,
            hit: false
          };
        };
        if (wraps.hammer) start();
        else rest.then(start);
      });
    },
    cancelPlay() {
      if (play) {
        const done = play.resolve;
        play = null;
        done();
      }
    },
    update(pointer) {
      const raw = clock.getDelta();
      frameAcc += raw;
      if (frameAcc < 0.033) return;
      const dt = Math.min(frameAcc, 0.05);
      frameAcc = 0;
      const t = clock.elapsedTime;
      if (!still) mist.material.uniforms.time.value = t;
      if (blend.on) {
        blend.t = Math.min(1, blend.t + dt / 1.15);
        const k = blend.t < 0.5 ? 4 * blend.t * blend.t * blend.t : 1 - Math.pow(-2 * blend.t + 2, 3) / 2;
        camera.position.lerpVectors(blend.from, blend.to, k);
        controls.target.lerpVectors(blend.fromTarget, blend.toTarget, k);
        camera.lookAt(controls.target);
        if (blend.t >= 1) {
          blend.on = false;
          controls.enabled = mode === "room1" || mode === "room2" || mode === "room4";
        }
      } else if (controls.enabled) {
        controls.update();
      }

      if (mode === "room2" && pointer.active) {
        setNdc(pointer.x, pointer.y);
        bedDissolve.target = wraps.bed ? proximity(wraps.bed, ndc) : 0;
        deskDissolve.target = wraps.desk ? proximity(wraps.desk, ndc) : 0;
        raycaster.setFromCamera(ndc, camera);
        if (raycaster.ray.intersectPlane(groundPlane, groundPoint)) grass.setMouse(groundPoint.x, groundPoint.z);
        else grass.clearMouse();
      } else {
        bedDissolve.target = 0;
        deskDissolve.target = 0;
        grass.clearMouse();
      }
      bedDissolve.update();
      deskDissolve.update();
      grass.update();

      if (preview) preview = false;
      if (mode === "intro") {
        if (introToilet) {
          introToilet.rotation.y += dt * 0.55;
          if (introToilet.material && introToilet.material.uniforms) introToilet.material.uniforms.time.value = t;
        }
        introClouds.forEach((cloud) => {
          cloud.position.x += cloud.userData.speed * dt;
          cloud.position.y = cloud.userData.baseY + Math.sin(t * 0.6 + cloud.position.x) * 0.08;
          if (cloud.position.x > 10) cloud.position.x = -10;
        });
      }
      if (mode === "room2") {
        const positions = meadowStars.geometry.attributes.position;
        meadowBase.forEach((star, i) => {
          positions.setX(i, star.x + Math.sin(t * 0.35 + star.p) * 0.35);
          positions.setY(i, star.y + Math.sin(t * 0.55 + star.p) * 0.22);
          positions.setZ(i, star.z + Math.cos(t * 0.28 + star.p) * 0.35);
        });
        positions.needsUpdate = true;
        clouds.forEach((cloud) => {
          cloud.position.x += cloud.userData.speed * dt;
          cloud.position.y = cloud.userData.baseY + Math.sin(t * 0.7 + cloud.position.x) * 0.12;
          if (cloud.position.x > 9.5) cloud.position.x = -9.5;
          cloud.lookAt(camera.position);
        });
      }

      const canHover = mode === "room1" || mode === "room2" || mode === "room4";
      let hoverRole = null;
      if (pointer && pointer.active && canHover && !drawing) {
        setNdc(pointer.x, pointer.y);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(Object.values(wraps), true);
        const found = hits.find((hit) => shown(hit.object) && hit.object.userData.role !== "mirrorDraw");
        if (found) {
          let node = found.object;
          while (node && !node.userData.role) node = node.parent;
          hoverRole = node ? node.userData.role : null;
        }
      }
      Object.values(wraps).forEach((wrap) => {
        if (!wrap || wrap === key || wrap === wraps.pillow || wrap === wraps.hammer) return;
        if (wrap.userData.baseY == null) wrap.userData.baseY = wrap.position.y;
        const lift = hoverRole === wrap.userData.role ? 0.045 : 0;
        wrap.position.y += (wrap.userData.baseY + lift - wrap.position.y) * 0.16;
      });

      Object.values(wraps).forEach((wrap) => {
        const glyphs = wrap && wrap.userData.glyphs;
        if (!glyphs) return;
        const uniforms = glyphs.material.uniforms;
        if (!still) uniforms.time.value = t;
        const locked = wrap.userData.scatter || 0;
        const hover = hoverRole === wrap.userData.role ? 0.4 : 0;
        const target = Math.max(locked, hover);
        uniforms.scatter.value += (target - uniforms.scatter.value) * Math.min(1, dt * 3);
      });

      waterTick += dt;
      if (waterTick > 0.35 && api.onWater) {
        waterTick = 0;
        if (mode === "room1" || mode === "room4") {
          api.onWater({ toilet: 0.55, sink: 0.42, shower: 0.62 });
        }
      }

      if (!still) {
        papers.forEach((paper) => {
          const drift = paper.userData.drift;
          paper.position.x = drift.ox + Math.sin(t * 0.32 + drift.phase) * drift.radius;
          paper.position.z = drift.oz + Math.cos(t * 0.27 + drift.phase) * drift.radius * 0.85;
          paper.rotation.z = drift.rot + Math.sin(t * 0.4 + drift.phase) * 0.18;
        });
      }
      if (room1.visible && !still) {
        if (phoneView) {
          const stamp = performance.now();
          if (stamp - videoPaint > 90) {
            videoPaint = stamp;
            if (floorVideo.el._paint) floorVideo.el._paint();
            if (showerVideo.el._paint) showerVideo.el._paint();
          }
        } else {
          floorTex.needsUpdate = true;
          showerTex.needsUpdate = true;
        }
      }
      if (mode === "room2" && !still) {
        runners.forEach((runner, index) => {
          const phase = t * 0.62 + index * 0.7;
          runner.position.set(Math.cos(phase) * 5.4, 0, Math.sin(phase) * 3.6);
          runner.rotation.y = -phase + Math.PI / 2;
          const swing = Math.sin(t * 9 + index) * 0.85;
          runner.userData.legs[0].rotation.x = swing;
          runner.userData.legs[1].rotation.x = -swing;
          runner.userData.arms[0].rotation.x = -swing;
          runner.userData.arms[1].rotation.x = swing;
          if (Math.random() < dt * 1.35) dropScrap(runner, phase);
        });
        settleBag(scraps, dt);
      }
      if (!still && mode !== "intro") {
        stepBath(dt, t);
        settleBag(bathScraps, dt);
      }

      if (key.visible && !still) {
        key.position.set(0.86, 0.16 + Math.sin(t * 1.4) * 0.05, 0.88);
        key.rotation.y = t * 0.7;
        key.scale.setScalar(0.72 + Math.sin(t * 2.2) * 0.04);
      }
      if (choiceVisible && !play && wraps.pillow && wraps.hammer) {
        wraps.pillow.position.y = 0.72 + Math.sin(t * 1.5) * 0.05;
        wraps.hammer.rotation.z = 0.15 + Math.sin(t * 1.2) * 0.08;
      }
      if (!still) stars.rotation.y = t * 0.008;

      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].t += dt;
        const k = Math.sin(Math.min(1, pulses[i].t / 0.35) * Math.PI);
        pulses[i].obj.scale.setScalar(1 + k * 0.07);
        if (pulses[i].t > 0.35) {
          pulses[i].obj.scale.setScalar(1);
          pulses.splice(i, 1);
        }
      }

      if (play && play.kind === "pillow") {
        play.t += dt;
        const k = Math.min(1, play.t / 1.6);
        wraps.pillow.position.lerpVectors(play.from, new THREE.Vector3(drawPlane.position.x, 1.05, drawPlane.position.z + 1.05), k);
        wraps.pillow.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.08);
        if (play.t > 2.1) {
          wraps.pillow.scale.setScalar(1);
          const done = play.resolve;
          play = null;
          done();
        }
      }
      if (play && play.kind === "hammer") {
        play.t += dt;
        const k = Math.min(1, play.t / 0.85);
        const eased = k * k;
        const dest = new THREE.Vector3(drawPlane.position.x, drawPlane.position.y, drawPlane.position.z + 0.18);
        wraps.hammer.position.lerpVectors(play.from, dest, eased);
        wraps.hammer.rotation.z = play.rot + eased * 1.35;
        if (!play.hit && play.t > 0.72) {
          play.hit = true;
          this.crackMirror();
          spawnShards();
          if (this.onShake) this.onShake();
        }
        if (play.t > 1.7) {
          const done = play.resolve;
          play = null;
          done();
        }
      }
      if (shards) {
        shards.userData.life += dt;
        shards.children.forEach((piece) => {
          piece.position.addScaledVector(piece.userData.v, dt);
          piece.userData.v.y -= dt * 1.4;
          piece.rotation.z += dt * 2;
          piece.material.opacity = Math.max(0, 1 - shards.userData.life / 1.15);
        });
        if (shards.userData.life > 1.2) {
          scene.remove(shards);
          shards.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) obj.material.dispose();
          });
          shards = null;
        }
      }
      if (burst) {
        burst.userData.life += dt;
        const arr = burst.geometry.attributes.position.array;
        const vel = burst.userData.vel;
        for (let i = 0; i < vel.length; i++) arr[i] += vel[i] * dt;
        burst.geometry.attributes.position.needsUpdate = true;
        burst.material.opacity = Math.max(0, 1 - burst.userData.life / 0.8);
        if (burst.userData.life > 0.85) {
          scene.remove(burst);
          burst.geometry.dispose();
          burst.material.dispose();
          burst = null;
        }
      }
      renderer.render(scene, camera);
    }
  };

  function spawnShards() {
    if (shards) return;
    shards = new THREE.Group();
    shards.userData.life = 0;
    for (let i = 0; i < 18; i++) {
      const piece = new THREE.Mesh(
        new THREE.PlaneGeometry(0.08 + Math.random() * 0.16, 0.07 + Math.random() * 0.14),
        new THREE.MeshBasicMaterial({ color: 0xe7eef0, transparent: true, side: THREE.DoubleSide })
      );
      piece.position.copy(drawPlane.position);
      piece.userData.v = new THREE.Vector3((Math.random() - 0.5) * 1.8, 0.2 + Math.random() * 1.3, 0.2 + Math.random() * 1.1);
      shards.add(piece);
    }
    scene.add(shards);
    const count = 180;
    const positions = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions.set([drawPlane.position.x, drawPlane.position.y, drawPlane.position.z], i * 3);
      vel[i * 3] = (Math.random() - 0.5) * 2.4;
      vel[i * 3 + 1] = Math.random() * 1.8;
      vel[i * 3 + 2] = Math.random() * 1.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    burst = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd0e0, size: 0.035, transparent: true }));
    burst.userData.vel = vel;
    burst.userData.life = 0;
    scene.add(burst);
  }

  await rest;
  api.setMode("intro", false);
  return api;
}

