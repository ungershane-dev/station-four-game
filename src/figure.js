// A hooded person: long coat, hanging arms, a dark hollow where the face should be.
// One merged mesh, so it costs a single draw call. Height is about 2.7 units, standing on y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const wrinkle = (a, y) => Math.sin(a * 7 + y * 3) * 0.018 + Math.sin(a * 13 - y * 9) * 0.009;

function shade(geo, tone) {                       // bake soft top light and creases into vertex colours
  geo = geo.index ? geo.toNonIndexed() : geo;
  geo.deleteAttribute('uv'); geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = tone * (0.55 + 0.3 * Math.max(0, n.getY(i)) + 0.2 * Math.max(0, n.getZ(i)) + 0.12 * (p.getY(i) / 2.7) + Math.sin(p.getY(i) * 23 + p.getX(i) * 31) * 0.035);
    c.set([v, v, v], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
function limb(points, r0, r1) {                   // a tapering tube through the given points
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
  const geo = new THREE.TubeGeometry(curve, 14, 1, 7, false), p = geo.attributes.position, at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 8) / 14, r = r0 + (r1 - r0) * t;
    curve.getPointAt(t, at);
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * r, at.y + (p.getY(i) - at.y) * r, at.z + (p.getZ(i) - at.z) * r);
  }
  return geo;
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);

let cached = null;
export function figureGeometry() {
  if (cached) return cached;
  const profile = [[0.02, 0.72], [0.37, 0.74], [0.34, 0.95], [0.27, 1.3], [0.25, 1.55], [0.31, 1.9], [0.37, 2.08], [0.31, 2.2], [0.13, 2.3], [0.02, 2.32]];
  const coat = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28), p = coat.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + wrinkle(a, y) * (y < 1.6 ? 4 : 1.5);
    p.setXYZ(i, x * k, y + (y < 0.8 ? Math.sin(a * 5) * 0.035 : 0), z * k * 0.62);   // ragged hem, flattened front to back
  }
  const parts = [shade(coat, 1)];
  for (const s of [-1, 1]) {
    parts.push(shade(limb([[s * 0.15, 0.9, 0], [s * 0.17, 0.45, 0.03], [s * 0.18, 0.05, 0]], 0.11, 0.07), 0.45));
    parts.push(shade(ball(0.09, s * 0.18, 0.05, 0.06, 1, 0.7, 1.6), 0.3));
    parts.push(shade(limb([[s * 0.27, 2.12, 0], [s * 0.45, 1.72, -0.02], [s * 0.46, 1.3, 0.04], [s * 0.43, 0.95, 0.09]], 0.11, 0.05), 0.85));
    parts.push(shade(ball(0.055, s * 0.43, 0.86, 0.1, 0.8, 1.9, 0.7), 0.6));
  }
  const tilt = (g) => g.translate(0, -2.3, 0).rotateZ(0.11).rotateX(0.07).translate(0, 2.3, 0);   // the head sits wrong
  parts.push(shade(tilt(ball(0.23, 0, 2.52, -0.01, 1, 1.18, 1)), 0.95));
  parts.push(shade(tilt(new THREE.ConeGeometry(0.17, 0.28, 12).rotateX(-0.75).translate(0, 2.72, -0.09)), 0.9));
  parts.push(shade(tilt(ball(0.155, 0, 2.48, 0.125, 0.92, 1.2, 0.75)), 0.04));
  cached = mergeGeometries(parts);
  return cached;
}
export function figureMesh(material, height = 2.7) {
  const m = new THREE.Mesh(figureGeometry(), material);
  m.scale.setScalar(height / 2.75); m.castShadow = true;
  return m;
}
