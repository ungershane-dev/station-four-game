// Things that appear outside the tower windows at night, to be found and reported by radio.
import * as THREE from 'three';
import { height, FLOOR } from './world.js';
import { SIGHTING_LINES } from './story.js';
import { figureMesh } from './figure.js';

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#ffffffaa'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function buildSightings(scene, trees) {
  const map = glowTexture();
  const glow = (p, color, size, x = 0, y = 0, z = 0, opacity = 0.9) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.scale.set(size, size, 1); s.position.set(x, y, z); p.add(s); return s;
  };
  const solid = (p, geo, color, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, fog: false })); m.position.set(x, y, z); p.add(m); return m; };
  const person = (p, color) => {            // unlit, so it reads against the dark; the shading is baked into the mesh
    const body = figureMesh(new THREE.MeshBasicMaterial({ color, vertexColors: true, fog: false }), 3.3);
    body.geometry = body.geometry.clone().translate(0, -1.33, 0); body.position.y = 1.6; p.add(body);
  };
  // each kind builds itself and returns an optional animation
  const KINDS = {
    lantern: (g) => { glow(g, 0xffb050, 4, 0, 1.6); solid(g, new THREE.SphereGeometry(0.22, 8, 8), 0xffe0a0, 0, 1.6, 0); return (t) => { g.children[0].position.x = g.children[1].position.x = Math.sin(t * 0.35) * 3; g.children[0].position.y = g.children[1].position.y = 1.6 + Math.abs(Math.sin(t * 2.2)) * 0.25; }; },
    flare: (g) => { const a = glow(g, 0xff2a1a, 7, 0, 6); const b = glow(g, 0xffaaaa, 1.6, 0, 6); return (t) => { a.position.y = b.position.y = 3 + (t % 9) * 1.1; a.material.opacity = 0.65 + Math.random() * 0.35; }; },
    campfire: (g) => { const f = [0xff7a20, 0xffb040, 0xff5010].map((c, i) => glow(g, c, 3.2 - i * 0.6, (i - 1) * 0.35, 0.8 + i * 0.3)); return (t) => f.forEach((s, i) => s.scale.setScalar(2.6 - i * 0.5 + Math.sin(t * (9 + i * 3)) * 0.4)); },
    eyes: (g) => { for (const x of [-0.45, 0.45]) { glow(g, 0xfff0c0, 1.3, x, 3); solid(g, new THREE.SphereGeometry(0.13, 8, 8), 0xffffff, x, 3, 0); } return (t) => { g.visible = t % 5 < 4.6; }; },
    underice: (g) => { const a = glow(g, 0x4ad8ff, 9, 0, 0.6, 0, 0.7); return (t) => { a.material.opacity = 0.35 + 0.35 * Math.sin(t * 1.4); a.position.x = Math.sin(t * 0.2) * 4; }; },
    redcoat: (g) => { person(g, 0xb3261c); glow(g, 0xff3020, 4, 0, 1.8, 0, 0.25); },
    window: (g) => { for (const x of [-0.55, 0.55]) solid(g, new THREE.PlaneGeometry(0.9, 1.2), 0xffcf6a, x, 2.2, 0); glow(g, 0xffb050, 5, 0, 2.2, 0, 0.5); return (t) => { g.visible = t % 11 < 9; }; },
    greens: (g) => { const l = [-2.2, 0, 2.2].map((x) => glow(g, 0x5cff8a, 2.2, x, 3)); return (t) => l.forEach((s, i) => { s.material.opacity = Math.floor(t * 2) % 4 === i ? 0.15 : 0.95; }); },
    pale: (g) => { person(g, 0xdfe8f5); g.scale.set(0.85, 1.7, 0.85); glow(g, 0xbcd4ff, 3, 0, 2.6, 0, 0.3); const body = g.children[0]; return (t) => { body.rotation.z = Math.sin(t * 0.8) * 0.045; }; },
    torch: (g) => { const a = glow(g, 0xffffff, 5, 0, 1.8); solid(g, new THREE.SphereGeometry(0.2, 8, 8), 0xffffff, 0, 1.8, 0); return (t) => { a.scale.setScalar(Math.sin(t * 5) > 0.3 ? 6 : 1.2); }; },
  };

  // Is there a line of sight from the windows to this point, or is a pine in the way?
  function visible(side, x, y, z) {
    const ex = side[0] * 2, ez = side[1] * 2, ey = FLOOR + 1.65, dx = x - ex, dz = z - ez, len2 = dx * dx + dz * dz;
    if (side[1] > 0 && Math.abs(x) < 9 && z < 30) return false;
    return !trees.some((t) => {
      const k = ((t.x - ex) * dx + (t.z - ez) * dz) / len2;
      if (k < 0.05 || k > 0.97) return false;
      return Math.hypot(t.x - ex - dx * k, t.z - ez - dz * k) < 1.5 * t.s && ey + (y - ey) * k < height(t.x, t.z) + 8.5 * t.s;
    });
  }

  let current = null, last = '';
  function clear() { if (current) scene.remove(current.group); current = null; }
  return {
    get current() { return current; },
    clear,
    // show a new sighting on one of the four sides
    spawn(sides) {
      clear();
      const names = Object.keys(KINDS).filter((k) => k !== last);
      let kind = names[Math.floor(Math.random() * names.length)];
      const side = kind === 'underice' ? sides.find((s) => s.key === 'north') : sides[Math.floor(Math.random() * sides.length)];
      last = kind;
      const [dx, dz] = side.dir;
      let best = null;
      for (let i = 0; i < 60; i++) {
        const r = kind === 'underice' ? 60 + Math.random() * 50 : 35 + Math.random() * 60, off = (Math.random() - 0.5) * r * 0.8;
        const x = dx * r + dz * off, z = dz * r + dx * off, ground = Math.max(height(x, z), -0.85);
        best = [x, ground, z];
        if (visible(side.dir, x, ground + 2, z)) break;
        if (i === 59) best = [x, ground + 11, z];                  // no clear gap: let it hang above the treetops
      }
      const group = new THREE.Group(); group.position.set(...best);
      const anim = KINDS[kind](group);
      group.lookAt(0, best[1], 0);
      scene.add(group);
      current = { kind, side, group, anim, age: 0, line: SIGHTING_LINES[kind], point: () => group.position.clone().add(new THREE.Vector3(0, group.children[0].position.y * group.scale.y, 0)) };
      return current;
    },
    update(dt, hidden) {
      if (!current) return;
      if (!hidden) current.age += dt;                // nothing slips away while a storm blinds you
      current.anim?.(current.age);
      if (hidden) current.group.visible = false; else if (!['eyes', 'window'].includes(current.kind)) current.group.visible = true;
    },
  };
}
