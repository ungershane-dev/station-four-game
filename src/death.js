// How a night ends badly: boots on the stairs, the hatch thrown open, and something coming up through it.
import * as THREE from 'three';
import { FLOOR } from './world.js';
import { figureMesh } from './figure.js';
import { sfx } from './audio.js';

const HATCH = { x: 1.5, z: 1.55, half: 0.475 };
const ease = (t) => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function buildDeath(scene, camera, player, tower) {
  const lid = tower.use.find((m) => m.userData.id === 'hatch');
  const home = lid.position.clone();
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  hole.position.set(HATCH.x, FLOOR + 0.11, HATCH.z); hole.visible = false; scene.add(hole);

  const thing = new THREE.Group();
  // weathered cloth with a cold rim of light, so it has shape in a dark room without costing a lamp
  const hide = new THREE.MeshBasicMaterial({ color: 0x2b2b34, vertexColors: true, fog: false });
  hide.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vP, vN, vV;\n' + s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vP = position; vN = normalize(normalMatrix * normal); vV = -mvPosition.xyz;');
    s.fragmentShader = 'varying vec3 vP, vN, vV;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      float weave = fract(sin(dot(floor(vP.xy * 150.0 + vP.z * 90.0), vec2(12.9898, 78.233))) * 43758.5453);
      float folds = sin(vP.x * 38.0 + sin(vP.y * 7.0) * 2.5) * sin(vP.y * 4.0 + vP.z * 20.0);
      outgoingLight *= 0.9 + weave * 0.2 + folds * 0.3;
      float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
      outgoingLight += vec3(0.09, 0.12, 0.19) * rim * step(0.012, diffuseColor.r);
      #include <opaque_fragment>`);
  };
  thing.add(figureMesh(hide, 2.45));
  const skin = new THREE.MeshBasicMaterial({ color: 0x4a4744, fog: false }), voidM = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }), bone = new THREE.MeshBasicMaterial({ color: 0x5e584c, fog: false });
  const part = (geo, material, x, y, z, parent = thing) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent.add(m); return m; };
  const hands = [-1, 1].map((side) => {             // fingers far too long
    const hand = new THREE.Group(); hand.position.set(side * 0.385, 0.76, 0.095); thing.add(hand);
    for (let i = 0; i < 4; i++) {
      const f = part(new THREE.CylinderGeometry(0.011, 0.004, 0.34 - Math.abs(i - 1.5) * 0.045, 6).translate(0, -0.16, 0), skin, (i - 1.5) * 0.03, 0, 0, hand);
      f.rotation.set(-0.15 - i * 0.03, 0, (i - 1.5) * 0.12);
    }
    return hand;
  });
  const mouth = part(new THREE.SphereGeometry(0.06, 14, 10), voidM, 0.01, 2.09, 0.212); mouth.scale.set(0.75, 0.2, 0.5);
  const teeth = new THREE.Group(); teeth.position.set(0.01, 2.09, 0.245); thing.add(teeth); teeth.visible = false;
  for (let i = 0; i < 7; i++) for (const up of [1, -1]) part(new THREE.ConeGeometry(0.0055, 0.03 + (i * 7 % 3) * 0.008, 4).rotateZ(up > 0 ? Math.PI : 0), bone, (i - 3) * 0.011, up * (0.062 - Math.abs(i - 3) * 0.006), -Math.abs(i - 3) * 0.004, teeth);
  const gape = (k) => { mouth.scale.set(0.75 + k * 0.2, 0.2 + k * 1.25, 0.5); teeth.visible = k > 0.35; teeth.scale.y = k; hands.forEach((h, i) => { h.rotation.x = -k * 1.1; h.position.z = 0.095 + k * 0.16; h.position.y = 0.76 + k * 0.3; }); };
  for (const x of [-0.05, 0.055]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff2cc, fog: false })); e.position.set(x, 2.23, 0.235); thing.add(e); }
  thing.rotation.order = 'YXZ';              // so tilting the head never flips the turn
  thing.visible = false; scene.add(thing);

  let run = null;
  const at = (time, fn) => ({ time, fn, done: false });
  function open(angle) {                            // swing the lid up on its far edge
    lid.position.set(home.x, home.y + Math.sin(angle) * HATCH.half, home.z + HATCH.half - Math.cos(angle) * HATCH.half);
    lid.rotation.x = angle; hole.visible = angle > 0.05;
  }
  const black = (on) => { document.getElementById('fade').style.opacity = on ? 1 : 0; };

  return {
    get active() { return !!run; },
    get state() { return { t: run?.t, visible: thing.visible, at: thing.position.toArray().map((v) => +v.toFixed(2)) }; },
    // kind: 'hatch' (it comes for you) or 'cold' (you simply do not get up)
    start(kind, done) {
      const indoors = player.up;
      run = { kind, done, t: 0, indoors, pitch: player.pitch, eye: camera.position.clone() };
      if (kind === 'cold') { sfx.shiver(); return; }
      if (indoors) {
        sfx.footfalls(5, 0.5, 0.62);                // the last flight, loud and quick
        run.cues = [at(3.2, () => { sfx.rattle(); sfx.knock(1); }), at(4.3, () => { sfx.thunder(); sfx.shutter(); thing.visible = true; }), at(5.2, () => sfx.breath()), at(6.85, () => { sfx.sting(); sfx.shriek(); })];
      } else {
        run.cues = [at(0.1, () => sfx.footfalls(3, 0.6, 0.4)), at(1.3, () => { sfx.sting(); sfx.shriek(); })];
        run.t = 0; thing.visible = true;
      }
    },
    reset() {
      run = null; gape(0); thing.visible = false; open(0); lid.position.copy(home); black(false);
    },
    // runs after the normal camera placement, so it has the last word
    update(dt) {
      if (!run || run.over) return;
      const t = (run.t += dt);
      for (const c of run.cues ?? []) if (!c.done && t >= c.time) { c.done = true; c.fn(); }
      const finish = () => { run.over = true; black(true); setTimeout(() => run?.done(), 900); };

      if (run.kind === 'cold') {                    // knees, then the floor
        const k = ease(t / 3);
        camera.position.y -= k * 1.35;
        camera.rotation.set(player.pitch * (1 - k) - 0.1 * k, player.yaw, k * 1.15);
        if (t > 3.6) finish();
        return;
      }
      const eye = camera.position;
      let face, rise;
      if (run.indoors) {
        if (t < 4.3) {                              // still yours to look around; the lid jumps in its frame
          if (t > 3.2) open(Math.max(0, Math.sin(t * 40)) * 0.07);
          return;
        }
        // step back off the hatch if standing on it
        const back = ease((t - 4.3) / 0.6);
        if (Math.hypot(eye.x - HATCH.x, eye.z - HATCH.z) < 1.5 || run.moved) { run.moved = true; eye.lerp(new THREE.Vector3(-0.2, FLOOR + 1.65, 0.2), back); }
        open(ease((t - 4.3) / 0.3) * 1.9);
        rise = ease((t - 4.9) / 1.6);
        thing.position.set(HATCH.x, FLOOR - 2.6 + rise * 2.62, HATCH.z);
        const lunge = ease((t - 6.9) / 0.28);
        if (lunge > 0) {
          const to = new THREE.Vector3(eye.x - HATCH.x, 0, eye.z - HATCH.z); const d = to.length(); to.normalize();
          thing.position.addScaledVector(to, Math.max(0, d - 0.6) * lunge);
          thing.position.y -= (2.02 + FLOOR - eye.y) * lunge;
        }
        thing.lookAt(eye.x, thing.position.y, eye.z);
        gape(ease((t - 6.7) / 0.35));
        thing.rotation.z = Math.sin(t * 1.7) * 0.03 + ease((t - 6.3) / 0.4) * 0.12;      // the head tips, considering you
      } else {                                      // caught in the open: it is simply there, then on you
        const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), d = 4 - ease((t - 1.3) / 0.3) * 3.35;
        thing.position.set(eye.x + dir.x * d, eye.y - 2.0, eye.z + dir.z * d);
        thing.lookAt(eye.x, thing.position.y, eye.z);
      }
      if (!run.indoors) gape(ease((t - 1.3) / 0.3));
      // the head is pulled round to meet it, wherever the tilt has put its face
      thing.updateMatrixWorld();
      face = thing.localToWorld(new THREE.Vector3(0, 2.2, 0.15));
      if (run.indoors) face.y = Math.max(face.y, FLOOR + 0.3);      // look at the hatch while it is still below
      const turn = run.indoors ? ease((t - 4.3) / 0.7) : 1;
      const dx = face.x - eye.x, dy = face.y - eye.y, dz = face.z - eye.z;
      const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const spin = Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw));
      const shake = t > (run.indoors ? 6.9 : 1.4) ? 0.035 : t < 5 && run.indoors ? 0.012 : 0;
      camera.rotation.set(player.pitch + (pitch - player.pitch) * turn + (Math.random() - 0.5) * shake, player.yaw + spin * turn + (Math.random() - 0.5) * shake, 0);
      if (t > (run.indoors ? 7.45 : 1.85)) finish();
    },
  };
}
