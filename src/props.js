// Small objects that used to be plain cylinders and boxes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 33;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// sawn end grain: growth rings and drying cracks
let rings = null;
export function ringTexture() {
  if (rings) return rings;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#b08455'; x.fillRect(0, 0, 256, 256);
  for (let r = 6; r < 126; r += 5 + rnd() * 6) {
    x.strokeStyle = `rgba(84,52,28,${0.3 + rnd() * 0.45})`; x.lineWidth = 1 + rnd() * 2.5; x.beginPath();
    for (let a = 0; a <= 6.4; a += 0.2) { const k = r + Math.sin(a * 3 + r) * 2 + rnd() * 1.5; x[a ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * k, 128 + Math.sin(a) * k); }
    x.stroke();
  }
  x.strokeStyle = 'rgba(45,26,14,.8)';
  for (let i = 0; i < 5; i++) { const a = rnd() * 6.3; x.lineWidth = 1 + rnd() * 3; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * (50 + rnd() * 75), 128 + Math.sin(a) * (50 + rnd() * 75)); x.stroke(); }
  x.strokeStyle = '#3b2a1e'; x.lineWidth = 14; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.stroke();
  rings = new THREE.CanvasTexture(c); rings.colorSpace = THREE.SRGBColorSpace;
  return rings;
}

// roughen any geometry so it no longer looks turned on a lathe
export function lumpy(geo, amount) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 37 + y * 11) * amount + Math.sin(z * 41 - y * 17) * amount * 0.7;
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function trailMarkers(scene, points, stake, flag, snow) {
  const post = lumpy(new THREE.CylinderGeometry(0.045, 0.075, 1.35, 7, 4), 0.12).translate(0, 0.67, 0);
  const ribbon = mergeGeometries([new THREE.CylinderGeometry(0.064, 0.064, 0.12, 7).translate(0, 1.2, 0),
    new THREE.PlaneGeometry(0.06, 0.34).rotateZ(0.5).translate(0.13, 1.06, 0), new THREE.PlaneGeometry(0.05, 0.27).rotateZ(0.9).translate(0.14, 1.14, 0.02)]);
  const cap = new THREE.SphereGeometry(0.075, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1).translate(0, 1.34, 0);
  const dummy = new THREE.Object3D();
  flag.side = THREE.DoubleSide;
  for (const [geo, material] of [[post, stake], [ribbon, flag], [cap, snow]]) {
    const mesh = new THREE.InstancedMesh(geo, material, points.length);
    points.forEach(([x, y, z], i) => {
      dummy.position.set(x, y - 0.05, z); dummy.rotation.set(Math.sin(i * 7.1) * 0.09, i * 2.3, Math.cos(i * 4.3) * 0.09); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.computeBoundingSphere(); scene.add(mesh);
  }
}

// computer clutter: vents, a sticky note, a coiled lead to the keyboard
export function dressDesk(group, pc, y, dark, paper) {
  const add = (parent, geo, material, x, yy, z, ry = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, yy, z); m.rotation.y = ry; parent.add(m); return m; };
  for (let i = 0; i < 9; i++) add(pc, new THREE.BoxGeometry(0.018, 0.004, 0.2), dark, -0.16 + i * 0.04, 0.592, -0.02);
  const note = add(pc, new THREE.PlaneGeometry(0.075, 0.075), new THREE.MeshStandardMaterial({ color: 0xd9c65a, roughness: 1 }), 0.245, 0.55, 0.142);
  note.rotation.z = -0.12;
  add(pc, new THREE.CylinderGeometry(0.016, 0.016, 0.018, 12).rotateX(Math.PI / 2), dark, 0.2, 0.185, 0.146);
  const coil = [];
  for (let i = 0; i <= 260; i++) { const t = i / 260, a = t * 130; coil.push(new THREE.Vector3(-1.43 - 0.07 * Math.sin(t * Math.PI) + Math.cos(a) * 0.012, y + 0.848 + Math.sin(a) * 0.012, -1.94 - t * 0.28)); }
  add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 520, 0.0035, 4), dark, 0, 0, 0);
}

export function mugGeometry() {
  const profile = [[0.001, -0.06], [0.044, -0.06], [0.052, -0.048], [0.055, 0.056], [0.057, 0.064], [0.052, 0.066], [0.048, 0.058], [0.046, -0.044], [0.001, -0.046]];
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
}

// snow banked on the deck, bolted joint plates and hanging ice on the tower itself
export function weatherTower(g, at, floor, snow, iron, ice) {
  const heap = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const dummy = new THREE.Object3D();
  function instanced(geo, material, list) {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([p, s, ry = 0], i) => { dummy.position.set(...p); dummy.scale.set(...s); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
    mesh.computeBoundingSphere(); g.add(mesh);
  }
  const heaps = [], plates = [], drips = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    heaps.push([[x * 3.35, floor - 0.13, z * 3.35], [0.55, 0.22, 0.55]], [[x * 4, 0.3, z * 4], [0.85, 0.28, 0.85]]);
    for (const h of [4, 8]) { const [px, py, pz] = at(x, z, h); plates.push([[px, py, pz], [0.42, 0.34, 0.42]]); heaps.push([[px, py + 0.16, pz], [0.24, 0.1, 0.24]]); }
  }
  for (let i = 0; i < 40; i++) {
    const side = i % 4, along = rnd() * 6.8 - 3.4, [x, z] = [[along, -3.42], [along, 3.42], [-3.42, along], [3.42, along]][side];
    heaps.push([[x, floor - 0.12, z], [0.14 + rnd() * 0.3, 0.05 + rnd() * 0.1, 0.12 + rnd() * 0.18], side > 1 ? Math.PI / 2 : 0]);
  }
  for (let i = 0; i < 150; i++) {
    const side = i % 4, along = rnd() * 7.2 - 3.6, len = 0.05 + rnd() * rnd() * 0.26, [x, z] = [[along, -3.76], [along, 3.76], [-3.76, along], [3.76, along]][side];
    drips.push([[x, floor + 0.58 - len / 2, z], [1, len, 1]]);
  }
  instanced(heap, snow, heaps);
  instanced(new THREE.BoxGeometry(1, 1, 1), iron, plates);
  instanced(new THREE.ConeGeometry(0.014, 1, 5).rotateX(Math.PI), ice, drips);
}
