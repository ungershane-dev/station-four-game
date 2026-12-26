// The windows at night: a faint reflection of the lit cab, and frost that thickens in storms.
import * as THREE from 'three';
import { FLOOR } from './world.js';

function heavyFrost() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  const fern = (px, py, a, len, depth) => {          // branching ice crystals
    if (depth <= 0 || len < 4) return;
    const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len;
    x.lineWidth = depth * 0.5; x.strokeStyle = `rgba(222,238,255,${0.1 + depth * 0.07})`;
    x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke();
    fern(ex, ey, a + (Math.random() - 0.5) * 0.5, len * 0.78, depth - 1);
    for (const s of [-1, 1]) fern(px + (ex - px) * 0.55, py + (ey - py) * 0.55, a + s * 1.05, len * 0.45, depth - 2);
  };
  for (let px = 0; px < 1024; px += 26) { fern(px + Math.random() * 20, 256, -Math.PI / 2 + (Math.random() - 0.5), 14 + Math.random() * 26, 5); fern(px, 0, Math.PI / 2 + (Math.random() - 0.5), 8 + Math.random() * 14, 4); }
  for (const px of [0, 250, 510, 770, 1020]) for (let k = 0; k < 5; k++) fern(px, 60 + k * 40, (px > 500 ? Math.PI : 0) + (Math.random() - 0.5), 18 + Math.random() * 18, 4);
  const haze = x.createLinearGradient(0, 256, 0, 90); haze.addColorStop(0, 'rgba(215,232,255,.55)'); haze.addColorStop(1, 'rgba(215,232,255,0)');
  x.fillStyle = haze; x.fillRect(0, 0, 1024, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildGlass(scene, tower) {
  const frost = heavyFrost();
  const walls = [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]].map(([key, dx, dz]) => {
    const place = (material, inset, mirrored) => {
      const geo = new THREE.PlaneGeometry(5.45, 1.3);
      if (mirrored) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
      const m = new THREE.Mesh(geo, material);
      m.position.set(dx * (2.75 - inset), FLOOR + 1.66, dz * (2.75 - inset)); m.rotation.y = Math.atan2(-dx, -dz); m.visible = false; scene.add(m);
      return m;
    };
    const target = new THREE.WebGLRenderTarget(512, 128, { type: THREE.HalfFloatType });
    const mirror = place(new THREE.MeshBasicMaterial({ map: target.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0.012, true);
    const ice = place(new THREE.MeshBasicMaterial({ map: frost, color: 0x8fa2bd, transparent: true, depthWrite: false }), 0.008, false);
    return { key, dx, dz, target, mirror, ice };
  });
  const eye = new THREE.PerspectiveCamera(42, 512 / 128, 0.1, 7);
  let captured = false, rime = 0;

  // one snapshot of the lamp-lit room from each window, taken at the first nightfall
  function capture(renderer) {
    captured = true;
    const was = tower.lampLight.intensity;
    tower.lampLight.intensity = 9;
    walls.forEach((w) => { w.mirror.visible = w.ice.visible = false; });
    for (const w of walls) {
      eye.position.set(w.dx * 2.6, FLOOR + 1.6, w.dz * 2.6); eye.lookAt(0, FLOOR + 1.2, 0);
      renderer.setRenderTarget(w.target); renderer.clear(); renderer.render(scene, eye);
    }
    renderer.setRenderTarget(null);
    tower.lampLight.intensity = was;
  }

  return {
    update(renderer, { dt, indoors, night, lamp, stove, storm, zoom }) {
      if (night && indoors && !captured) capture(renderer);
      rime = storm > 0.5 ? Math.min(1, rime + dt / 12) : Math.max(0, rime - dt / 40);      // builds fast, melts slowly
      for (const w of walls) {
        const open = tower.shutters[w.key].state !== 'closed';
        const glow = night && captured && open && !zoom ? (lamp ? 0.22 : 0.07 * stove) : 0;   // binoculars pressed to the glass cut the glare
        w.mirror.visible = indoors && glow > 0.005; w.mirror.material.opacity = glow;
        w.ice.visible = indoors && open && rime > 0.02; w.ice.material.opacity = rime * (zoom ? 0.45 : 0.9);
      }
    },
  };
}
