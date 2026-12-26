// The things that make the air feel cold and the place feel alive: breath, chimney smoke, kettle steam,
// valley mist, blowing ground snow, stove sparks, lamp dust, ravens and the moon. All sprites and points.
import * as THREE from 'three';
import { FLOOR, LAKE, height } from './world.js';

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const px = 64 + (Math.random() - 0.5) * 56, py = 64 + (Math.random() - 0.5) * 44, r = 14 + Math.random() * 22;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}
function moonTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const halo = x.createRadialGradient(128, 128, 30, 128, 128, 128);
  halo.addColorStop(0, 'rgba(180,205,255,.45)'); halo.addColorStop(1, 'rgba(180,205,255,0)');
  x.fillStyle = halo; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#e9eefc'; x.beginPath(); x.arc(128, 128, 34, 0, 7); x.fill();
  for (const [px, py, r] of [[118, 116, 9], [139, 134, 12], [131, 108, 5], [115, 141, 7], [146, 118, 4]]) { x.fillStyle = 'rgba(130,145,185,.35)'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildAtmosphere(scene) {
  const puff = puffTexture();
  const sprite = (color, blending = THREE.NormalBlending, map = puff, fog = true) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, blending, fog }));
    s.visible = false; scene.add(s); return s;
  };
  const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const show = (s, o) => { s.material.opacity = o; s.visible = o > 0.004; };

  const smoke = many(14, () => sprite(0x9aa0aa));
  const steam = many(5, () => sprite(0xdfe6ee));
  const breath = many(7, () => Object.assign(sprite(0xe8eef8), { userData: { age: 9, v: new THREE.Vector3() } }));
  let breathIn = 0, nextBreath = 0;
  // mist lying on the lake and in the low ground
  const mist = many(16, (i) => {
    const s = sprite(0xc3d0e2), a = i * 2.4, r = i < 9 ? Math.sqrt(i / 9) * LAKE.r : 55 + (i - 9) * 11;
    const x = (i < 9 ? LAKE.x : 0) + Math.cos(a) * r, z = (i < 9 ? LAKE.z : -20) + Math.sin(a) * r;
    s.userData = { x, z, y: Math.max(-0.4, height(x, z)) + 1.2 }; s.scale.set(34 + (i % 4) * 9, 6 + (i % 3) * 1.5, 1);
    return s;
  });

  const points = (n, size, color, opacity, blending = THREE.NormalBlending) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ size, color, transparent: true, opacity, depthWrite: false, blending, map: puff }));
    m.frustumCulled = false; scene.add(m); return m;
  };
  const sparks = points(24, 0.035, 0xffa040, 1, THREE.AdditiveBlending);
  const dust = points(70, 0.011, 0xffe2b0, 0.35, THREE.AdditiveBlending);
  const drift = points(520, 0.15, 0xf2f7ff, 0.4);

  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.45, 0, 0, 0.3, -1.3, 0, 0.15, 0, 0, -0.45, 1.3, 0, 0.15, 0, 0, 0.3, 0, 0, 0.3, -0.18, 0, 0.75, 0.18, 0, 0.75], 3));
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x0c0e12, side: THREE.DoubleSide });
  const birds = many(5, (i) => { const m = new THREE.Mesh(birdGeo.clone(), birdMat); m.scale.setScalar(0.75 + (i % 3) * 0.12); scene.add(m); return m; });

  const moon = sprite(0xffffff, THREE.AdditiveBlending, moonTexture(), false); moon.scale.setScalar(150); moon.renderOrder = -1;

  const fwd = new THREE.Vector3();
  return {
    update(dt, t, { camera, outdoors, night, storm, stove, lamp, sun }) {
      const eye = camera.position;
      // chimney smoke, drifting downwind from the pipe on the roof
      smoke.forEach((s, i) => {
        const k = (t * 0.11 + i / smoke.length) % 1;
        s.position.set(2.2 + k * k * (5 + storm * 14) + Math.sin(t * 0.7 + i) * k, FLOOR + 4.15 + k * (4.5 - storm * 2.5), -2.2 - k * k * 2);
        s.scale.setScalar(0.5 + k * 3.2); show(s, stove > 0.02 ? 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * Math.min(1, k * 8) : 0);
      });
      steam.forEach((s, i) => {
        const k = (t * 0.45 + i / steam.length) % 1;
        s.position.set(1.85 + Math.sin(t * 2 + i * 3) * 0.03 * k, FLOOR + 1.04 + k * 0.42, -2.0 + Math.cos(t * 1.6 + i) * 0.03 * k);
        s.scale.setScalar(0.04 + k * 0.14); show(s, stove > 0.05 ? 0.2 * Math.sin(Math.PI * k) : 0);
      });
      // your breath in the cold
      camera.getWorldDirection(fwd);
      if ((nextBreath -= dt) <= 0) { nextBreath = 3.1; breathIn = 0.55; }
      const cold = outdoors || stove < 0.03;          // indoors too, once the stove is out
      if (breathIn > 0 && cold) {
        const b = breath.find((s) => s.userData.age > 1.4);
        if (b && Math.random() < dt * 11) {
          b.userData.age = 0; b.position.copy(eye).addScaledVector(fwd, 0.55); b.position.y -= 0.2;
          b.userData.v.copy(fwd).multiplyScalar(0.32); b.userData.v.y += 0.06;
        }
      }
      breathIn -= dt;
      for (const b of breath) {
        const a = (b.userData.age += dt);
        b.position.addScaledVector(b.userData.v, dt); b.scale.setScalar(0.1 + a * 0.42);
        show(b, cold && a < 1.4 ? 0.2 * Math.sin(Math.PI * a / 1.4) : 0);
      }
      const hush = (night ? 0.16 : 0.26) * (1 - storm * 0.6);
      mist.forEach((s, i) => {
        s.position.set(s.userData.x + Math.sin(t * 0.03 + i) * 7, s.userData.y, s.userData.z + Math.cos(t * 0.025 + i * 2) * 5);
        const d = Math.hypot(s.position.x - eye.x, s.position.z - eye.z);
        show(s, hush * THREE.MathUtils.smoothstep(d, 16, 45));
      });
      if ((sparks.visible = stove > 0.05)) {
        const p = sparks.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = (t * (0.7 + (i % 5) * 0.17) + i * 0.37) % 1;
          p.setXYZ(i, 2.05 + ((i * 7) % 11 - 5) * 0.022 + Math.sin(t * 5 + i) * 0.02, FLOOR + 0.3 + k * k * 0.34, -2.05 + 0.39 + k * 0.03);
        }
        p.needsUpdate = true;
      }
      if ((dust.visible = !outdoors && lamp)) {
        const p = dust.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const a = i * 2.39996 + t * 0.04, r = ((i * 0.618) % 1) * 1.5;
          p.setXYZ(i, Math.cos(a) * r + Math.sin(t * 0.3 + i) * 0.08, FLOOR + 1.1 + ((i * 0.271 + t * 0.012) % 1) * 1.35, Math.sin(a) * r);
        }
        p.needsUpdate = true;
      }
      // snow lifting off the ground and running with the wind
      if ((drift.visible = outdoors)) {
        const p = drift.geometry.attributes.position, speed = 2.5 + storm * 11;
        drift.material.opacity = 0.18 + storm * 0.45;
        for (let i = 0; i < p.count; i++) {
          const wrap = (v) => ((v % 40) + 40) % 40 - 20;
          const x = eye.x + wrap((i * 7.31) % 40 + t * speed - eye.x), z = eye.z + wrap((i * 3.77) % 40 + Math.sin(t * 0.5 + i) * 1.5 - eye.z);
          p.setXYZ(i, x, Math.max(height(x, z), -0.85) + 0.08 + ((i * 0.417) % 1) ** 3 * (0.5 + storm * 1.6), z);
        }
        p.needsUpdate = true;
      }
      // ravens wheel over the forest by day
      birds.forEach((b, i) => {
        b.visible = !night && storm < 0.3;
        if (!b.visible) return;
        const a = t * (0.11 + i * 0.006) + i * 0.9, r = 34 + i * 5 + Math.sin(t * 0.07 + i) * 9;
        b.position.set(12 + Math.cos(a) * r, 24 + i * 1.8 + Math.sin(t * 0.3 + i) * 2, -30 + Math.sin(a) * r);
        b.rotation.set(0, -a + Math.PI, 0.25);
        const flap = Math.sin(t * 6 + i * 2) * Math.max(0, Math.sin(t * 0.5 + i * 1.7)) * 0.75;       // beat, then glide
        const p = b.geometry.attributes.position; p.setY(2, flap); p.setY(4, flap); p.needsUpdate = true;
      });
      if (night && sun) moon.position.copy(eye).addScaledVector(sun, 820);
      show(moon, night ? 1 - storm : 0);
    },
  };
}
