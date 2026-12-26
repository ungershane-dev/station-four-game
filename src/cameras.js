// Trail cameras: baseline scenery at each spot, the anomalies that alter it, and photo capture.
import * as THREE from 'three';
import { SPOTS, height, mat, pineGeometry, swayMaterial } from './world.js';
import { box } from './tower.js';
import { model } from './assets.js';
import { figureMesh } from './figure.js';
import { ringTexture, lumpy } from './props.js';

const bark = mat(0x4a3628), pale = mat(0x9a7550), stone = mat(0x626c7b), red = mat(0x9c2a22), black = mat(0x0b0b0e), hide = mat(0x6d4c34), snowM = mat(0xe8f0f8);
const glow = new THREE.MeshBasicMaterial({ color: 0xffc36a }), eye = new THREE.MeshBasicMaterial({ color: 0xfff3d0 });

const cyl = (p, r1, r2, h, m, x, y, z, seg = 8) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; p.add(c); return c; };
const ball = (p, r, m, x, y, z) => { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m); c.position.set(x, y, z); c.castShadow = true; p.add(c); return c; };
const group = (fn) => { const g = new THREE.Group(); fn(g); return g; };

// ---------- baseline props ----------
const makers = {
  stump: () => group((g) => { cyl(g, 0.42, 0.55, 0.75, bark, 0, 0.35, 0); cyl(g, 0.4, 0.4, 0.04, pale, 0, 0.74, 0); }),
  log: () => group((g) => { const l = cyl(g, 0.3, 0.33, 2.6, bark, 0, 0.3, 0); l.rotation.z = Math.PI / 2; box(g, 2.3, 0.09, 0.4, snowM, 0, 0.62, 0); }),
  rock: () => group((g) => { const r = ball(g, 0.8, stone, 0, 0.35, 0); r.scale.set(1.2, 0.75, 1); }),
  sign: () => group((g) => { cyl(g, 0.07, 0.08, 1.5, bark, 0, 0.75, 0); box(g, 1.1, 0.34, 0.08, pale, 0.15, 1.35, 0); box(g, 0.5, 0.07, 0.02, black, 0.05, 1.35, 0.05); box(g, 0.2, 0.2, 0.02, black, 0.5, 1.35, 0.05).rotation.z = 0.78; }),
  axe: () => group((g) => { cyl(g, 0.3, 0.36, 0.55, bark, 0, 0.27, 0); const h = cyl(g, 0.035, 0.035, 0.9, pale, 0.18, 0.85, 0); h.rotation.z = -0.55; box(g, 0.34, 0.2, 0.08, mat(0x8b949e, { metalness: 0.8 }), -0.02, 0.56, 0); }),
  barrel: () => group((g) => { cyl(g, 0.36, 0.36, 0.95, mat(0x35586a), 0, 0.47, 0, 12); cyl(g, 0.39, 0.39, 0.07, black, 0, 0.3, 0, 12); cyl(g, 0.39, 0.39, 0.07, black, 0, 0.7, 0, 12); }),
  // (the barrel, sign and snowman get their detail below)
  sapling: () => { const m = new THREE.Mesh(pineGeometry(4), swayMaterial()); m.scale.setScalar(0.45); m.castShadow = true; return m; },
};
// photographed versions take over where they loaded
const painted = { ...makers };
Object.assign(makers, {
  barrel: () => {
    const drum = model('barrel_stove', { h: 1.05 });
    if (!drum) return painted.barrel();
    return group((g) => { g.add(drum); ball(g, 0.3, snowM, 0, 1.02, 0).scale.set(1, 0.28, 1); });
  },
  sign: () => group((g) => {                                   // weathered arrow board with snow along the top
    const wood = mat(0xb59a7c, {}, 'planks'), post = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.065, 0.09, 1.6, 8, 5), 0.1), bark);
    post.position.y = 0.8; post.castShadow = true; g.add(post);
    const shape = new THREE.Shape([[-0.4, -0.17], [0.55, -0.17], [0.76, 0], [0.55, 0.17], [-0.4, 0.17], [-0.36, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
    const board = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012 }), wood);
    board.position.set(0.1, 1.33, 0.05); board.rotation.z = -0.03; board.castShadow = true; g.add(board);
    box(g, 0.5, 0.06, 0.012, black, 0.12, 1.33, 0.12); box(g, 0.14, 0.14, 0.012, black, 0.46, 1.33, 0.12).rotation.z = 0.78;
    box(g, 0.95, 0.05, 0.11, snowM, 0.16, 1.52, 0.075); ball(g, 0.1, snowM, 0, 1.62, 0).scale.y = 0.55;
  }),
  stump: () => model('tree_stump_01', { w: 1.15 }) ?? painted.stump(),
  log: () => model('dead_tree_trunk_02', { w: 2.8 }) ?? painted.log(),
  rock: () => model('boulder_01', { w: 1.5, ry: 1.2 }) ?? painted.rock(),
  axe: () => {
    const axe = model('wooden_axe', { h: 0.85 });
    if (!axe) return painted.axe();
    return group((g) => { cyl(g, 0.3, 0.36, 0.55, bark, 0, 0.27, 0); axe.position.set(0.22, 0.45, 0); axe.rotation.z = 0.55; g.add(axe); });
  },
});

// layout relative to each camera's subject: [prop, right, away]
const LAYOUT = {
  stairs: [['axe', -2.6, 0.5], ['barrel', 2.8, -0.5], ['stump', 1.4, -2.6], ['sapling', -5, 4]],
  trail: [['sign', 2.2, -0.5], ['log', -2.8, 1.5], ['rock', 3.6, 3], ['sapling', -4.5, 5], ['stump', 0.6, 4.5]],
  spring: [['rock', -3, 1], ['rock', -1.8, 2], ['log', 2.6, 2.5], ['sapling', 4.4, 0.5], ['barrel', -4.4, 3.5], ['stump', 1.2, -1]],
  ridge: [['sign', -2.4, 0], ['rock', 2.8, 1.5], ['stump', -3.6, 3.5], ['sapling', 4.2, 4], ['log', 0.5, 5]],
};

// ---------- things that should not be there ----------
function figure(coat = black, tall = 1) {
  return group((g) => {
    const cloth = new THREE.MeshStandardMaterial({ color: coat === black ? 0x17171d : coat.color, roughness: 1, vertexColors: true });
    g.add(figureMesh(cloth, 2.15));
    for (const x of [-0.045, 0.05]) ball(g, 0.02, eye, x, 1.95, 0.23);
    g.scale.set(1, tall, 1);
  });
}
function deer(wrong) {
  return group((g) => {
    const body = box(g, 1.25, 0.55, 0.45, hide, 0, 1.05, 0);
    for (const x of [-0.5, 0.5]) for (const z of [-0.15, 0.15]) cyl(g, 0.05, 0.035, 0.85, hide, x, 0.42, z);
    const neck = cyl(g, 0.11, 0.16, 0.7, hide, 0.65, 1.45, 0); neck.rotation.z = -0.55;
    const head = box(g, 0.42, 0.24, 0.24, hide, 0.92, 1.82, 0);
    for (const z of [-0.1, 0.1]) { cyl(g, 0.018, 0.018, 0.55, pale, 0.85, 2.15, z * 1.6).rotation.x = z * 3; ball(g, 0.025, eye, 1.05, 1.86, z); }
    if (wrong) { neck.rotation.z = 0.9; neck.position.x = 0.3; head.position.set(0.02, 1.75, 0); body.rotation.z = 0.12; }
  });
}
function tracks(fromMid) {
  return group((g) => {
    const m = mat(0x44536b);
    for (let i = 0; i < (fromMid ? 9 : 14); i++) {
      const t = i / 13;
      const print = box(g, 0.2, 0.02, 0.36, m, (fromMid ? -0.5 : -4) + t * 6 + (i % 2) * 0.28, 0.06, t * 2 - 1, false);
      print.rotation.y = 1.25;
    }
  });
}
const place = (obj, x, z, ry) => { obj.position.set(x, 0, z); obj.rotation.y = ry; return obj; };

// kind: 'add' places a new object, 'move' | 'turn' | 'remove' alter a baseline prop
export const ANOMALIES = [
  { id: 'figure', tier: 2, make: () => place(figure(), 0, 6, 0), at: [-1.5, 6], note: 'Someone was standing between the trees.' },
  { id: 'peek', tier: 1, make: () => figure(black, 1.15), at: [4.6, 3.2], note: 'Something tall, watching the lens.' },
  { id: 'coat', tier: 2, make: () => group((g) => { cyl(g, 0.05, 0.08, 2.2, bark, 0, 1.1, 0); box(g, 0.9, 0.06, 0.06, bark, 0.2, 1.9, 0); box(g, 0.55, 0.85, 0.12, red, 0.45, 1.45, 0); }), at: [-1, 2.5], note: 'Your red coat. You are still wearing it.' },
  { id: 'deer', tier: 1, make: () => deer(true), at: [1, 3], note: 'A deer, with its head on backwards.' },
  { id: 'tracks', tier: 0, make: () => tracks(false), at: [0.5, 0], note: 'New tracks, two-legged.' },
  { id: 'midtracks', tier: 1, make: () => tracks(true), at: [0, -1], note: 'Tracks that begin in the middle of untouched snow.' },
  { id: 'lantern', tier: 0, make: () => group((g) => { box(g, 0.32, 0.45, 0.32, glow, 0, 0.3, 0); box(g, 0.42, 0.08, 0.42, black, 0, 0.56, 0); const l = new THREE.PointLight(0xffb050, 3, 6); l.position.y = 0.4; g.add(l); }), at: [-0.6, 1], note: 'A lit lantern nobody left there.' },
  { id: 'cairn', tier: 0, make: () => group((g) => { let y = 0; [0.42, 0.34, 0.27, 0.2, 0.14].forEach((r) => { ball(g, r, stone, 0, y + r * 0.7, 0).scale.y = 0.7; y += r * 1.1; }); }), at: [1.4, 1], note: 'Stones, carefully stacked.' },
  { id: 'eyes', tier: 1, make: () => group((g) => { for (const [x, y] of [[0, 1.7], [1.7, 0.9]]) for (const d of [-0.11, 0.11]) ball(g, 0.125, eye, x + d, y, 0); }), at: [-3.8, 7], note: 'Eyes, at the height of a person.' },
  { id: 'hanging', tier: 2, make: () => group((g) => { cyl(g, 0.02, 0.02, 3, black, 0, 3.4, 0); for (let i = 0; i < 5; i++) cyl(g, 0.055, 0.055, 0.85, black, (i % 2) * 0.18 - 0.09, 1.9 - i * 0.02, i * 0.05).rotation.z = i * 0.63; box(g, 0.24, 0.5, 0.05, red, 0, 1.45, 0.3); }), at: [0.8, 2], note: 'Sticks tied in a shape, hung at eye level.' },
  { id: 'snowman', tier: 1, make: () => group((g) => { for (const [r, y] of [[0.55, 0.45], [0.38, 1.2], [0.27, 1.75]]) { const m = new THREE.Mesh(lumpy(new THREE.SphereGeometry(r, 18, 14), 0.045), snowM); m.position.y = y; m.castShadow = true; g.add(m); } cyl(g, 0.3, 0.32, 0.14, red, 0, 1.53, 0); cyl(g, 0.17, 0.19, 0.3, black, 0, 2.07, 0); cyl(g, 0.3, 0.3, 0.04, black, 0, 1.93, 0); for (const x of [-0.6, 0.6]) cyl(g, 0.025, 0.035, 0.7, black, x, 1.3, 0).rotation.z = x * 1.9; for (const x of [-0.09, 0.09]) ball(g, 0.04, black, x, 1.8, 0.25); }), at: [-2, 3], note: 'Someone built a snowman. It faces the camera.' },
  { id: 'twin', tier: 2, make: () => figure(red), at: [2.2, 1.5], note: 'A person in your coat.' },
  { id: 'chair', tier: 0, make: () => model('painted_wooden_chair_01', { h: 1.25 }) ?? figure(), at: [-0.5, 1.5], note: 'Your chair, set out in the snow facing the lens.' },
  { id: 'bed', tier: 1, make: () => model('old_bed_frame', { h: 1.3, ry: 1.2 }) ?? figure(), at: [0.5, 2.5], note: 'A bed frame in the woods. The snow on it is pressed down.' },
  { id: 'cross', tier: 0, make: () => group((g) => { box(g, 0.16, 1.7, 0.16, pale, 0, 0.85, 0); box(g, 0.9, 0.15, 0.15, pale, 0, 1.25, 0); box(g, 0.3, 0.3, 0.2, red, 0, 1.65, 0); }), at: [-1.4, 0.5], note: 'A grave marker. The ground in front is soft.' },
  { id: 'tent', tier: 0, make: () => group((g) => { const t = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.4, 4), red); t.position.y = 0.7; t.rotation.y = 0.78; t.castShadow = true; g.add(t); box(g, 0.35, 0.7, 0.05, black, 0, 0.36, 0.86); }), at: [1.2, 3], note: 'A tent, zipped open. Nobody signed in.' },
  { id: 'crowd', tier: 2, make: () => group((g) => { [[-1.4, 0.3, 0.9], [0, 0, 1.1], [1.5, 0.6, 0.8]].forEach(([x, z, s]) => { const f = figure(black, s); f.position.set(x, 0, z); g.add(f); }); }), at: [-0.5, 5], note: 'Three of them, standing together.' },
  { id: 'antlers', tier: 1, make: () => group((g) => { cyl(g, 0.07, 0.1, 1.9, bark, 0, 0.95, 0); ball(g, 0.25, pale, 0, 2, 0); for (const s of [-1, 1]) { cyl(g, 0.03, 0.06, 0.9, black, s * 0.38, 2.4, 0).rotation.z = -s * 0.8; cyl(g, 0.02, 0.04, 0.5, black, s * 0.55, 2.75, 0).rotation.z = s * 0.3; } }), at: [1.6, 0], note: 'A skull and antlers, mounted on a post.' },
  { id: 'lamp', tier: 1, make: () => group((g) => { const l = model('vintage_oil_lamp', { h: 0.9 }); if (l) g.add(l); ball(g, 0.12, glow, 0, 0.45, 0); const p = new THREE.PointLight(0xffb050, 4, 7); p.position.y = 0.7; g.add(p); }), at: [0.8, -0.5], note: 'Your lamp, burning. Yours is on the ceiling.' },
  { id: 'mound', tier: 0, make: () => group((g) => { ball(g, 0.9, snowM, 0, 0.1, 0).scale.set(1.5, 0.45, 0.8); cyl(g, 0.035, 0.035, 1.4, bark, 1.1, 0.7, 0).rotation.z = -0.25; box(g, 0.34, 0.4, 0.05, black, 1.32, 1.42, 0); }), at: [-1, 1], note: 'Something was buried here. The shovel is still standing.' },
  { id: 'missing', tier: 0, kind: 'remove', note: 'Something that was here is gone.' },
  { id: 'moved', tier: 1, kind: 'move', note: 'Something has been dragged to a new place.' },
  { id: 'turned', tier: 2, kind: 'turn', note: 'Something has been knocked over or swung around.' },
];
export const FATAL = [
  { id: 'ftrap', counter: 'bar', make: () => group((g) => { box(g, 1.3, 0.12, 1.3, mat(0x4c3a2d), 0, 1.2, 0).rotation.x = 1.15; box(g, 1.4, 0.1, 0.1, black, 0, 0.1, 0.4); }), at: [0, 0.5], note: 'Your hatch, lying open in the snow. BAR IT TONIGHT.' },
  { id: 'flamp', counter: 'dark', make: () => group((g) => { g.add(figure(black, 1.1)); box(g, 0.24, 0.34, 0.24, glow, 0.45, 0.75, 0.15); }), at: [0, 2], note: 'It is holding your lamp. NO LIGHT TONIGHT.' },
  { id: 'fradio', counter: 'silent', make: () => group((g) => { g.add(makers.stump()); box(g, 0.6, 0.34, 0.26, mat(0x3f4a3c), 0, 0.93, 0); cyl(g, 0.012, 0.012, 0.8, black, 0.24, 1.45, 0).rotation.z = -0.3; }), at: [0, 0.5], note: 'Your radio, out here. DO NOT LISTEN TONIGHT.' },
];

export function buildCameraSpots(scene) {
  const spots = {};
  for (const [key, s] of Object.entries(SPOTS)) {
    const fwd = new THREE.Vector2(s.look[0] - s.pos[0], s.look[1] - s.pos[1]).normalize();
    const right = new THREE.Vector2(-fwd.y, fwd.x);
    const world = (r, a) => [s.look[0] + right.x * r + fwd.x * a, s.look[1] + right.y * r + fwd.y * a];
    const facing = Math.atan2(-fwd.x, -fwd.y);   // yaw that turns +z toward the camera
    const props = LAYOUT[key].map(([name, r, a], i) => {
      const obj = makers[name]();
      const [x, z] = world(r, a);
      obj.position.set(x, height(x, z), z);
      obj.rotation.y = facing + (i % 3 - 1) * 0.35;
      scene.add(obj);
      return { name, obj };
    });
    // the physical camera on its post
    const post = group((g) => { cyl(g, 0.08, 0.1, 1.5, bark, 0, 0.75, 0); box(g, 0.3, 0.38, 0.22, mat(0x39422f), 0, 1.55, 0); ball(g, 0.07, black, 0, 1.58, -0.12); });
    post.position.set(s.pos[0], height(...s.pos), s.pos[1]);
    post.rotation.y = facing;
    post.children.forEach((c) => { c.userData = { id: 'camera', spot: key }; });
    scene.add(post);
    const extras = new THREE.Group(); scene.add(extras);
    spots[key] = { key, ...s, props, world, facing, post, extras, applied: null };
  }

  function clear(spot) {
    spot.extras.clear();
    if (spot.applied) { const { prop, pos, ry, rz, vis } = spot.applied; prop.obj.position.copy(pos); prop.obj.rotation.y = ry; prop.obj.rotation.z = rz; prop.obj.visible = vis; spot.applied = null; }
  }

  // Apply an anomaly to a spot; returns the objects whose on-screen outline counts as "found".
  function apply(spot, anomaly, pick) {
    clear(spot);
    if (!anomaly) return [];
    if (!anomaly.kind) {
      const obj = anomaly.make();
      const away = spot.key === 'stairs' ? Math.min(anomaly.at[1], 2) - 3 : anomaly.at[1];
      const [x, z] = spot.world(anomaly.at[0], away);
      obj.position.set(x, height(x, z), z);
      obj.rotation.y = spot.facing + (anomaly.id === 'deer' ? 0.3 : 0);
      spot.extras.add(obj);
      return [obj];
    }
    const movable = spot.props.filter((p) => anomaly.kind !== 'turn' || ['sign', 'axe', 'log'].includes(p.name));
    const prop = movable[pick % movable.length];
    spot.applied = { prop, pos: prop.obj.position.clone(), ry: prop.obj.rotation.y, rz: prop.obj.rotation.z, vis: prop.obj.visible };
    const ghost = prop.obj.clone(); ghost.visible = true; // outline of where it used to be
    if (anomaly.kind === 'remove') { prop.obj.visible = false; return [ghost]; }
    if (anomaly.kind === 'turn') {                   // a log swings across; a sign or chopping block is knocked flat
      if (prop.name === 'log') prop.obj.rotation.y += Math.PI / 2; else { prop.obj.rotation.z += Math.PI / 2; prop.obj.position.y += 0.3; }
      return [prop.obj];
    }
    const side = prop.obj.position.x > spot.look[0] ? -1 : 1;
    const [dx, dz] = spot.world(side * 2.2, -1.5);
    prop.obj.position.set((prop.obj.position.x + dx) / 2, 0, (prop.obj.position.z + dz) / 2);
    prop.obj.position.y = height(prop.obj.position.x, prop.obj.position.z);
    return [prop.obj, ghost];
  }

  const cam = new THREE.PerspectiveCamera(52, 16 / 10, 0.3, 1500);
  const flashLight = new THREE.PointLight(0xdde8ff, 0, 30, 1.2);
  scene.add(flashLight);

  // Render what the trail camera sees into a 2D canvas; returns it with hit rectangles (0..1).
  function photograph(renderer, spot, targets, { stamp, smear, grainy, light }) {
    const zoom = spot.near ? 0 : 0.3;                 // far cameras frame their subject tighter
    const px = spot.pos[0] + (spot.look[0] - spot.pos[0]) * zoom, pz = spot.pos[1] + (spot.look[1] - spot.pos[1]) * zoom;
    cam.position.set(px, height(px, pz) + 1.9, pz);
    cam.lookAt(spot.look[0], height(...spot.look) + 0.9, spot.look[1]);
    const size = renderer.getSize(new THREE.Vector2());
    cam.aspect = size.x / size.y;
    const fov = spot.near ? 42 : 36;
    cam.fov = cam.aspect < 1.6 ? fov : fov * 1.6 / cam.aspect + 3;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    spot.post.visible = false;
    const weather = scene.children.filter((o) => o.userData.weather && o.visible);   // mist and tracks would read as anomalies
    weather.forEach((o) => { o.visible = false; });
    light?.(cam.position);        // every photo is exposed under the same flat daylight
    flashLight.position.copy(cam.position); flashLight.intensity = 30;
    renderer.shadowMap.needsUpdate = true;
    const exposure = renderer.toneMappingExposure; renderer.toneMappingExposure = 0.62;   // keep detail in the snow
    renderer.render(scene, cam);
    renderer.toneMappingExposure = exposure;
    const src = renderer.domElement;
    const sw = Math.min(src.width, src.height * 1.6), sh = sw / 1.6, sx = (src.width - sw) / 2, sy = (src.height - sh) / 2;
    const out = document.createElement('canvas'); out.width = 640; out.height = 400;
    const c = out.getContext('2d');
    c.filter = `saturate(${grainy ? 0.25 : 0.6}) contrast(1.12) brightness(1.05)`;
    c.drawImage(src, sx, sy, sw, sh, 0, 0, 640, 400);
    c.filter = 'none';
    flashLight.intensity = 0; spot.post.visible = true;
    weather.forEach((o) => { o.visible = true; });
    for (let i = 0; i < (grainy ? 2600 : 900); i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.09)`; c.fillRect(Math.random() * 640, Math.random() * 400, 2, 2); }
    if (smear) { const gr = c.createRadialGradient(600, 40, 5, 600, 40, 190); gr.addColorStop(0, 'rgba(150,0,0,.75)'); gr.addColorStop(1, 'rgba(150,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 640, 400); }
    c.fillStyle = '#000a'; c.fillRect(0, 372, 640, 28);
    c.fillStyle = '#e8e2cc'; c.font = '14px monospace'; c.fillText(`${spot.name.toUpperCase()}   ${stamp}`, 10, 391);

    const rects = targets.map((obj) => {
      obj.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(obj);
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        const v = new THREE.Vector3(x, y, z).project(cam);
        const u = ((v.x + 1) / 2 * src.width - sx) / sw, w = ((1 - v.y) / 2 * src.height - sy) / sh;
        x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, w); y1 = Math.max(y1, w);
      }
      return [x0 - 0.04, y0 - 0.06, x1 + 0.04, y1 + 0.06];
    });
    return { canvas: out, rects };
  }
  return { spots, apply, clear, photograph };
}
