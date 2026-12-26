// Cloth for the cab: a braided rug, a plaid wool blanket with folds, and a slept-on pillow.
import * as THREE from 'three';

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvas(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const fibres = (x, s, n) => { for (let i = 0; i < n; i++) { x.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * 0.16})` : `rgba(255,240,220,${rnd() * 0.1})`; x.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 2); } };

export function braidedRug(radius) {
  const colors = ['#6e3029', '#7a3a30', '#8f7248', '#2e4049', '#57302a', '#6b5a43'];
  const paint = (bump) => (x, s) => {
    x.fillStyle = bump ? '#333' : '#3a1d19'; x.fillRect(0, 0, s, s);
    const mid = s / 2, cord = 20;
    for (let r = 8, ring = 0; r < mid - 6; r += cord, ring++) {
      const base = colors[[0, 1, 0, 2, 4, 0, 3, 5, 1][ring % 9]], n = Math.max(6, Math.round(r * 6.283 / 17));
      for (let i = 0; i < n; i++) {                       // each stitch is one slanted twist of the braid
        const a = i / n * 6.283 + ring * 0.37;
        x.save(); x.translate(mid + Math.cos(a) * r, mid + Math.sin(a) * r); x.rotate(a + 1.05);
        const g = x.createRadialGradient(0, 0, 1, 0, 0, 13);
        g.addColorStop(0, bump ? '#fff' : base); g.addColorStop(1, bump ? '#444' : '#2a1512');
        x.fillStyle = g; x.globalAlpha = 0.86 + rnd() * 0.14; x.beginPath(); x.ellipse(0, 0, 12, 7.5, 0, 0, 7); x.fill(); x.restore();
      }
    }
    if (!bump) fibres(x, s, 26000);
  };
  const map = canvas(1024, paint(false)); map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map, bumpMap: canvas(1024, paint(true)), bumpScale: 2.2, roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}

function plaid() {
  const map = canvas(512, (x, s) => {
    x.fillStyle = '#7d2a24'; x.fillRect(0, 0, s, s);
    for (const [at, w, c] of [[30, 56, 'rgba(25,18,22,.5)'], [112, 8, 'rgba(214,190,140,.6)'], [190, 26, 'rgba(30,55,48,.55)']])
      for (const o of [0, 256]) { x.fillStyle = c; x.fillRect(at + o, 0, w, s); x.fillRect(0, at + o, s, w); }
    fibres(x, s, 22000);
  });
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// A blanket lying on a mattress `top` wide, hanging down both sides.
export function blanket(top, length, normalMap) {
  const wide = top + 0.34, geo = new THREE.PlaneGeometry(wide, length, 48, 64).rotateX(-Math.PI / 2), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = 0; const z = p.getZ(i);
    const over = Math.abs(x) - top / 2;
    const fold = Math.sin(z * 17 + Math.sin(x * 9) * 1.6) * 0.008 + Math.sin(x * 23 + z * 7) * 0.006 + Math.sin((x + z) * 6.5) * 0.009;
    if (over > 0) { x = Math.sign(x) * (top / 2 + 0.018 + Math.sin(z * 21) * 0.012 * Math.min(1, over * 9)); y = -over; } else y = Math.min(0.012, -over) ;
    p.setXYZ(i, x, y + fold, z);
    uv.setXY(i, uv.getX(i) * wide / 0.6, uv.getY(i) * length / 0.6);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: plaid(), normalMap, roughness: 1, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function pillow(material) {
  const geo = new THREE.SphereGeometry(1, 48, 32), p = geo.attributes.position;
  const puff = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
  for (let i = 0; i < p.count; i++) {
    const x = puff(p.getX(i)), y = p.getY(i), z = puff(p.getZ(i));
    const pinch = 1 - 0.55 * Math.pow(Math.max(Math.abs(x), Math.abs(z)), 4);
    const dent = y > 0 ? 0.4 * Math.exp(-(x * x * 5 + z * z * 7)) : 0;
    p.setXYZ(i, x * 0.33, y * 0.085 * pinch - dent * 0.085 + Math.sin(x * 9 + z * 6) * 0.004, z * 0.2);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
