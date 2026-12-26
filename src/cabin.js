// Lived-in clutter for the cab: the station map, pinned photographs, boots, snowshoes, a fuel can, a hanging pan.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FLOOR, mat } from './world.js';

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const stain = (x, w, h, n = 60) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(95,70,35,${Math.random() * 0.06})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 30, 0, 7); x.fill(); } };

const mapTexture = () => canvas(512, 384, (x, w, h) => {
  x.fillStyle = '#d8cba6'; x.fillRect(0, 0, w, h); stain(x, w, h);
  x.strokeStyle = 'rgba(120,85,45,.55)';
  for (let k = 0; k < 4; k++) for (let r = 18; r < 130; r += 13) {
    const cx = [90, 420, 390, 120][k], cy = [80, 90, 310, 320][k]; x.beginPath();
    for (let a = 0; a <= 6.4; a += 0.25) x.lineTo(cx + Math.cos(a) * (r + Math.sin(a * 3 + k) * r * 0.18), cy + Math.sin(a) * (r * 0.7 + Math.cos(a * 4) * 6));
    x.stroke();
  }
  x.fillStyle = '#8fa9b5'; x.beginPath(); x.ellipse(262, 116, 58, 40, 0.1, 0, 7); x.fill();
  x.setLineDash([9, 6]); x.strokeStyle = '#7a2a1c'; x.lineWidth = 3;
  for (const t of [[[256, 250], [300, 275], [370, 300]], [[256, 250], [180, 265], [100, 300]], [[256, 250], [260, 160], [268, 46]]]) { x.beginPath(); t.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke(); }
  x.setLineDash([]); x.fillStyle = '#2a1c12'; x.font = 'bold 17px Georgia';
  x.fillText('▲ STATION 4', 232, 254); x.fillText('CAM 3', 78, 322); x.fillText('CAM 4', 280, 46); x.fillText('WOODLOT', 340, 322); x.font = 'italic 14px Georgia'; x.fillText('ice thin here', 232, 122);
  x.strokeStyle = '#a5231a'; x.lineWidth = 3; x.beginPath(); x.arc(268, 40, 19, 0, 7); x.stroke();
});
const photoTexture = (seed) => canvas(128, 150, (x) => {
  x.fillStyle = '#e8e2d2'; x.fillRect(0, 0, 128, 150);
  const g = x.createLinearGradient(0, 10, 0, 120); g.addColorStop(0, '#8c9096'); g.addColorStop(1, '#c9ccd0'); x.fillStyle = g; x.fillRect(9, 9, 110, 110);
  x.fillStyle = '#23272c';
  for (let i = 0; i < 15; i++) { const px = 12 + ((i * 37 + seed * 53) % 104), s = 16 + ((i * 17 + seed) % 30); x.beginPath(); x.moveTo(px, 104 - s); x.lineTo(px + s * 0.25, 108); x.lineTo(px - s * 0.25, 108); x.fill(); }
  x.fillStyle = '#d4d7db'; x.fillRect(9, 106, 110, 13);
  if (seed === 2) { x.fillStyle = '#0b0c0e'; x.fillRect(73, 70, 9, 40); x.beginPath(); x.arc(77.5, 66, 6, 0, 7); x.fill(); x.strokeStyle = '#a5231a'; x.lineWidth = 2.5; x.beginPath(); x.arc(77, 88, 29, 0, 7); x.stroke(); }
  x.fillStyle = '#3a2c1f'; x.font = 'italic 13px Georgia'; x.fillText(['Nov 3', 'the spring', 'who?', 'relief, 1971', 'ridge'][seed % 5], 12, 138);
});

export function buildCabin(scene) {
  const g = new THREE.Group(); scene.add(g);
  const y = FLOOR;
  const leather = mat(0x4c3524, { roughness: 0.7 }), rubber = mat(0x1d1c1b, { roughness: 0.8 }), rope = mat(0x9b8560, {}, 'weave');
  const ash = mat(0xb08a5c, {}, 'planks'), red = mat(0x8a2a1e, { roughness: 0.5, metalness: 0.4 }), iron = mat(0x3c3a38, { metalness: 0.6, roughness: 0.55 }, 'iron');
  const add = (geo, material, px, py, pz, parent = g) => { const m = new THREE.Mesh(geo, material); m.position.set(px, py, pz); m.receiveShadow = true; parent.add(m); return m; };
  const card = (map, w, h, px, py, pz, ry, tilt = 0) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, color: 0xb9b2a4, roughness: 0.95 }), px, py, pz); m.rotation.set(0, ry, tilt); return m; };
  const pin = (px, py, pz) => add(new THREE.SphereGeometry(0.012, 8, 6), red, px, py, pz);

  // south wall, below the sill: the map and a row of pictures
  const z = 2.665;
  card(mapTexture(), 0.82, 0.615, -1.85, y + 0.55, z, Math.PI, 0.02);
  for (const [dx, dy] of [[-0.39, 0.29], [0.39, 0.29], [-0.39, -0.29], [0.39, -0.29]]) pin(-1.85 + dx, y + 0.55 + dy, z - 0.008);
  [[0.05, 0.66], [0.3, 0.6], [0.56, 0.68], [0.18, 0.37], [0.45, 0.34]].forEach(([px, py], i) => {
    card(photoTexture(i), 0.19, 0.223, px, y + py, z - 0.002 * i, Math.PI, Math.sin(i * 7) * 0.12); pin(px, y + py + 0.095, z - 0.012);
  });

  // boots drying by the bed
  for (const [bx, bz, ry] of [[-1.42, -0.28, 0.2], [-1.4, -0.06, -0.12]]) {
    const boot = new THREE.Group(); boot.position.set(bx, y, bz); boot.rotation.y = ry; g.add(boot);
    add(new RoundedBoxGeometry(0.27, 0.05, 0.13, 2, 0.02), rubber, 0.04, 0.04, 0, boot);
    add(new RoundedBoxGeometry(0.25, 0.09, 0.12, 3, 0.04), leather, 0.045, 0.1, 0, boot);
    add(new THREE.CylinderGeometry(0.058, 0.064, 0.2, 14), leather, -0.03, 0.22, 0, boot);
    add(new THREE.TorusGeometry(0.058, 0.014, 8, 16).rotateX(Math.PI / 2), rope, -0.03, 0.32, 0, boot);
  }
  // snowshoes leaning in the south-west corner
  for (const [i, sx] of [[0, -2.56], [1, -2.62]]) {
    const shoe = new THREE.Group(); shoe.position.set(sx, y + 0.46, 2.18 + i * 0.18); shoe.rotation.set(0, Math.PI / 2, i * 0.09 - 0.05); g.add(shoe);
    const frame = add(new THREE.TorusGeometry(0.15, 0.016, 8, 30), ash, 0, 0.05, 0, shoe); frame.scale.y = 2.6;
    for (let k = -5; k <= 6; k++) add(new THREE.BoxGeometry(0.27 * Math.sqrt(1 - (k / 7) ** 2), 0.007, 0.007), rope, 0, 0.05 + k * 0.055, 0, shoe);
    add(new THREE.BoxGeometry(0.008, 0.7, 0.008), rope, 0, 0.05, 0, shoe);
    add(new THREE.BoxGeometry(0.15, 0.05, 0.02), leather, 0, 0.08, 0.01, shoe);
  }
  // fuel can
  add(new RoundedBoxGeometry(0.3, 0.38, 0.16, 3, 0.035), red, 0.62, y + 0.19, 2.45).rotation.y = 0.25;
  add(new THREE.TorusGeometry(0.06, 0.014, 8, 16, Math.PI), red, 0.62, y + 0.38, 2.45).rotation.y = 0.25;
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 10), iron, 0.72, y + 0.4, 2.42);
  // a pan and a coil of rope hung from the joist by the stove
  add(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 5), iron, 2.5, y + 2.48, -2.4);
  // an enamelled skillet: open dish, pale lip, long handle up to the string
  const enamel = mat(0x8a3b2c, { roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide }), lip = mat(0xc9c2b2, { roughness: 0.4, metalness: 0.3 });
  add(new THREE.CylinderGeometry(0.125, 0.1, 0.045, 24, 1, true), enamel, 2.5, y + 2.0, -2.4).rotation.z = Math.PI / 2;
  add(new THREE.CircleGeometry(0.102, 24), enamel, 2.522, y + 2.0, -2.4).rotation.y = -Math.PI / 2;
  add(new THREE.TorusGeometry(0.125, 0.007, 6, 28), lip, 2.478, y + 2.0, -2.4).rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.018, 0.22, 0.028), iron, 2.5, y + 2.23, -2.4);
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.15 - i * 0.004, 0.014, 6, 28), rope, -2.2 + i * 0.006, y + 2.28 - i * 0.012, -1.1 + i * 0.022);
  // old cans and a stack of logbooks
  [0x2c4a3a, 0x6e2f2a, 0x54452c].forEach((c, i) => { add(new RoundedBoxGeometry(0.24 - i * 0.015, 0.045, 0.3, 2, 0.008), mat(c, { roughness: 0.8 }), -1.62, y + 0.85 + i * 0.047, -2.3).rotation.y = i * 0.17 - 0.1; });
  return merged(scene, g);
}

// everything here is static, so weld it into one mesh per colour
function merged(scene, group) {
  group.updateMatrixWorld(true);
  const byLook = new Map();
  group.traverse((m) => {
    if (!m.isMesh) return;
    const mt = m.material, key = mt.map && !mt.normalMap ? mt.uuid : `${mt.color.getHex()}|${mt.map?.uuid}`;
    if (!byLook.has(key)) byLook.set(key, { material: mt, list: [] });
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.clearGroups(); byLook.get(key).list.push(geo.applyMatrix4(m.matrixWorld));
  });
  scene.remove(group);
  const out = new THREE.Group(); scene.add(out);
  for (const { material, list } of byLook.values()) { const mesh = new THREE.Mesh(mergeGeometries(list), material); mesh.receiveShadow = true; out.add(mesh); }
  return out;
}

// A calendar that crosses off the nights you have survived, and a clock that keeps the game's time.
export function buildTimekeeping(scene) {
  const y = FLOOR, z = -2.665;
  const sheet = document.createElement('canvas'); sheet.width = 256; sheet.height = 300;
  const x = sheet.getContext('2d'), map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
  let drawn = -1;
  function draw(night) {
    x.fillStyle = '#cfc6b0'; x.fillRect(0, 0, 256, 300); stain(x, 256, 300, 25);
    x.fillStyle = '#7a2a1c'; x.fillRect(0, 0, 256, 58);
    x.fillStyle = '#efe8d4'; x.font = 'bold 26px Georgia'; x.textAlign = 'center'; x.fillText('DECEMBER', 128, 38);
    x.fillStyle = '#2a211a'; x.font = '24px Georgia';
    for (let i = 0; i < 28; i++) {
      const cx = 22 + (i % 7) * 35, cy = 100 + Math.floor(i / 7) * 46, day = i + 1;
      x.fillStyle = '#2a211a'; x.fillText(String(day), cx, cy);
      if (day >= 15 && day < 14 + night) { x.strokeStyle = '#8c1f16'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx - 13, cy - 24); x.lineTo(cx + 13, cy + 6); x.moveTo(cx + 13, cy - 24); x.lineTo(cx - 13, cy + 6); x.stroke(); }
      if (day === 21) { x.strokeStyle = '#1f4d2c'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy - 8, 19, 0, 7); x.stroke(); x.font = 'italic 14px Georgia'; x.fillStyle = '#1f4d2c'; x.fillText('relief', cx, cy + 24); x.font = '24px Georgia'; }
    }
    map.needsUpdate = true;
  }
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.42), new THREE.MeshStandardMaterial({ map, color: 0xc4bcac, roughness: 0.95 }));
  paper.position.set(0.72, y + 0.62, z); scene.add(paper);

  const face = document.createElement('canvas'); face.width = face.height = 128;
  const f = face.getContext('2d'); f.fillStyle = '#d9d3c2'; f.fillRect(0, 0, 128, 128); f.fillStyle = '#1c1815';
  for (let i = 0; i < 12; i++) { f.save(); f.translate(64, 64); f.rotate(i * Math.PI / 6); f.fillRect(-2, -58, 4, i % 3 ? 8 : 14); f.restore(); }
  const dialMap = new THREE.CanvasTexture(face); dialMap.colorSpace = THREE.SRGBColorSpace;
  const clock = new THREE.Group(); clock.position.set(1.2, y + 0.72, z + 0.02); scene.add(clock);
  clock.add(new THREE.Mesh(new THREE.CircleGeometry(0.135, 32), new THREE.MeshStandardMaterial({ map: dialMap, roughness: 0.6 })));
  clock.add(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 10, 36), new THREE.MeshStandardMaterial({ color: 0x8a6a34, metalness: 0.8, roughness: 0.4 })));
  const hand = (len, wide, color) => { const h = new THREE.Mesh(new THREE.PlaneGeometry(wide, len).translate(0, len / 2 - 0.012, 0), new THREE.MeshBasicMaterial({ color })); h.position.z = 0.004; clock.add(h); return h; };
  const hour = hand(0.075, 0.012, 0x15110e), minute = hand(0.11, 0.007, 0x15110e), second = hand(0.115, 0.003, 0x8c1f16);
  second.position.z = 0.006;

  return {
    update({ night, time, seconds, visible }) {
      paper.visible = clock.visible = visible;
      if (!visible) return;
      if (night !== drawn) { drawn = night; draw(night); }
      const h = 6 + time * 12;                                   // dawn is six o'clock, dusk is six again
      hour.rotation.z = -(h % 12) / 12 * Math.PI * 2;
      minute.rotation.z = -(h % 1) * Math.PI * 2;
      second.rotation.z = -Math.floor(seconds % 60) / 60 * Math.PI * 2;
    },
  };
}
