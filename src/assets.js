// Photo textures and models from Poly Haven (CC0). Everything is loaded before the world is built.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const TEXTURES = ['snow_02', 'weathered_brown_planks', 'old_planks_02', 'pine_bark', 'rusty_metal_02', 'poly_wool_herringbone', 'rock_face_03'];
const MODELS = ['barrel_stove', 'vintage_radio_transceiver', 'vintage_oil_lamp', 'wooden_axe', 'russian_food_cans_01', 'old_bed_frame',
  'painted_wooden_chair_01', 'wooden_table_02', 'wooden_crate_01', 'tree_stump_01', 'dead_tree_trunk_02', 'boulder_01'];

const manager = new THREE.LoadingManager();
const textureLoader = new THREE.TextureLoader(manager), gltfLoader = new GLTFLoader(manager), hdrLoader = new RGBELoader(manager);
let done = 0;
const total = TEXTURES.length * 3 + MODELS.length + 2;
const tick = (value) => {
  done++;
  const button = document.getElementById('start');
  if (button) button.textContent = `Loading ${Math.round(done / total * 100)}%`;
  return value;
};
// a file that fails to load leaves the built-in painted version in place
const quiet = (promise, what) => promise.catch((e) => { console.warn('missing asset', what, e); return null; }).then(tick);

const tex = async (id, name) => {
  const t = await quiet(textureLoader.loadAsync(`assets/textures/${id}/${name}.jpg`), `${id}/${name}`);
  if (!t) return null;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (name === 'diff') t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export const PHOTO = {}, MODEL = {};
await Promise.all([
  // a photographed overcast sky, and a fir branch rendered once from a scanned sapling (both from Poly Haven)
  quiet(hdrLoader.loadAsync('assets/sky/snow_field_2k.hdr'), 'sky').then((t) => { PHOTO.sky = t; }),
  quiet(textureLoader.loadAsync('assets/textures/fir_bough.png'), 'fir').then((t) => { PHOTO.fir = t; }),
  ...TEXTURES.map(async (id) => {
    const [map, normalMap, roughnessMap] = await Promise.all(['diff', 'nor', 'rough'].map((n) => tex(id, n)));
    if (map && normalMap && roughnessMap) PHOTO[id] = { map, normalMap, roughnessMap };
  }),
  ...MODELS.map(async (id) => {
    const gltf = await quiet(gltfLoader.loadAsync(`assets/models/${id}/model.gltf`), id);
    if (!gltf) return;
    gltf.scene.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = (o.geometry.index?.count ?? 0) < 45000; } });
    MODEL[id] = gltf.scene;
  }),
]);

// A copy of a model, standing on y = 0 and centred, scaled so one dimension matches `size` in metres.
export function model(id, { h, w, d, ry = 0 } = {}) {
  const source = MODEL[id];
  if (!source) return null;
  const inner = source.clone(true); inner.rotation.y = ry;
  const turned = new THREE.Group(); turned.add(inner); turned.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(turned), s = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
  const k = h ? h / s.y : w ? w / s.x : d ? d / s.z : 1;
  turned.scale.setScalar(k); turned.position.set(-c.x * k, -bb.min.y * k, -c.z * k);
  const out = new THREE.Group(); out.add(turned);
  out.userData.size = s.multiplyScalar(k);
  return out;
}
