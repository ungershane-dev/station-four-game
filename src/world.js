import * as THREE from 'three';
import { TEX } from './textures.js';
import { trailMarkers } from './props.js';

export const FLOOR = 12;                       // tower cab floor height
export const LAKE = { x: 0, z: -92, r: 46 };
export const SPOTS = {
  stairs: { name: 'Stair base', near: true, pos: [9, 11], look: [0, 2] },
  trail: { name: 'Trail head', near: true, pos: [-20, 8], look: [-34, 14] },
  spring: { name: 'The spring', near: false, pos: [-78, 30], look: [-93, 38] },
  ridge: { name: 'Far ridge', near: false, pos: [6, -150], look: [2, -166] },
};
export const WOODLOT = { x: 58, z: 46 };
const TRAILS = [
  [[0, 6], [3, 18], [22, 26], [40, 38], [56, 45]],
  [[0, 6], [-20, 8], [-45, 20], [-78, 30], [-93, 38]],
  [[0, -8], [10, -40], [4, -55], [0, -92], [6, -136], [6, -150], [2, -168]],
];

// ---------- noise and terrain ----------
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z) => noise(x, z) * 0.6 + noise(x * 2.3, z * 2.3) * 0.3 + noise(x * 5.1, z * 5.1) * 0.1;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
export function trailDist(x, z) {
  let best = 1e9;
  for (const t of TRAILS) for (let i = 1; i < t.length; i++) best = Math.min(best, segDist(x, z, t[i - 1], t[i]));
  return best;
}
export const lakeDist = (x, z) => Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.15) - LAKE.r + (noise(x * 0.09, z * 0.09) - 0.5) * 9;

export function height(x, z) {
  const r = Math.hypot(x, z + 40);
  let h = (fbm(x * 0.025, z * 0.025) - 0.45) * 7 + smooth(150, 300, r) * (30 + fbm(x * 0.012, z * 0.012) * 40);
  h *= smooth(10, 34, Math.hypot(x, z));
  h *= 0.35 + 0.65 * smooth(1, 14, trailDist(x, z));
  return THREE.MathUtils.lerp(-1.2, h, smooth(-2, 14, lakeDist(x, z)));
}

export function mat(color, extra = {}, kind) {
  const tex = kind ? TEX[kind] : null;
  return new THREE.MeshStandardMaterial({ color, roughness: tex?.roughnessMap ? 1 : 0.9, ...(tex ? { map: tex.map, normalMap: tex.normalMap, roughnessMap: tex.roughnessMap ?? null } : {}), ...extra });
}

// A pine built from individual drooping boughs around a tapered trunk.
export function pineGeometry(seed = 1, near = true) {
  const pos = [], nor = [], uv = [], idx = [];
  let n = seed * 977;
  const r = () => hash(++n, seed);
  const vert = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); const l = Math.hypot(nx, ny, nz); nor.push(nx / l, ny / l, nz / l); uv.push(u, v); return pos.length / 3 - 1; };
  const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);

  const sides = near ? 7 : 4, H = 8.2;
  for (let i = 0; i < sides; i++) {
    const [a0, a1] = [i, i + 1].map((k) => k / sides * Math.PI * 2);
    const v = [[a0, 0], [a1, 0], [a0, H], [a1, H]].map(([a, y], k) => vert(Math.cos(a) * 0.22 * (1 - y / H * 0.85), y, Math.sin(a) * 0.22 * (1 - y / H * 0.85), Math.cos(a), 0.1, Math.sin(a), 0.77 + (k % 2) * 0.21, y / H));
    quad(v[0], v[2], v[1], v[3]);
  }
  const whorls = near ? 14 : 8, per = near ? 6 : 4;
  for (let w = 0; w < whorls; w++) {
    const f = w / (whorls - 1), y = 1.25 + f * 6.6;
    for (let b = 0; b < per; b++) {
      const a = (b + r() * 0.6) / per * Math.PI * 2 + w * 2.4, L = (2.35 * (1 - f) + 0.55) * (0.78 + r() * 0.4) * (near ? 1 : 1.2);
      const dx = Math.cos(a), dz = Math.sin(a), W = L * (near ? 0.36 : 0.7), y0 = y + (r() - 0.5) * 0.35;
      const droop = (t) => L * (0.18 * t - (0.52 - f * 0.3) * t * t);
      const rows = (near ? [0, 0.55, 1] : [0, 1]).map((t) => [-1, 1].map((s) => vert(
        dx * L * t - dz * W * s, y0 + droop(t) - Math.abs(s) * W * 0.18, dz * L * t + dx * W * s,
        dx * 0.55, 0.9, dz * 0.55, 0.74 * t, 0.5 + s * 0.5)));
      for (let k = 0; k < rows.length - 1; k++) quad(rows[k][0], rows[k][1], rows[k + 1][0], rows[k + 1][1]);
      if (near) {                                   // hanging fringe gives the bough depth from the side
        const hang = [[0, 0.5], [1, 0]].map(([t, u]) => [0, 1].map((s) => vert(dx * L * t, y0 + droop(t) - s * L * 0.22 * (1 - t * 0.6), dz * L * t, dx * 0.5, 0.6, dz * 0.5, 0.74 * t, 0.5 - s * 0.45)));
        quad(hang[0][0], hang[0][1], hang[1][0], hang[1][1]);
      }
    }
  }
  for (let k = 0; k < 3; k++) {                     // pointed crown
    const a = k / 3 * Math.PI, dx = Math.cos(a) * 0.42, dz = Math.sin(a) * 0.42;
    const v = [vert(-dx, 7.5, -dz, -dz, 0.8, dx, 0, 0), vert(dx, 7.5, dz, -dz, 0.8, dx, 0, 1), vert(-dx * 0.1, 9.1, -dz * 0.1, -dz, 0.8, dx, 0.7, 0.4), vert(dx * 0.1, 9.1, dz * 0.1, -dz, 0.8, dx, 0.7, 0.6)];
    quad(v[0], v[1], v[2], v[3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// A quarter-size copy of the branch picture for far trees: the snow flecks blend into a soft frosting.
function softened(map) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.filter = 'blur(0.8px)'; x.drawImage(map.image, 0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = map.colorSpace; t.anisotropy = 8;
  return t;
}

export const uniforms = { time: { value: 0 }, wind: { value: 0.3 } };
export function swayMaterial(map = TEX.bough) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, alphaTest: 0.32, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.time; s.uniforms.uWind = uniforms.wind;
    s.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
         float bend = max(position.y - 1.0, 0.0) * 0.014 * uWind;
         transformed.x += sin(uTime * 1.7 + ph + position.y) * bend + uWind * bend * 0.8;
         transformed.z += cos(uTime * 1.3 + ph + position.x) * bend * 0.6;
       #endif`);
    // Far off, the needles and snow flecks are smaller than a pixel and sparkle. Read a softer copy of the
    // picture there, and thicken it to make up for the thinning that softening would otherwise cause.
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>',
      `vec2 texel = vMapUv * vec2(textureSize(map, 0));
       float lod = max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
       vec4 bough = texture2D(map, vMapUv, min(lod, 1.0));
       bough.a *= 1.0 + min(lod, 4.0) * 0.22;
       diffuseColor *= bough;`);
  };
  return m;
}

// 3D mountains with rock showing through on the steep faces, hazed into the sky colour.
function buildMountains(scene) {
  const A = 360, R = 24, verts = [], idx = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = i / A * Math.PI * 2, f = j / R, rad = 330 + f * 330, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    let h = 0, amp = 1, freq = 0.011;
    for (let o = 0; o < 5; o++, amp *= 0.5, freq *= 2.1) h += amp * (1 - Math.abs(noise(x * freq + o * 9, z * freq) * 2 - 1)) ** 2;
    const env = Math.sin(Math.min(1, f * 1.15) * Math.PI * 0.62) ** 1.6;
    verts.push(x, -8 + env * h * (48 + noise(x * 0.004, z * 0.004) * 66), z);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals();
  const u = { sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() }, ambient: { value: new THREE.Color() }, haze: { value: new THREE.Color() } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n, w; void main(){ n = normal; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 sunDir, sunColor, ambient, haze; varying vec3 n, w;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 nn = normalize(n);
        float grain = ns(w.xz * 0.09) * 0.6 + ns(w.xz * 0.31 + w.y * 0.2) * 0.4;
        float snow = smoothstep(0.52, 0.76, abs(nn.y) + (grain - 0.5) * 0.5);
        float wood = smoothstep(34.0, 8.0, w.y + (ns(w.xz * 0.05) - 0.5) * 30.0) * step(0.45, ns(w.xz * 0.55));
        vec3 col = mix(vec3(0.07,0.08,0.11) * (0.6 + grain), vec3(0.72,0.79,0.9), snow);
        col = mix(col, vec3(0.025,0.055,0.055), wood * 0.85);
        col *= ambient * 0.85 + sunColor * max(dot(nn, sunDir), 0.0) * 0.95;
        col = mix(col, haze, clamp((length(w.xz) - 250.0) / 620.0 + smoothstep(40.0, -5.0, w.y) * 0.45, 0.0, 0.88));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.position.z = -40; m.frustumCulled = false;
  scene.add(m);
  return u;
}

export function buildWorld(scene) {
  // terrain
  const size = 760, seg = 270;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(0, 0, -40);
  const p = geo.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color(), blue = new THREE.Color(0xbdcde4), track = new THREE.Color(0x8a93a6);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, height(x, z) + (noise(x * 0.55, z * 0.55) - 0.5) * 0.14 * smooth(6, 14, Math.hypot(x, z)));
    const t = trailDist(x, z);
    c.set(0xe6eefa).lerp(blue, fbm(x * 0.08, z * 0.08));
    if (t < 2.2 && lakeDist(x, z) > 0) c.lerp(track, 0.5 * (1 - t / 2.2) * (0.5 + noise(x * 2, z * 2)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const drift = TEX.snow.normalMap.clone(); drift.repeat.set(150, 150);
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, normalMap: drift, normalScale: new THREE.Vector2(0.85, 0.85) }));
  ground.receiveShadow = true;
  ground.material.onBeforeCompile = (s) => {            // ice crystals that glint as you move
    s.vertexShader = 'varying vec3 vSnow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSnow = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vSnow;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 cell = floor(vSnow.xz * 34.0);
      float grain = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 eyeDir = normalize(cameraPosition - vSnow);
      float glint = step(0.985, grain) * pow(fract(grain * 91.7 + dot(eyeDir, vec3(7.0, 11.0, 5.0))), 14.0);
      outgoingLight += outgoingLight * glint * 9.0 * (1.0 - smoothstep(6.0, 34.0, distance(cameraPosition, vSnow)));
      #include <opaque_fragment>`);
  };
  scene.add(ground);

  // frozen lake
  const iceMesh = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r + 14, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: TEX.ice, roughness: 0.34, metalness: 0.08 }));
  iceMesh.position.set(LAKE.x, -0.85, LAKE.z); iceMesh.receiveShadow = true;
  scene.add(iceMesh);

  // forest: full-detail trees close in, lighter ones far off, grouped by compass sector so unseen ones are skipped
  const trees = [];
  let n = 0;
  const rnd = () => hash(++n, 7.31);
  const clear = (x, z) => Math.hypot(x, z) > 17 && Math.hypot(x - WOODLOT.x, z - WOODLOT.z) > 9.5 && lakeDist(x, z) > 3 && trailDist(x, z) > 3.6 &&
    Object.values(SPOTS).every((s) => {
      const dx = s.look[0] - s.pos[0], dz = s.look[1] - s.pos[1], len = Math.hypot(dx, dz);
      const along = ((x - s.pos[0]) * dx + (z - s.pos[1]) * dz) / len, side = Math.abs((x - s.pos[0]) * dz - (z - s.pos[1]) * dx) / len;
      return Math.hypot(x - s.look[0], z - s.look[1]) > 13 && (along < -3 || along > len + 15 || side > 6.5 + along * 0.55);   // open wedge in front of each camera
    });
  while (trees.length < 6200) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 300;
    const x = Math.cos(a) * r, z = Math.sin(a) * r - 40;
    if (!clear(x, z) || noise(x * 0.04, z * 0.04) < 0.34) continue;
    trees.push({ x, z, s: 0.55 + rnd() * 0.85, rot: rnd() * 6.28, shade: 0.78 + rnd() * 0.42 });
  }
  const dummy = new THREE.Object3D(), material = swayMaterial(), farMaterial = swayMaterial(softened(TEX.bough)), tint = new THREE.Color();
  const isNear = (t) => Math.hypot(t.x, t.z) < 62 || Math.hypot(t.x - WOODLOT.x, t.z - WOODLOT.z) < 28 || Object.values(SPOTS).some((s) => Math.hypot(t.x - s.look[0], t.z - s.look[1]) < 26);
  const groups = new Map();
  trees.forEach((t, i) => {
    const near = isNear(t), key = `${near}|${i % 3}|${Math.floor((Math.atan2(t.z + 10, t.x) + Math.PI) / (Math.PI / 4))}`;
    if (!groups.has(key)) groups.set(key, { near, seed: [1, 9, 23][i % 3], list: [] });
    groups.get(key).list.push(t);
  });
  const geos = new Map();
  for (const { near, seed, list } of groups.values()) {
    if (!geos.has(seed + '|' + near)) geos.set(seed + '|' + near, pineGeometry(seed, near));
    const mesh = new THREE.InstancedMesh(geos.get(seed + '|' + near), near ? material : farMaterial, list.length);
    list.forEach((t, i) => {
      dummy.position.set(t.x, height(t.x, t.z) - 0.15, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, tint.setScalar(t.shade));
    });
    mesh.castShadow = near; mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  // rocks, with snow settled on their upper faces
  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  const rp = rockGeo.attributes.position, rc = new Float32Array(rp.count * 3);
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 0.75 + noise(x * 2.1 + z, y * 2.1 - z) * 0.55;
    rp.setXYZ(i, x * k, y * k, z * k);
    c.set(0x9aa4b8); if (y > 0.45) c.set(0xe2ebf7); rc.set([c.r, c.g, c.b], i * 3);
  }
  rockGeo.setAttribute('color', new THREE.BufferAttribute(rc, 3)); rockGeo.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(rockGeo, mat(0xffffff, { vertexColors: true }, 'rock'), 300);
  for (let i = 0; i < 300; i++) {
    let x, z;
    do { x = rnd() * 400 - 200; z = rnd() * 400 - 240; } while (!clear(x, z));
    const s = 0.3 + rnd() * rnd() * 2.2;
    dummy.position.set(x, height(x, z), z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.set(s, s * 0.65, s); dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    if (s > 0.9) trees.push({ x, z, s: s * 2.6 });
  }
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);

  // dead grass poking through the snow
  const card = new THREE.BufferGeometry();
  const gp = [], gu = [], gi = [];
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI, dx = Math.cos(a) * 0.35, dz = Math.sin(a) * 0.35, b = k * 4;
    gp.push(-dx, 0, -dz, dx, 0, dz, -dx, 0.55, -dz, dx, 0.55, dz); gu.push(0, 0, 1, 0, 0, 1, 1, 1); gi.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  card.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); card.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2));
  card.setAttribute('normal', new THREE.Float32BufferAttribute(Array(12).fill([0, 1, 0]).flat(), 3)); card.setIndex(gi);
  const grass = new THREE.InstancedMesh(card, new THREE.MeshStandardMaterial({ map: TEX.tuft, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 }), 2600);
  let placed = 0;
  while (placed < 2600) {
    const x = rnd() * 220 - 110, z = rnd() * 220 - 130;
    if (noise(x * 0.11, z * 0.11) < 0.52 || Math.hypot(x - WOODLOT.x, z - WOODLOT.z) < 7 || lakeDist(x, z) < 1 || trailDist(x, z) < 1.4 || Math.hypot(x, z) < 6 || Object.values(SPOTS).some((s) => Math.hypot(x - s.look[0], z - s.look[1]) < 10)) continue;
    dummy.position.set(x, height(x, z) - 0.08, z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.setScalar(0.5 + rnd() * 0.9); dummy.updateMatrix();
    grass.setMatrixAt(placed++, dummy.matrix);
  }
  grass.receiveShadow = true;
  scene.add(grass);

  const mountains = buildMountains(scene);

  // trail markers so the far paths can be followed in the dusk
  const stake = mat(0x6a4c36, {}, 'planks'), flag = mat(0xc4561f, { emissive: 0x431803 });
  const marks = [];
  for (const t of TRAILS) for (let i = 1; i < t.length; i++) {
    const [a, b] = [t[i - 1], t[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 6; d < len; d += 11) {
      const x = a[0] + (b[0] - a[0]) * d / len + 1.9, z = a[1] + (b[1] - a[1]) * d / len;
      if (Math.hypot(x, z) < 10 || Object.values(SPOTS).some((s) => Math.hypot(x - s.look[0], z - s.look[1]) < 14 || Math.hypot(x - s.pos[0], z - s.pos[1]) < 7)) continue;
      marks.push([x, Math.max(height(x, z), -0.85), z]);
    }
  }
  trailMarkers(scene, marks, stake, flag, mat(0xeef4fc, {}, 'snow'));
  return { ground, trees, mountains };
}
