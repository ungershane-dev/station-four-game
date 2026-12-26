// Every texture is painted onto a canvas at load, so the game ships without image files.
import * as THREE from 'three';
import { PHOTO } from './assets.js';

let seed = 20;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// periodic value noise, so textures tile without seams
function noiseField(size, cells, octaves = 4) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++, amp *= 0.55, cells *= 2) {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * cells, fy = y / size * cells, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      let u = fx - x0, v = fy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
      out[y * size + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
    }
    total += amp;
  }
  return out.map((v) => v / total);
}
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texture(c, { srgb = true, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function fill(c, fn) {
  const x = c.getContext('2d'), img = x.createImageData(c.width, c.height), d = img.data;
  for (let j = 0, i = 0; j < c.height; j++) for (let k = 0; k < c.width; k++, i += 4) { const [r, g, b] = fn(k, j, j * c.width + k); d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
  x.putImageData(img, 0, 0); return x;
}
function normalMap(height, size, strength, repeat) {
  const c = canvas(size), at = (x, y) => height[((y + size) % size) * size + (x + size) % size];
  fill(c, (x, y) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1);
    return [(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  });
  return texture(c, { srgb: false, repeat });
}

function planks() {
  const S = 512, P = 64, h = new Float32Array(S * S), grain = noiseField(S, 4, 5), fine = noiseField(S, 64, 2);
  const tone = Array.from({ length: S / P }, () => ({ k: 0.75 + rnd() * 0.45, joint: rnd() * S, off: rnd() * 50 }));
  const c = canvas(S);
  fill(c, (x, y, i) => {
    const t = tone[y / P | 0];
    const rings = Math.pow(Math.abs(Math.sin((y + grain[i] * 90 + grain[((y * 7) % S) * S + x] * 30 + t.off) * 0.42)), 0.35);
    const gap = y % P < 3 || Math.abs(x - t.joint) < 2 ? 0.3 : 1;
    const v = t.k * gap * (0.72 + rings * 0.28) * (0.85 + fine[((y * 9) % S) * S + x] * 0.3);
    h[i] = gap * (0.8 + rings * 0.12 + fine[i] * 0.08);
    return [158 * v, 116 * v, 84 * v];
  });
  return { map: texture(c), normalMap: normalMap(h, S, 3.5) };
}
function mottled(base, spread, cells, strength) {
  const S = 256, n = noiseField(S, cells, 5), c = canvas(S);
  fill(c, (x, y, i) => base.map((v) => v * (1 - spread / 2 + n[i] * spread)));
  return { map: texture(c), normalMap: normalMap(n, S, strength) };
}
function weave() {
  const S = 256, n = noiseField(S, 32, 3), h = new Float32Array(S * S), c = canvas(S);
  fill(c, (x, y, i) => { h[i] = ((x % 6 < 3) !== (y % 6 < 3) ? 0.8 : 0.45) + n[i] * 0.4; const v = 170 + h[i] * 85; return [v, v, v]; });
  return { map: texture(c), normalMap: normalMap(h, S, 1.6) };
}
function ice() {                       // black ice under wind-scoured snow, crazed with white cracks
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#6d8598'; x.fillRect(0, 0, S, S);
  const soft = (px, py, r, color) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  for (let i = 0; i < 70; i++) soft(Math.random() * S, Math.random() * S, 40 + Math.random() * 130, 'rgba(24,46,66,0.4)');
  const crack = (px, py, a, len, w) => {
    x.strokeStyle = `rgba(200,225,240,${0.18 + w * 0.14})`; x.lineWidth = w; x.beginPath(); x.moveTo(px, py);
    for (let d = 0; d < len; d += 14) { a += (Math.random() - 0.5) * 0.7; px += Math.cos(a) * 14; py += Math.sin(a) * 14; x.lineTo(px, py); if (w > 0.8 && Math.random() < 0.06) { x.stroke(); crack(px, py, a + (Math.random() - 0.5) * 2.4, len * 0.4, w * 0.55); x.beginPath(); x.moveTo(px, py); x.lineWidth = w; } }
    x.stroke();
  };
  for (let i = 0; i < 16; i++) crack(Math.random() * S, Math.random() * S, Math.random() * 6.28, 180 + Math.random() * 320, 1 + Math.random() * 1.6);
  for (let i = 0; i < 320; i++) {                         // snow drifted across in streaks
    x.save(); x.translate(Math.random() * S, Math.random() * S); x.rotate(0.35); x.scale(3.2, 1); soft(0, 0, 8 + Math.random() * 30, 'rgba(226,236,248,0.5)'); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(5, 5);
  return t;
}

// A snow-laden pine bough on the left three quarters, trunk bark on the right quarter.
function bough() {
  const c = canvas(512, 256), x = c.getContext('2d');
  const needle = (px, py, a, len, color, w) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke(); };
  const twig = (px, py, a, len) => {
    needle(px, py, a, len, '#2a1d14', 4);
    for (let s = 0; s < len; s += 2.4) {
      const bx = px + Math.cos(a) * s, by = py + Math.sin(a) * s;
      for (const side of [-1, 1]) needle(bx, by, a + side * (0.7 + rnd() * 0.5), 13 + rnd() * 17, `hsl(${150 + rnd() * 30} ${22 + rnd() * 16}% ${10 + rnd() * 15}%)`, 2.6);
    }
  };
  twig(4, 128, 0, 350);
  for (let i = 0; i < 9; i++) { const s = 20 + i * 34; for (const side of [-1, 1]) twig(s, 128, side * (0.75 + rnd() * 0.25), (105 - i * 8) * (0.8 + rnd() * 0.35)); }
  for (let i = 0; i < 240; i++) {                               // settled snow
    const s = rnd() * 340, spread = (1 - s / 380) * 66, py = 128 + (rnd() - 0.5) * spread * 1.3;
    x.fillStyle = `rgba(${212 + rnd() * 30},${225 + rnd() * 25},245,${0.45 + rnd() * 0.5})`;
    x.beginPath(); x.ellipse(s + 8, py, 3 + rnd() * 10, 2 + rnd() * 4.5, rnd() - 0.5, 0, 7); x.fill();
  }
  x.fillStyle = '#35281f'; x.fillRect(384, 0, 128, 256);
  if (PHOTO.pine_bark) x.drawImage(PHOTO.pine_bark.map.image, 384, 0, 128, 256);
  else for (let i = 0; i < 420; i++) { x.fillStyle = rnd() < 0.5 ? '#1c140f' : '#554338'; x.fillRect(386 + rnd() * 120, rnd() * 256, 2 + rnd() * 5, 8 + rnd() * 26); }
  const t = texture(PHOTO.fir ? scannedBough(c) : c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

// Same layout at twice the size, with the scanned fir branch and snow resting on its needles.
function scannedBough(painted) {
  const c = canvas(1024, 512), x = c.getContext('2d'), branch = canvas(768, 512), b = branch.getContext('2d');
  b.filter = 'brightness(0.62) saturate(0.8)';
  b.drawImage(PHOTO.fir.image, 0, 0, 768, 600);                      // its joint sits high in the picture; this centres it
  b.filter = 'none'; b.globalCompositeOperation = 'source-atop';      // snow only lands where there are needles
  for (let i = 0; i < 520; i++) {                           // fine crusted clumps, not flat blobs
    const px = rnd() * 720, py = 256 + (rnd() - 0.5) * 400 * (1 - px / 1100);
    for (let k = 0; k < 14; k++) {
      b.fillStyle = `rgba(${196 + rnd() * 44},${210 + rnd() * 38},${232 + rnd() * 20},${0.3 + rnd() * 0.45})`;
      b.beginPath(); b.arc(px + (rnd() - 0.5) * 26, py + (rnd() - 0.5) * 11, 1 + rnd() * 3.2, 0, 7); b.fill();
    }
  }
  x.drawImage(branch, 0, 0);
  x.drawImage(painted, 384, 0, 128, 256, 768, 0, 256, 512);          // trunk bark stays on the right quarter
  return c;
}

function tuft() {
  const c = canvas(128), x = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const bx = 64 + (rnd() - 0.5) * 34, tx = bx + (rnd() - 0.5) * 90, ty = 20 + rnd() * 75;
    x.strokeStyle = `hsl(${34 + rnd() * 12} ${25 + rnd() * 20}% ${22 + rnd() * 28}%)`; x.lineWidth = 1.2 + rnd() * 1.8;
    x.beginPath(); x.moveTo(bx, 128); x.quadraticCurveTo(bx, (128 + ty) / 2, tx, ty); x.stroke();
  }
  return texture(c);
}

function soft(inner, outer) {
  const c = canvas(128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 63);
  g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return texture(c);
}

export function label(text, bg, fg = '#eee3c8', w = 256, h = 128) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center';
  const lines = text.split('\n');
  lines.forEach((l, i) => { x.font = `bold ${i ? h * 0.18 : h * 0.27}px Georgia`; x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * h * 0.3 + h * 0.08); });
  return texture(c);
}

export const TEX = {
  planks: planks(),
  iron: mottled([120, 116, 112], 0.8, 16, 2.5),
  rock: mottled([125, 134, 148], 0.9, 6, 9),
  snow: mottled([255, 255, 255], 0.06, 5, 7),
  weave: weave(),
  ice: ice(),
  bough: bough(),
  tuft: tuft(),
  shadow: soft('rgba(0,0,0,.75)', 'rgba(0,0,0,0)'),
  glow: soft('rgba(255,190,90,1)', 'rgba(255,90,0,0)'),
};

// photographed surfaces replace the painted ones where they loaded
TEX.timber = TEX.planks; TEX.bark = TEX.planks;
for (const [kind, id] of [['planks', 'weathered_brown_planks'], ['timber', 'old_planks_02'], ['bark', 'pine_bark'], ['iron', 'rusty_metal_02'], ['rock', 'rock_face_03']]) if (PHOTO[id]) TEX[kind] = PHOTO[id];
if (PHOTO.snow_02) TEX.snow = { map: TEX.snow.map, normalMap: PHOTO.snow_02.normalMap };
if (PHOTO.poly_wool_herringbone) TEX.weave = { map: TEX.weave.map, normalMap: PHOTO.poly_wool_herringbone.normalMap, roughnessMap: PHOTO.poly_wool_herringbone.roughnessMap };
