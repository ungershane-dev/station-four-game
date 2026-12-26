// Things to look at from the tower: an ice-fishing shack on the lake, a dock and a boat frozen into the shore,
// and on the roof a wind gauge and a red mast lamp.
import * as THREE from 'three';
import { FLOOR, LAKE, mat, height, lakeDist } from './world.js';
import { TEX } from './textures.js';

export function buildLandmarks(scene, solid) {
  const planks = mat(0xb29678, { emissive: 0x17110b }, 'planks'), dark = mat(0x4f4038, {}, 'timber'), snow = mat(0xeef4fc, {}, 'snow');
  const iron = mat(0x3d3b39, { metalness: 0.6 }, 'iron'), red = mat(0x7c2b20, { roughness: 0.7 }), water = mat(0x05090d, { roughness: 0.08, metalness: 0.4 });
  const add = (parent, geo, material, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const box = (p, w, h, d, material, x, y, z, ry) => add(p, new THREE.BoxGeometry(w, h, d), material, x, y, z, ry);
  const group = (x, y, z, ry) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };

  // the shack
  const shack = group(-17, -0.85, -79, 0.6);
  box(shack, 2.4, 2, 2, planks, 0, 1.1, 0);
  for (const s of [-1, 1]) { const half = box(shack, 2.8, 0.09, 1.35, dark, 0, 2.38, s * 0.58); half.rotation.x = s * 0.45; const cap = box(shack, 2.82, 0.08, 1.3, snow, 0, 2.47, s * 0.57); cap.rotation.x = s * 0.45; }
  box(shack, 0.8, 1.55, 0.06, dark, -0.4, 0.88, 1.02); box(shack, 0.07, 0.07, 0.05, iron, -0.1, 0.9, 1.07);
  box(shack, 0.55, 0.45, 0.04, water, 0.65, 1.35, 1.01);
  for (const x of [-1.05, 1.05]) box(shack, 0.16, 0.14, 2.6, dark, x, 0.07, 0);
  add(shack, new THREE.CylinderGeometry(0.08, 0.08, 0.9, 10), iron, 0.75, 2.75, -0.35);
  solid.push({ x: -17, z: -79, s: 5 });
  // holes he left, with their rims of slush, and the auger
  [[-13.6, -76.5], [-12, -80.4], [-15.4, -73.8]].forEach(([x, z], i) => {
    add(scene, new THREE.CircleGeometry(0.24, 20).rotateX(-Math.PI / 2), water, x, -0.835, z);
    add(scene, new THREE.TorusGeometry(0.3, 0.07, 8, 22).rotateX(Math.PI / 2), snow, x, -0.83, z).scale.y = 0.5;
    const rod = add(scene, new THREE.CylinderGeometry(0.015, 0.02, 0.9, 6), dark, x + 0.5, -0.55, z + 0.1); rod.rotation.z = 0.8 + i * 0.12;
  });
  const auger = group(-14.6, -0.85, -77.6, 0);
  add(auger, new THREE.CylinderGeometry(0.03, 0.03, 1.3, 8), iron, 0, 0.65, 0); add(auger, new THREE.TorusGeometry(0.14, 0.025, 8, 16, Math.PI * 1.4), red, 0, 1.3, 0);

  // dock and boat at the near shore
  let z = -40; while (lakeDist(15, z) > 0 && z > -70) z -= 0.5;
  const dock = group(15, -0.85, z, 0);
  for (let i = 0; i < 12; i++) { box(dock, 1.7, 0.09, 0.42, planks, 0, 0.42, 2 - i * 0.5); if (i % 3 === 0) box(dock, 1.3, 0.05, 0.3, snow, (i % 2) * 0.2 - 0.1, 0.49, 2 - i * 0.5); }
  for (const x of [-0.75, 0.75]) for (let i = 0; i < 4; i++) add(dock, new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8), dark, x, 0.15, 2 - i * 1.75);
  const boat = group(17.8, -0.62, z - 1.5, 0.35); boat.rotation.z = 0.14;
  const hull = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  add(boat, hull, mat(0x3c5560, { side: THREE.DoubleSide, roughness: 0.7 }), 0, 0.28, 0).scale.set(0.68, 0.5, 1.75);
  add(boat, new THREE.TorusGeometry(1, 0.045, 8, 40).rotateX(Math.PI / 2), planks, 0, 0.28, 0).scale.set(0.68, 1, 1.75);
  for (const bz of [-0.6, 0.55]) box(boat, 1.2, 0.05, 0.24, planks, 0, 0.18, bz);
  add(boat, new THREE.SphereGeometry(1, 16, 8), snow, 0, -0.04, 0.2).scale.set(0.5, 0.13, 1.25);

  // roof: a spinning wind gauge and the mast lamp
  const vane = group(0.6, FLOOR + 6.35, 0, 0);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3; vane.add(arm);
    box(arm, 0.5, 0.025, 0.025, iron, 0.25, 0, 0);
    add(arm, new THREE.SphereGeometry(0.1, 10, 8, 0, Math.PI), mat(0x9aa0a8, { side: THREE.DoubleSide, metalness: 0.6 }), 0.52, 0, 0);
  }
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xff2a20, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  lamp.position.set(0.6, FLOOR + 6.55, 0); scene.add(lamp);

  return {
    update(dt, t, { storm, night }) {
      vane.rotation.y += dt * (1.5 + storm * 16);
      const blink = (t % 2.6) < 0.5 ? 1 : 0.06;
      lamp.material.opacity = blink * (night ? 1 : 0.35); lamp.scale.setScalar(night ? 1.1 : 0.5);
    },
  };
}
