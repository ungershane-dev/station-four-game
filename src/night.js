// Seen from the ground: the lit cab glowing in the dark, and tracks that were not there yesterday.
import * as THREE from 'three';
import { FLOOR, SPOTS, height } from './world.js';
import { TEX } from './textures.js';
import { printTexture } from './snow.js';

export function buildNight(scene) {
  // warm light in the windows and spilled on the snow (painted, so it costs no real lamp)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffa64a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const windows = new THREE.Group(); scene.add(windows);
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2;
    for (const off of [-1.83, 0, 1.83]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 1.28), glowMat);
      pane.position.set(Math.sin(a) * 2.84 + Math.cos(a) * off, FLOOR + 1.66, Math.cos(a) * 2.84 - Math.sin(a) * off); pane.rotation.y = a; windows.add(pane);
    }
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xff9a40, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(0, FLOOR + 1.7, 0); halo.scale.set(16, 10, 1); scene.add(halo);
  const pool = new THREE.PlaneGeometry(36, 36, 36, 36).rotateX(-Math.PI / 2);
  const p = pool.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) + 0.12);
  const spill = new THREE.Mesh(pool, new THREE.MeshBasicMaterial({ map: TEX.glow, color: 0xff8a35, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(spill);

  // something walks in from the trees. Each night it comes closer; in the morning you find where it stood.
  const paths = [
    [[30, -22], [21, -10], [13, -3], [10, 1]],
    [[-26, -18], [-15, -8], [-7, -2], [-6, 4], [-4, 7]],
    [[14, 30], [8, 20], [1, 13], [-2, 9], [-2.6, 6.4]],
  ];
  const prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.66).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: printTexture(), transparent: true, opacity: 0.85, depthWrite: false }), 400);
  const dummy = new THREE.Object3D(), ends = [];
  let n = 0;
  for (const path of paths) {
    let step = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let d = 0; d < len; d += 1.25, step++) {                // a stride much longer than yours
        const s = step % 2 ? 0.2 : -0.2, x = ax + dx * d - dz * s, z = az + dz * d + dx * s;
        dummy.position.set(x, height(x, z) + 0.05, z); dummy.rotation.set(0, Math.atan2(dx, dz) + Math.PI, 0); dummy.updateMatrix(); prints.setMatrixAt(n++, dummy.matrix);
      }
    }
    ends.push(n);
  }
  prints.frustumCulled = false; prints.count = 0; scene.add(prints);

  // each trail camera winks a small red light after dark, so you can find the far ones
  const winks = Object.values(SPOTS).map((s) => {
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xff3020, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    dot.position.set(s.pos[0], height(...s.pos) + 1.9, s.pos[1]); dot.scale.setScalar(0.45); scene.add(dot); return dot;
  });

  return {
    update({ outdoors, night, lamp, stove, storm, day, time = 0 }) {
      winks.forEach((w, i) => { w.visible = outdoors && night; w.material.opacity = (time + i * 0.7) % 3.1 < 0.25 ? 1 : 0; });
      const lit = night ? Math.max(lamp ? 1 : 0, stove * 0.35) * (1 - storm * 0.5) : 0;
      windows.visible = halo.visible = spill.visible = outdoors && lit > 0.02;
      glowMat.opacity = lit * 0.55; halo.material.opacity = lit * 0.22; spill.material.opacity = lit * 0.2;
      prints.count = day >= 2 ? ends[Math.min(day - 2, ends.length - 1)] : 0;
    },
  };
}
