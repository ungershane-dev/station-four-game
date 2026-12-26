import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FLOOR, mat, height } from './world.js';
import { TEX, label } from './textures.js';
import { model } from './assets.js';
import { braidedRug, blanket, pillow } from './fabric.js';
import { ringTexture, lumpy, dressDesk, mugGeometry, weatherTower } from './props.js';

const wood = mat(0xd8cabb, {}, 'planks'), dark = mat(0x8a7566, {}, 'timber'), beam = mat(0xb09a8a, {}, 'timber');
const metal = mat(0x8a8f96, { metalness: 0.65 }, 'iron'), iron = mat(0x5a5652, { metalness: 0.55 }, 'iron');
const brass = mat(0xb08a3e, { metalness: 0.9, roughness: 0.35 });
const cloth = mat(0x8e322b, {}, 'weave'), linen = mat(0xd8d2c2, {}, 'weave'), wool = mat(0x4d5a4a, {}, 'weave');
const snowM = mat(0xeef4fc, {}, 'snow'), paper = mat(0xd6ccb0);
const beige = mat(0xb9ad8e, { roughness: 0.65 }), beigeDark = mat(0x8f856c, { roughness: 0.7 }), black = mat(0x17181a, { roughness: 0.6 });

// Box whose texture keeps the same real-world scale on every face, with the grain following the long edge.
export function box(parent, w, h, d, material, x, y, z, shadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([fw, fh], f) => {
    for (let i = f * 4; i < f * 4 + 4; i++) {
      const u = uv.getX(i) * fw / 1.6, v = uv.getY(i) * fh / 1.6;
      if (fh > fw) uv.setXY(i, v, u); else uv.setXY(i, u, v);
    }
  });
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
function round(parent, w, h, d, material, x, y, z, r = 0.04) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(parent, r1, r2, h, material, x, y, z, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function strut(parent, a, b, r, material) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
  const m = box(parent, r, len, r, material, 0, 0, 0);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return m;
}
// soft contact shadow so furniture sits on the floor
function blob(parent, w, d, x, z, y = FLOOR + 0.031, o = 0.8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, opacity: o, depthWrite: false }));
  m.position.set(x, y, z); parent.add(m);
}
function frostTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 5200; i++) {
    const px = Math.random() * 1024, py = Math.random() * 256;
    const edge = Math.max(1 - py / 70, 1 - (256 - py) / 90, 0.15 - px / 800);
    if (Math.random() > edge) continue;
    x.strokeStyle = `rgba(225,240,255,${0.04 + Math.random() * 0.14 * edge})`; x.lineWidth = 0.6 + Math.random() * 2;
    const a = Math.random() * 6.28, l = 2 + Math.random() * 7;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function screenTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192;
  const x = c.getContext('2d');
  x.fillStyle = '#04140a'; x.fillRect(0, 0, 256, 192);
  x.fillStyle = '#5dff9a'; x.font = '13px monospace';
  ['STATION 4  WX TERMINAL', '----------------------', 'CAM 1  STAIR BASE', 'CAM 2  TRAIL HEAD', 'CAM 3  SPRING   (MANUAL)', 'CAM 4  RIDGE    (MANUAL)', '', 'PRESS E TO LOG IN _'].forEach((l, i) => x.fillText(l, 14, 30 + i * 20));
  x.fillStyle = '#0008'; for (let y = 0; y < 192; y += 3) x.fillRect(0, y, 256, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const SIDES = [
  { key: 'north', label: 'ridge (north)', dir: [0, -1] },
  { key: 'south', label: 'stair (south)', dir: [0, 1] },
  { key: 'west', label: 'spring (west)', dir: [-1, 0] },
  { key: 'east', label: 'forest (east)', dir: [1, 0] },
];

export function buildTower(scene) {
  const g = new THREE.Group(); scene.add(g);
  const use = [];   // interactable meshes
  const hot = (mesh, id, extra = {}) => { mesh.userData = { id, ...extra }; use.push(mesh); return mesh; };

  // legs and bracing
  const foot = 4, head = 2.7;
  const at = (sx, sz, y) => { const k = foot + (head - foot) * (y / FLOOR); return [sx * k, y, sz * k]; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { strut(g, at(sx, sz, -0.5), at(sx, sz, FLOOR), 0.3, beam); cyl(g, 0.5, 0.7, 0.45, mat(0x8a93a0, {}, 'rock'), sx * 4, 0.1, sz * 4, 8); }
  for (let lvl = 0; lvl < 3; lvl++) {
    const y0 = lvl * 4, y1 = y0 + 4;
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      strut(g, at(...a, y0), at(...b, y1), 0.1, dark); strut(g, at(...b, y0), at(...a, y1), 0.1, dark);
      strut(g, at(...a, y1), at(...b, y1), 0.16, beam);
    }
  }
  // zig-zag stairs on the south face
  for (let flight = 0; flight < 4; flight++) {
    const dir = flight % 2 ? -1 : 1, z = 4.7 - flight * 0.42;
    for (let s = 0; s < 12; s++) { box(g, 0.34, 0.07, 1, wood, dir * (-1.9 + s * 0.34), flight * 3 + s * 0.25 + 0.2, z); box(g, 0.3, 0.025, 0.9, snowM, dir * (-1.9 + s * 0.34), flight * 3 + s * 0.25 + 0.247, z, false); }
    strut(g, [dir * -2, flight * 3 + 1.1, z + 0.5], [dir * 2, flight * 3 + 4.1, z + 0.5], 0.08, dark);
  }

  // deck and walls
  box(g, 6.4, 0.25, 6.4, dark, 0, FLOOR - 0.13, 0);
  for (let i = -8; i <= 8; i++) box(g, 0.315, 0.03, 5.4, i % 3 ? wood : beam, i * 0.32, FLOOR + 0.005, 0, false);
  const H = 2.7, W = 2.75;
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4dd, transparent: true, opacity: 0.05, roughness: 0.75, depthWrite: false });
  const frost = new THREE.MeshStandardMaterial({ map: frostTexture(), transparent: true, depthWrite: false, roughness: 1 });
  const shutters = {};
  for (const side of SIDES) {
    const [dx, dz] = side.dir;
    const wall = new THREE.Group(); wall.position.set(dx * W, FLOOR, dz * W); wall.rotation.y = Math.atan2(-dx, -dz); g.add(wall);
    box(wall, 5.6, 0.95, 0.14, wood, 0, 0.475, 0);
    box(wall, 5.6, 0.08, 0.26, beam, 0, 0.98, 0.04);
    box(wall, 5.6, 0.1, 0.05, dark, 0, 0.05, 0.09);
    box(wall, 5.6, 0.4, 0.14, wood, 0, H - 0.2, 0);
    for (const x of [-2.75, -0.92, 0.92, 2.75]) box(wall, 0.11, 1.4, 0.16, beam, x, 1.65, 0);
    for (const x of [-1.83, 0, 1.83]) box(wall, 0.035, 1.3, 0.05, dark, x, 1.66, 0);
    for (const [material, z] of [[glass, 0], [frost, 0.005]]) { const pane = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.3), material); pane.position.set(0, 1.66, z); wall.add(pane); }
    const panel = new THREE.Group(); panel.position.set(0, 2.32, -0.1); wall.add(panel);
    for (let i = 0; i < 5; i++) box(panel, 5.45, 0.255, 0.07, i % 2 ? dark : beam, 0, -0.14 - i * 0.268, 0);
    for (const x of [-2.2, 2.2]) box(panel, 0.09, 1.34, 0.02, iron, x, -0.67, 0.045);
    panel.scale.y = 0.06;
    // the sill handle works the shutter above it
    const handle = box(wall, 0.9, 0.06, 0.07, iron, 0, 1.06, 0.18, false);
    hot(handle, 'shutter', { side: side.key });
    // and so does the middle of the window just above it, through an unseen target
    const reach = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshBasicMaterial({ visible: false }));
    reach.position.set(0, 1.36, 0.1); wall.add(reach);
    hot(reach, 'shutter', { side: side.key });
    shutters[side.key] = { panel, state: 'open', ...side };
  }
  // ceiling joists, roof, snow and icicles
  box(g, 6.3, 0.16, 6.3, dark, 0, FLOOR + H + 0.08, 0);
  for (let i = -2; i <= 2; i++) box(g, 0.16, 0.16, 5.5, beam, i * 1.1, FLOOR + H - 0.05, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.5, 4), mat(0x7a5c4c, {}, 'planks')); roof.rotation.y = Math.PI / 4; roof.position.y = FLOOR + H + 0.9; roof.castShadow = true; g.add(roof);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.7, 1.18, 4), snowM); cap.rotation.y = Math.PI / 4; cap.position.y = FLOOR + H + 1.19; g.add(cap);
  const ice = mat(0xcfe6ff, { transparent: true, opacity: 0.7, roughness: 0.15 });
  for (let i = 0; i < 90; i++) {
    const s = SIDES[i % 4], along = Math.random() * 6 - 3, len = 0.08 + Math.random() ** 2 * 0.34;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.022, len, 5), ice); c.rotation.x = Math.PI;
    c.position.set(s.dir[0] * 3.14 + s.dir[1] * along, FLOOR + H - len / 2, s.dir[1] * 3.14 + s.dir[0] * along); g.add(c);
  }
  weatherTower(g, at, FLOOR, snowM, iron, ice);
  cyl(g, 0.11, 0.11, 1.5, iron, 2.2, FLOOR + H + 0.7, -2.2, 12);      // stovepipe through the roof
  cyl(g, 0.19, 0.19, 0.06, iron, 2.2, FLOOR + H + 1.48, -2.2, 12);
  strut(g, [0.6, FLOOR + H + 1.4, 0], [0.6, FLOOR + H + 3.6, 0], 0.06, metal);
  // catwalk and railing outside the glass
  for (const side of SIDES) {
    const [dx, dz] = side.dir, deck = new THREE.Group(); deck.rotation.y = Math.atan2(dx, dz); deck.position.y = FLOOR; g.add(deck);
    box(deck, 7.6, 0.1, 0.9, wood, 0, -0.18, 3.35); box(deck, 7.4, 0.02, 0.6, snowM, 0, -0.12, 3.42, false);
    box(deck, 7.6, 0.08, 0.1, beam, 0, 0.62, 3.75); box(deck, 7.6, 0.05, 0.13, snowM, 0, 0.685, 3.75, false);
    for (let i = -5; i <= 5; i++) box(deck, 0.07, 0.8, 0.07, beam, i * 0.74, 0.22, 3.75);
  }

  const y = FLOOR;
  // ---------- cast iron stove (north-east) ----------
  const stove = new THREE.Group(); stove.position.set(2.05, y, -2.05); g.add(stove);
  blob(g, 1.4, 1.3, 2.05, -2.0);
  hot(round(stove, 0.78, 0.6, 0.66, iron, 0, 0.5, 0, 0.09), 'stove');
  round(stove, 0.9, 0.06, 0.76, iron, 0, 0.83, 0, 0.025);
  for (const x of [-0.3, 0.3]) for (const z of [-0.24, 0.24]) cyl(stove, 0.035, 0.055, 0.2, iron, x, 0.1, z, 8);
  box(stove, 0.56, 0.4, 0.03, black, 0, 0.47, 0.335);
  for (const [w, h, px, py] of [[0.6, 0.04, 0, 0.69], [0.6, 0.04, 0, 0.26], [0.04, 0.42, -0.29, 0.475], [0.04, 0.42, 0.29, 0.475]]) box(stove, w, h, 0.05, metal, px, py, 0.355);
  cyl(stove, 0.02, 0.02, 0.1, brass, 0.33, 0.47, 0.4, 8).rotation.x = Math.PI / 2;
  cyl(stove, 0.085, 0.085, 1.85, iron, 0.18, 1.78, -0.15);
  for (const py of [0.95, 1.7, 2.45]) cyl(stove, 0.1, 0.1, 0.05, metal, 0.18, py, -0.15);
  const kettle = cyl(stove, 0.11, 0.14, 0.16, mat(0x8b929a, { metalness: 0.9, roughness: 0.3 }), -0.2, 0.94, 0.05); kettle.userData = {};
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xc2410c });
  const ember = box(stove, 0.5, 0.09, 0.02, emberMat, 0, 0.32, 0.354, false);
  const flames = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, blending: THREE.AdditiveBlending, depthWrite: false, color: i % 3 ? 0xff8a2a : 0xffc25a, opacity: 0.8 }));
    f.position.set(-0.2 + (i % 5) * 0.1, 0.4, 0.362); stove.add(f); flames.push(f);
  }
  const fire = new THREE.PointLight(0xff7a2a, 6, 10, 1.5); fire.position.set(1.8, y + 0.62, -1.45); g.add(fire);
  const logs = new THREE.Group(); logs.position.set(1.12, y, -2.35); g.add(logs);
  blob(g, 1, 0.8, 1.15, -2.33);
  const barkM = mat(0xbfa892, {}, 'bark'), endM = new THREE.MeshStandardMaterial({ map: ringTexture(), roughness: 0.95 }), splitM = mat(0xd8ae7c, {}, 'planks');
  for (let i = 0; i < 12; i++) {                                  // every third piece is a split wedge
    const wedge = i % 3 === 2, r = 0.078 + (i % 5) * 0.004;
    const geo = lumpy(new THREE.CylinderGeometry(r, r * 1.08, 0.5 + (i % 4) * 0.025, 11, 3, false, 0, wedge ? Math.PI * 1.25 : Math.PI * 2), 0.07);
    const log = new THREE.Mesh(geo, [barkM, endM, endM]);
    if (wedge) { barkM.side = THREE.DoubleSide; }
    log.rotation.set(Math.PI / 2, i * 1.3, (i % 3 - 1) * 0.04); log.position.set((i % 4) * 0.17 - 0.25, 0.09 + Math.floor(i / 4) * 0.155, (i % 3) * 0.025); log.castShadow = true; logs.add(log);
  }

  // ---------- desk: vintage computer and radio ----------
  blob(g, 2.3, 1.1, -0.7, -2.2);
  const deskFrom = g.children.length;
  round(g, 1.95, 0.06, 0.78, wood, -0.7, y + 0.8, -2.22, 0.015);
  for (const x of [-1.6, 0.2]) for (const z of [-2.52, -1.92]) box(g, 0.07, 0.78, 0.07, dark, x, y + 0.39, z);
  box(g, 0.5, 0.16, 0.6, dark, -0.05, y + 0.69, -2.25); cyl(g, 0.02, 0.02, 0.03, brass, -0.05, y + 0.69, -1.94, 8).rotation.x = Math.PI / 2;
  const deskParts = g.children.slice(deskFrom);
  const pc = new THREE.Group(); pc.position.set(-1.12, y + 0.83, -2.26); g.add(pc);
  hot(round(pc, 0.66, 0.13, 0.5, beige, 0, 0.065, 0, 0.015), 'laptop');                       // desktop case
  for (let i = 0; i < 9; i++) box(pc, 0.012, 0.07, 0.01, beigeDark, -0.27 + i * 0.026, 0.065, 0.252, false);
  box(pc, 0.2, 0.014, 0.01, black, 0.14, 0.08, 0.252, false); box(pc, 0.02, 0.02, 0.012, new THREE.MeshBasicMaterial({ color: 0x55ff66 }), 0.27, 0.04, 0.252, false);
  hot(round(pc, 0.56, 0.44, 0.14, beige, 0, 0.37, 0.07, 0.03), 'laptop');                     // tube monitor
  round(pc, 0.46, 0.36, 0.3, beigeDark, 0, 0.37, -0.12, 0.07);
  box(pc, 0.45, 0.34, 0.012, black, 0, 0.375, 0.142, false);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.315), new THREE.MeshBasicMaterial({ map: screenTexture(), color: 0xcfcfcf }));
  screen.position.set(0, 0.375, 0.1495); pc.add(screen); hot(screen, 'laptop');
  const screenLight = new THREE.PointLight(0x55ff99, 0.35, 2.2, 1.8); screenLight.position.set(-1.12, y + 1.2, -1.85); g.add(screenLight);
  const keyboard = new THREE.Group(); keyboard.position.set(-1.12, y + 0.84, -1.93); keyboard.rotation.x = 0.07; g.add(keyboard);
  hot(round(keyboard, 0.56, 0.035, 0.2, beige, 0, 0.015, 0, 0.012), 'laptop');
  const keyGeo = new RoundedBoxGeometry(0.031, 0.018, 0.029, 1, 0.004), keys = new THREE.InstancedMesh(keyGeo, beigeDark, 70), d = new THREE.Object3D();
  for (let i = 0; i < 70; i++) { d.position.set(-0.243 + (i % 14) * 0.037, 0.039, -0.072 + Math.floor(i / 14) * 0.035); d.updateMatrix(); keys.setMatrixAt(i, d.matrix); }
  keyboard.add(keys);

  dressDesk(g, pc, y, black, paper);

  const radio = new THREE.Group(); radio.position.set(-0.22, y + 0.83, -2.25); g.add(radio);
  hot(round(radio, 0.54, 0.3, 0.24, mat(0x4b5744, { metalness: 0.4, roughness: 0.55 }, 'iron'), 0, 0.15, 0, 0.025), 'radio');
  for (let i = 0; i < 9; i++) box(radio, 0.19, 0.008, 0.008, black, 0.13, 0.07 + i * 0.022, 0.122, false);
  const dial = box(radio, 0.21, 0.07, 0.008, new THREE.MeshBasicMaterial({ color: 0x223322 }), -0.11, 0.2, 0.122, false);
  box(radio, 0.004, 0.06, 0.004, cloth, -0.08, 0.2, 0.128, false);
  for (const x of [-0.17, -0.05]) cyl(radio, 0.032, 0.032, 0.035, black, x, 0.09, 0.13).rotation.x = Math.PI / 2;
  strut(radio, [0.22, 0.3, 0], [0.34, 0.82, -0.05], 0.012, metal);
  cyl(radio, 0.04, 0.035, 0.1, black, -0.36, 0.05, 0.16);      // hand mic
  const paperA = box(g, 0.24, 0.006, 0.32, paper, 0.14, y + 0.835, -2.0, false); paperA.rotation.y = 0.3;
  cyl(g, 0.006, 0.006, 0.19, brass, 0.1, y + 0.845, -2.0, 6).rotation.z = Math.PI / 2;

  // ---------- bed (west) ----------
  blob(g, 1.6, 2.6, -2.15, 0.5);
  const bedFrom = g.children.length;
  for (const x of [-2.57, -1.72]) for (const z of [-0.47, 1.47]) box(g, 0.08, z < 0 ? 0.85 : 0.6, 0.08, dark, x, y + (z < 0 ? 0.42 : 0.3), z);
  box(g, 0.93, 0.16, 1.95, dark, -2.15, y + 0.23, 0.5);
  const bedParts = g.children.slice(bedFrom);
  round(g, 0.88, 0.18, 1.9, linen, -2.15, y + 0.39, 0.5, 0.07);
  const cover = blanket(0.9, 1.36, linen.normalMap); cover.position.set(-2.15, y + 0.505, 0.79); g.add(cover); hot(cover, 'bed');
  const cuff = blanket(0.91, 0.2, linen.normalMap); cuff.material = linen; cuff.position.set(-2.15, y + 0.538, 0.17); g.add(cuff);
  const slept = pillow(linen); slept.position.set(-2.15, y + 0.525, -0.21); slept.rotation.y = 0.06; g.add(slept);
  hot(round(g, 0.26, 0.055, 0.34, mat(0x4a2c1c), -2.0, y + 0.565, 1.25, 0.012), 'journal');
  box(g, 0.2, 0.004, 0.06, paper, -2.0, y + 0.595, 1.2, false);

  const chair = new THREE.Group(); chair.position.set(-0.65, y, -1.45); g.add(chair);
  round(chair, 0.46, 0.05, 0.44, wood, 0, 0.48, 0, 0.015);
  for (const x of [-0.19, 0.19]) { for (const z of [-0.18, 0.18]) cyl(chair, 0.022, 0.028, 0.47, dark, x, 0.235, z, 8); cyl(chair, 0.022, 0.022, 0.52, dark, x, 0.75, 0.2, 8); }
  for (const py of [0.72, 0.9]) round(chair, 0.44, 0.09, 0.03, wood, 0, py, 0.2, 0.012);
  const mug = new THREE.Group(); mug.position.set(-0.55, y + 0.89, -2.02); g.add(mug);
  mug.add(new THREE.Mesh(mugGeometry(), mat(0xdfe6ec, { roughness: 0.22 })));
  cyl(mug, 0.047, 0.047, 0.004, mat(0x2a160c, { roughness: 0.15 }), 0, 0.038, 0);
  const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.01, 8, 16), mat(0xdfe6ec, { roughness: 0.3 })); handleRing.position.x = 0.065; mug.add(handleRing);

  // ---------- kerosene lantern ----------
  const lamp = new THREE.Group(); lamp.position.set(0, y + 2.2, 0); g.add(lamp);
  strut(lamp, [0, 0.16, 0], [0, 0.45, 0], 0.012, metal);
  cyl(lamp, 0.1, 0.12, 0.08, brass, 0, -0.13, 0); cyl(lamp, 0.02, 0.1, 0.07, brass, 0, 0.13, 0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0x554433 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), bulbMat); bulb.scale.y = 1.7; bulb.position.y = -0.02; lamp.add(bulb);
  cyl(lamp, 0.055, 0.08, 0.18, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false }), 0, -0.005, 0).castShadow = false;
  for (const x of [-0.095, 0.095]) strut(lamp, [x, -0.1, 0], [x * 0.55, 0.13, 0], 0.01, brass);
  const lampLight = new THREE.PointLight(0xffb566, 0, 13, 1.45); lampLight.position.set(0, y + 2.02, 0); g.add(lampLight);
  const fill = new THREE.PointLight(0xbcd2f5, 0, 8, 1.2); fill.position.set(0, y + 2.3, 0.6); g.add(fill);

  // ---------- rations on the east sill ----------
  hot(box(g, 0.32, 0.05, 1.3, wood, 2.52, y + 0.62, -0.25), 'rations');
  for (const z of [-0.8, 0.3]) box(g, 0.26, 0.2, 0.04, dark, 2.55, y + 0.5, z);
  const tins = [], kinds = [['BEANS', '#8c2f1f'], ['STEW', '#35502f'], ['PEACHES', '#b5761f'], ['SOUP', '#27466b']];
  const lid = mat(0xb6bcc4, { metalness: 0.9, roughness: 0.3 });
  const labels = kinds.map(([name, color]) => new THREE.MeshStandardMaterial({ map: label(`${name}\n400 g`, color), roughness: 0.6 }));
  for (let i = 0; i < 12; i++) {
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.14, 20), [labels[i % 4], lid, lid]);
    tin.position.set(i < 7 ? 2.47 : 2.6, y + 0.715, -0.8 + (i % 7) * 0.17 + (i < 7 ? 0 : 0.08)); tin.rotation.y = -Math.PI / 2 - Math.PI + (i % 3 - 1) * 0.2; tin.castShadow = true;
    g.add(tin); hot(tin, 'rations'); tins.push(tin);
  }
  for (let i = 0; i < 7; i++) box(g, 0.2, 0.24 + (i % 3) * 0.03, 0.055, mat([0x2f4a63, 0x6e2f2a, 0x3f5a45, 0x80683c][i % 4]), 2.52, y + 0.78, 0.9 + i * 0.065);
  box(g, 0.3, 0.05, 0.6, wood, 2.52, y + 0.62, 1.1);

  // rug and a crate
  const rug = braidedRug(1.15); rug.position.set(0, y + 0.026, 0.1); g.add(rug);
  blob(g, 0.9, 0.8, -0.6, 2.4);
  const crateFrom = g.children.length;
  box(g, 0.6, 0.45, 0.45, wood, -0.6, y + 0.23, 2.4); box(g, 0.64, 0.05, 0.49, beam, -0.6, y + 0.47, 2.4);
  for (const x of [-0.86, -0.34]) box(g, 0.05, 0.47, 0.47, iron, x, y + 0.23, 2.4);

  const crateParts = g.children.slice(crateFrom);

  // hatch to the stairs, with a drop bar
  box(g, 1.05, 0.02, 1.05, iron, 1.5, y + 0.025, 1.55, false);
  hot(box(g, 0.95, 0.06, 0.95, beam, 1.5, y + 0.05, 1.55), 'hatch');
  const ringPull = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 20), iron); ringPull.rotation.x = -Math.PI / 2; ringPull.position.set(1.5, y + 0.095, 1.25); g.add(ringPull);
  const bar = box(g, 1.35, 0.09, 0.13, metal, 1.5, y + 0.14, 1.55); bar.visible = false;
  hot(box(g, 0.1, 0.5, 0.1, iron, 2.45, y + 0.3, 1.55), 'bar');

  // foot of the stairs: landing, woodpile and tripwire
  hot(box(g, 1.2, 1.1, 1.2, wood, -2.6, 0.45, 5.3), 'climb');
  box(g, 1.1, 0.06, 1.1, snowM, -2.6, 1.03, 5.3, false);
  const pile = new THREE.Group(); pile.position.set(4.6, height(4.6, 3.5), 3.5); g.add(pile);
  for (let i = 0; i < 18; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.165, 1.1, 10), [barkM, endM, endM]);
    log.rotation.set(0, 0, Math.PI / 2); log.rotateY(i * 1.7); log.position.set((i % 3) * 0.03, 0.17 + Math.floor(i / 6) * 0.3, (i % 6) * 0.33 - 0.8); log.castShadow = true; pile.add(log);
  }
  box(pile, 1.2, 0.07, 2.1, snowM, 0, 0.98, 0);
  const wire = new THREE.Group(); g.add(wire); wire.visible = false;
  strut(wire, [-3.4, 0.5, 5.9], [1.5, 0.5, 5.9], 0.015, metal);
  for (let i = 0; i < 4; i++) cyl(wire, 0.06, 0.06, 0.16, mat(0x9aa4ad, { metalness: 0.8 }), -2.4 + i, 0.38, 5.9, 10);
  hot(box(g, 0.22, 1, 0.22, beam, 1.6, 0.5, 5.9), 'tripwire');

  // ---------- swap placeholders for the photographed models ----------
  // Hidden placeholders stay in place as click targets.
  const swap = (id, opts, parent, pos, replaced) => {
    const m = model(id, opts);
    if (!m) return null;
    replaced.forEach((o) => { o.visible = false; });
    m.position.set(...pos); parent.add(m); return m;
  };
  const barrel = swap('barrel_stove', { h: 0.98 }, stove, [0, 0, 0], stove.children.filter((o) => o.isMesh && o !== ember && o !== kettle && !(o.geometry.type === 'CylinderGeometry' && o.position.y > 0.9)));
  if (barrel) {                                     // lid and firebox door turn the barrel into a stove
    const r = barrel.userData.size.x / 2;
    cyl(stove, r * 0.97, r * 0.97, 0.035, iron, 0, 0.975, 0, 24);
    box(stove, 0.34, 0.26, 0.04, black, 0, 0.42, r - 0.01);
    for (const [w, h, px, py] of [[0.4, 0.035, 0, 0.565], [0.4, 0.035, 0, 0.275], [0.035, 0.29, -0.185, 0.42], [0.035, 0.29, 0.185, 0.42]]) box(stove, w, h, 0.05, iron, px, py, r + 0.012);
    for (const x of [-0.06, 0.06]) box(stove, 0.018, 0.27, 0.02, iron, x, 0.42, r + 0.045, false);
    ember.scale.set(0.62, 0.6, 1); ember.position.set(0, 0.31, r + 0.016);
    for (const f of flames) { f.position.x *= 0.6; f.position.z = r + 0.025; }
    kettle.position.set(-0.17, 1.07, 0.08);
  }
  swap('vintage_radio_transceiver', { w: 0.56 }, radio, [0, 0, 0], radio.children.filter((o) => o !== dial));
  dial.scale.set(0.3, 0.3, 1); dial.position.set(-0.2, 0.05, 0.2); dial.visible = true;           // power light
  const table = swap('wooden_table_02', { h: 0.83 }, g, [-0.7, y, -2.22], deskParts);
  if (table) { table.scale.x = 1.95 / table.userData.size.x; table.scale.z = 0.8 / table.userData.size.z; }
  swap('painted_wooden_chair_01', { h: 0.98, ry: Math.PI }, chair, [0, 0, 0], [...chair.children]);
  swap('old_bed_frame', { d: 2.08 }, g, [-2.15, y, 0.5], bedParts);
  swap('wooden_crate_01', { w: 0.75 }, g, [-0.6, y, 2.4], crateParts);
  const lantern = swap('vintage_oil_lamp', { h: 0.56 }, lamp, [0, -0.32, 0], lamp.children.filter((o) => o.position.y < 0.15));
  let flame = null;
  lantern?.traverse((o) => {
    if (o.name.includes('flame')) { flame = o; o.material = bulbMat; o.castShadow = false; }
    if (o.name.includes('glass')) { o.material = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, roughness: 0.08, depthWrite: false }); o.castShadow = false; }
  });
  const cans = [];
  for (let i = 0; i < tins.length; i++) {
    const source = model('russian_food_cans_01');
    if (!source) break;
    let can = null; source.traverse((o) => { if (o.isMesh && o.name.includes(i % 3 === 2 ? 'fish' : 'cond')) can = o; });
    if (!can) break;
    const mesh = can.clone(); mesh.position.set(0, 0, 0); mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox, k = 0.14 / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y);
    mesh.scale.setScalar(k); mesh.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
    const holder = new THREE.Group(); holder.add(mesh); holder.position.set(tins[i].position.x, tins[i].position.y - 0.07, tins[i].position.z); holder.rotation.y = -Math.PI / 2 + (i % 3 - 1) * 0.3;
    g.add(holder); cans.push(holder); tins[i].visible = false;
  }

  const corner = document.createElement('canvas'); corner.width = 4; corner.height = 64;
  const cx = corner.getContext('2d'), shade = cx.createLinearGradient(0, 0, 0, 64);
  shade.addColorStop(0, '#000b'); shade.addColorStop(0.45, '#0004'); shade.addColorStop(1, '#0000'); cx.fillStyle = shade; cx.fillRect(0, 0, 4, 64);
  const edge = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(corner), transparent: true, depthWrite: false });
  for (const [x, z] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {      // shading where the floor meets each wall
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 0.5).rotateX(-Math.PI / 2), edge);
    strip.position.set(x * 2.45, y + 0.032, z * 2.45); strip.rotation.y = Math.atan2(x, z) + Math.PI; g.add(strip);
  }

  // daylight falling through each window wall: soft painted pools on the floor, far cheaper than real area lights
  const pane = document.createElement('canvas'); pane.width = pane.height = 256;
  const px = pane.getContext('2d'); px.filter = 'blur(9px)'; px.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { px.globalAlpha = 0.85; px.beginPath(); px.moveTo(20 + i * 56, 24); px.lineTo(64 + i * 56, 24); px.lineTo(46 + i * 52, 226); px.lineTo(10 + i * 52, 226); px.fill(); }
  const fade = px.createLinearGradient(0, 0, 0, 256); fade.addColorStop(0, '#000f'); fade.addColorStop(1, '#0000');
  px.filter = 'none'; px.globalAlpha = 1; px.globalCompositeOperation = 'destination-in'; px.fillStyle = fade; px.fillRect(0, 0, 256, 256);
  const paneMap = new THREE.CanvasTexture(pane);
  const windows = {};
  for (const [key, x, z] of [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]]) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: paneMap, color: 0x9fbcf0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.position.set(x * 1.75, y + 0.034, z * 1.75); pool.rotation.y = Math.atan2(x, z); g.add(pool); windows[key] = pool;
  }

  return { windows, flame, group: g, use, shutters, fire, emberMat, ember, flames, lampLight, bulbMat, lamp, fill, bar, wire, logs, dial, mug, chair, tins: cans.length === tins.length ? cans : tins };
}
