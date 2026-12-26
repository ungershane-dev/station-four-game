// Wind drifts and broken twigs, so the snow is not one smooth sheet.
import * as THREE from 'three';
import { height, lakeDist, trailDist, SPOTS, WOODLOT, mat } from './world.js';
import { TEX } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildSnow(scene) {
  let seed = 91;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clear = (x, z, gap) => Math.hypot(x, z) > 7 && lakeDist(x, z) > 2 && trailDist(x, z) > gap && Math.hypot(x - WOODLOT.x, z - WOODLOT.z) > 8 &&
    Object.values(SPOTS).every((s) => Math.hypot(x - s.look[0], z - s.look[1]) > 9 && Math.hypot(x - s.pos[0], z - s.pos[1]) > 5);
  const dummy = new THREE.Object3D();
  function scatter(geo, material, count, place, gap) {
    // split into quarters so the half of the forest behind you is skipped
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const mesh = new THREE.InstancedMesh(geo, material, count / 4);
      for (let i = 0; i < count / 4; i++) {
        let x, z;
        do { x = sx * rnd() * 105; z = sz * rnd() * 105 - 30; } while (!clear(x, z, gap));
        place(x, z); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.receiveShadow = true; mesh.computeBoundingSphere(); scene.add(mesh);
    }
  }
  // drifts: low, long mounds that all lean the same way, as the wind left them
  const drift = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), p = drift.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * (1 + 0.25 * Math.sin(z * 4)) + y * 0.15, y * y * y, z * (1 + 0.18 * Math.sin(x * 5)));
  }
  drift.computeVertexNormals();
  scatter(drift, new THREE.MeshStandardMaterial({ color: 0xd9e4f5, roughness: 0.82, normalMap: TEX.snow.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) }), 480, (x, z) => {
    const s = 0.6 + rnd() * 1.6;
    dummy.position.set(x, height(x, z) - 0.1, z); dummy.rotation.set(0, 0.5 + (rnd() - 0.5) * 0.5, 0); dummy.scale.set(s * 1.7, s * 0.3, s * 0.85);
  }, 2.6);
  const stick = (len, r, x, y, z, rz, ry) => new THREE.CylinderGeometry(r * 0.4, r, len, 4).translate(0, len / 2, 0).rotateZ(rz).rotateY(ry).translate(x, y, z);
  const twig = mergeGeometries([stick(0.85, 0.028, 0, 0, 0, -1.25, 0), stick(0.4, 0.016, 0.28, 0.09, 0, -0.45, 0.6), stick(0.35, 0.014, 0.5, 0.16, 0, -0.9, -0.9)]);
  scatter(twig, mat(0x3a2c22), 640, (x, z) => {
    dummy.position.set(x, height(x, z) + 0.01, z); dummy.rotation.set(0, rnd() * 6.3, 0); dummy.scale.setScalar(0.5 + rnd());
  }, 1);
}

// a boot print with a shadowed heel and a raised rim
export function printTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  x.filter = 'blur(2px)';
  const sole = (grow, style) => { x.fillStyle = style; x.beginPath(); x.ellipse(32, 42, 20 + grow, 30 + grow, 0, 0, 7); x.ellipse(32, 96, 16 + grow, 20 + grow, 0, 0, 7); x.fill(); };
  sole(7, 'rgba(255,255,255,.55)'); sole(0, 'rgba(40,56,90,.75)');
  x.fillStyle = 'rgba(20,30,55,.5)'; for (let y = 22; y < 112; y += 11) x.fillRect(19, y, 26, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
