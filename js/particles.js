import * as THREE from "three";

export function toParticleCloud(root, color, budget = 11000, options = {}) {
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const meshes = [];
  root.traverse((obj) => {
    if (obj.isMesh) meshes.push(obj);
  });
  let total = 0;
  meshes.forEach((mesh) => {
    const attr = mesh.geometry && mesh.geometry.attributes && mesh.geometry.attributes.position;
    if (attr) total += attr.count;
  });
  const step = Math.max(1, Math.floor(total / budget));
  const samples = [];
  const v = new THREE.Vector3();
  meshes.forEach((mesh) => {
    const attr = mesh.geometry.attributes.position;
    if (!attr) return;
    for (let i = 0; i < attr.count; i += step) {
      v.fromBufferAttribute(attr, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
      samples.push(v.x, v.y, v.z);
    }
  });
  meshes.forEach((mesh) => {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if (!mat) return;
      ["map", "normalMap", "emissiveMap", "roughnessMap", "metalnessMap", "aoMap"].forEach((key) => {
        if (mat[key]) mat[key].dispose();
      });
      mat.dispose();
    });
    mesh.geometry.dispose();
    mesh.removeFromParent();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(samples, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size: options.size || 0.02,
    transparent: true,
    opacity: options.opacity == null ? 0.8 : options.opacity,
    depthWrite: false,
    blending: options.blending || THREE.AdditiveBlending,
    sizeAttenuation: true
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  root.add(points);
  return points;
}
