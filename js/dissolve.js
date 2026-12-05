import * as THREE from "three";

export function attachDissolve(root, count = 2800) {
  let mesh = null;
  root.traverse((obj) => {
    if (!mesh && obj.isMesh) mesh = obj;
  });
  if (!mesh) return { target: 0, amount: 0, update() {} };

  const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const material = source.clone();
  material.transparent = true;
  material.opacity = 1;
  material.depthWrite = true;
  mesh.material = material;

  const attr = mesh.geometry.attributes.position;
  const step = Math.max(1, Math.floor(attr.count / count));
  const rest = [];
  const dirs = [];
  for (let i = 0; i < attr.count && rest.length / 3 < count; i += step) {
    rest.push(attr.getX(i), attr.getY(i), attr.getZ(i));
    const dx = Math.random() - 0.5;
    const dy = Math.random() * 0.85;
    const dz = Math.random() - 0.5;
    const len = Math.hypot(dx, dy, dz) || 1;
    const spread = 0.16 + Math.random() * 0.62;
    dirs.push((dx / len) * spread, (dy / len) * spread, (dz / len) * spread);
  }
  const restArr = new Float32Array(rest);
  const dirArr = new Float32Array(dirs);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(restArr.slice(), 3));
  const pointsMat = new THREE.PointsMaterial({
    color: 0xf6f1e6,
    size: 0.016,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true
  });
  const points = new THREE.Points(geo, pointsMat);
  points.frustumCulled = false;
  points.visible = false;
  points.raycast = () => {};
  mesh.add(points);

  const handle = {
    target: 0,
    amount: 0,
    update() {
      this.amount += (this.target - this.amount) * 0.075;
      const a = this.amount;
      material.opacity = 1 - a * 0.94;
      material.depthWrite = a < 0.45;
      pointsMat.opacity = Math.min(0.95, a * 1.2);
      if (a < 0.025) {
        if (points.visible) {
          geo.attributes.position.array.set(restArr);
          geo.attributes.position.needsUpdate = true;
          points.visible = false;
        }
        return;
      }
      points.visible = true;
      const arr = geo.attributes.position.array;
      for (let i = 0; i < restArr.length; i++) arr[i] = restArr[i] + dirArr[i] * a;
      geo.attributes.position.needsUpdate = true;
    }
  };
  return handle;
}
