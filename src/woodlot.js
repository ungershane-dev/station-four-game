// Dead standing timber out in the forest: chop it down, split it, haul it home.
import * as THREE from 'three';
import { WOODLOT, height, mat } from './world.js';
import { model } from './assets.js';
import { ringTexture, lumpy } from './props.js';

export function buildWoodlot(scene, camera, colliders) {
  const bark = mat(0xc9b3a0, {}, 'bark'), cut = new THREE.MeshStandardMaterial({ map: ringTexture(), roughness: 0.95 }), snowM = mat(0xeef4fc, {}, 'snow');
  const use = [];
  const cyl = (p, r1, r2, h, m, x, y, z, seg = 10) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; p.add(c); return c; };
  const snags = [[0, 0], [5, 3], [-4, 5], [3, -5], [-5, -2]].map(([ox, oz], i) => {
    const x = WOODLOT.x + ox, z = WOODLOT.z + oz, y = height(x, z);
    const base = new THREE.Group(); base.position.set(x, y, z); scene.add(base);
    cyl(base, 0.27, 0.36, 0.7, bark, 0, 0.35, 0);
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.3), cut); notch.position.set(0, 0.68, 0.14); base.add(notch);
    const pivot = new THREE.Group(); pivot.position.y = 0.7; base.add(pivot);
    const trunk = cyl(pivot, 0.12, 0.27, 5.4, bark, 0, 2.7, 0);
    for (let b = 0; b < 8; b++) {
      const arm = new THREE.Group(); arm.position.y = 1.8 + b * 0.45; arm.rotation.y = b * 2.4; pivot.add(arm);
      const limb = cyl(arm, 0.015, 0.05, 1.1 - b * 0.07, bark, 0.4, 0.2, 0, 6); limb.rotation.z = -1.05;
    }
    const stump = cyl(base, 0.25, 0.27, 0.05, cut, 0, 0.72, 0); stump.visible = false;
    const rounds = [1.3, 2.7, 4.1].map((d) => { const r = cyl(scene, 0.2, 0.21, 1.1, [bark, cut, cut], 0, 0, 0, 12); r.rotation.x = Math.PI / 2; r.visible = false; r.userData = { id: 'fallen', snag: i, d }; return r; });
    const capm = cyl(base, 0.13, 0.13, 0.04, snowM, 0, 0.74, 0); capm.visible = false;
    trunk.userData = notch.userData = base.children[0].userData = { id: 'tree', snag: i };
    use.push(trunk, notch, base.children[0], ...rounds);
    colliders.push({ x, z, s: 0.6 });
    return { x, z, base, pivot, notch, stump, rounds, state: 'standing', progress: 0, fall: 0 };
  });

  // the axe you see in your hands
  const axe = new THREE.Group();
  const handle = cyl(axe, 0.018, 0.022, 0.62, mat(0xb08a5a, {}, 'planks'), 0, 0, 0, 8); handle.castShadow = false;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.2), mat(0x9aa2ab, { metalness: 0.85, roughness: 0.35 }, 'iron')); head.position.set(0, 0.29, -0.06); axe.add(head);
  const real = model('wooden_axe', { h: 0.66 });
  if (real) { handle.visible = head.visible = false; real.position.y = -0.33; real.traverse((o) => { if (o.isMesh) o.castShadow = false; }); axe.add(real); }
  axe.visible = false; camera.add(axe); scene.add(camera);
  let swing = 0, struck = true;

  // wood chips at each bite, and a burst of powder when a tree comes down
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;       // soft-edged flecks, not squares
  { const x = dot.getContext('2d'), gr = x.createRadialGradient(16, 16, 2, 16, 16, 15); gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, '#fffc'); gr.addColorStop(1, '#fff0'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); }
  const fleck = new THREE.CanvasTexture(dot);
  const spray = (n, size, color) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, color, map: fleck, transparent: true, depthWrite: false }));
    pts.visible = false; pts.frustumCulled = false; scene.add(pts);
    return { pts, v: Array.from({ length: n }, () => new THREE.Vector3()), age: 9 };
  };
  const chips = spray(36, 0.06, 0xd9ae72), powder = spray(320, 0.13, 0xf2f6ff);
  function burst(s, at, speed, up) {
    const p = s.pts.geometry.attributes.position;
    s.v.forEach((v, i) => {
      const [x, y, z] = at(i); p.setXYZ(i, x, y, z);
      v.set((Math.random() - 0.5) * speed, Math.random() * up, (Math.random() - 0.5) * speed);
    });
    s.age = 0; s.pts.visible = true;
  }
  function fly(s, dt, gravity, life) {
    if (!s.pts.visible) return;
    s.age += dt; s.pts.material.opacity = Math.max(0, 1 - s.age / life);
    const p = s.pts.geometry.attributes.position;
    s.v.forEach((v, i) => { v.y -= gravity * dt; p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt); });
    p.needsUpdate = true;
    if (s.age > life) s.pts.visible = false;
  }
  const eyes = new THREE.Vector3();

  return {
    use, snags,
    swingAxe() { swing = 1; struck = false; },
    reset() {
      swing = 0; axe.visible = false;
      for (const s of snags) {
        Object.assign(s, { state: 'standing', progress: 0, fall: 0 });
        s.pivot.visible = true; s.pivot.rotation.set(0, 0, 0); s.stump.visible = false; s.notch.visible = true; s.notch.scale.set(1, 0.3, 0.3);
        s.rounds.forEach((r) => { r.visible = false; });
      }
    },
    fell(s, fromX, fromZ) {                       // topple away from whoever swung
      const d = Math.hypot(s.x - fromX, s.z - fromZ) || 1;
      s.dir = [(s.x - fromX) / d, (s.z - fromZ) / d]; s.state = 'falling'; s.fall = 0;
    },
    update(dt, holding, onLand, indoors) {
      for (const s of snags) {
        if (s.state === 'standing') s.notch.scale.set(1, 0.3 + s.progress * 0.16, 0.3 + s.progress * 0.13);
        if (s.state !== 'falling') continue;
        s.fall = Math.min(1, s.fall + dt / 1.7);
        const a = s.fall * s.fall * Math.PI / 2;
        s.pivot.rotation.set(s.dir[1] * a, 0, -s.dir[0] * a);
        if (s.fall >= 1) {
          s.state = 'down'; s.pivot.visible = false; s.stump.visible = true; s.notch.visible = false;
          s.rounds.forEach((r) => {
            const x = s.x + s.dir[0] * r.userData.d, z = s.z + s.dir[1] * r.userData.d;
            r.position.set(x, height(x, z) + 0.2, z); r.rotation.set(Math.PI / 2, 0, -Math.atan2(s.dir[0], s.dir[1])); r.visible = true;
          });
          burst(powder, (i) => { const d = 0.5 + (i % 50) * 0.1, x = s.x + s.dir[0] * d, z = s.z + s.dir[1] * d; return [x, height(x, z) + 0.1, z]; }, 3.2, 2.6);
          onLand();
        }
      }
      swing = Math.max(0, swing - dt * 2.6);
      if (!struck && swing < 0.55) {                                  // the moment the blade lands
        struck = true; camera.getWorldPosition(eyes);
        const s = snags.find((q) => q.state === 'standing' && Math.hypot(q.x - eyes.x, q.z - eyes.z) < 3.5);
        if (s) { const d = Math.hypot(eyes.x - s.x, eyes.z - s.z) || 1; burst(chips, () => [s.x + (eyes.x - s.x) / d * 0.3, s.base.position.y + 0.95, s.z + (eyes.z - s.z) / d * 0.3], 2.4, 2); }
      }
      fly(chips, dt, 7, 0.8); fly(powder, dt, 2.2, 2.2);
      axe.visible = !indoors && (holding || swing > 0);
      const k = swing > 0.55 ? (1 - swing) / 0.45 : swing / 0.55;         // quick strike, slower recovery
      axe.position.set(0.3 - k * 0.2, -0.32 + (swing ? k * 0.08 : 0), -0.55 - k * 0.12);
      axe.rotation.set(0.25 - k * 1.5, -0.2, -0.45 + k * 0.5);
    },
  };
}
