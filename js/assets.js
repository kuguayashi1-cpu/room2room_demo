import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const draco = new DRACOLoader();
draco.setDecoderPath("vendor/three/addons/libs/draco/");
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

export { loader as modelLoader };

export async function loadAssetMap() {
  const res = await fetch("asset-map.json?v=9");
  if (!res.ok) throw new Error("asset-map.json");
  return res.json();
}

export function loadGltf(url) {
  const split = url.indexOf("?");
  const path = split >= 0 ? url.slice(0, split) : url;
  const query = split >= 0 ? url.slice(split) : "";
  const safe = encodeURI(path) + query;
  return new Promise((resolve, reject) => {
    loader.load(safe, resolve, undefined, reject);
  });
}

export function loadTexture(url, THREE) {
  return new Promise((resolve, reject) => {
    const loaderTex = new THREE.TextureLoader();
    loaderTex.load(encodeURI(url), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      resolve(tex);
    }, undefined, reject);
  });
}
