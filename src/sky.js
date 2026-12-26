import * as THREE from 'three';
import { PHOTO } from './assets.js';

// Painted sky, lights, fog and snowfall. `time` runs 0 (dawn) .. 1 (dusk) .. 2 (next dawn).
const KEYS = [
  // t,   top,      horizon,  fog,      sunColor, sun, hemi, stars
  [0.00, 0x2c3d63, 0xe8a98a, 0xa4909c, 0xffb48a, 1.2, 0.9, 0.0],
  [0.25, 0x3f6ea5, 0xc9dcea, 0xaec3d8, 0xfff0dc, 2.4, 1.2, 0.0],
  [0.75, 0x3a5c92, 0xd9d3d0, 0xa9b7cc, 0xffe2bd, 2.0, 1.1, 0.0],
  [0.97, 0x24264c, 0xf0814a, 0x8a667a, 0xff8a4a, 1.3, 0.8, 0.1],
  [1.15, 0x070d22, 0x2b3f66, 0x1b2a46, 0x9db8ee, 0.55, 0.55, 1.0],
  [1.85, 0x060a1c, 0x22345a, 0x172440, 0x9db8ee, 0.55, 0.5, 1.0],
  [2.00, 0x2c3d63, 0xe8a98a, 0xa4909c, 0xffb48a, 1.2, 0.9, 0.0],
];

// mean brightness of the upper half of an HDR photograph
function averageSky(t) {
  const { data, width, height } = t.image, half = t.type === THREE.HalfFloatType;
  let sum = 0, n = 0;
  for (let y = 0; y < height / 2; y += 8) for (let x = 0; x < width; x += 8, n++) {
    const i = (y * width + x) * 4, v = (k) => half ? THREE.DataUtils.fromHalfFloat(data[i + k]) : data[i + k];
    sum += Math.min(8, 0.299 * v(0) + 0.587 * v(1) + 0.114 * v(2));
  }
  return sum / n || 1;
}

export function buildSky(scene) {
  const u = {
    top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 }, storm: { value: 0 },
    photo: { value: PHOTO.sky ?? null }, photoGain: { value: 1 }, photoAmount: { value: 0 },
  };
  if (PHOTO.sky) u.photoGain.value = 0.5 / averageSky(PHOTO.sky);   // match the brightness of the painted sky
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 top, horizon, sunDir, sunColor; uniform float stars, time, storm, photoGain, photoAmount; uniform sampler2D photo; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.1; a*=0.5; } return s; }
      void main(){
        vec3 v = normalize(d);
        vec3 col = mix(horizon, top, pow(clamp(v.y,0.0,1.0), 0.5));
        vec2 uv = v.xz / (v.y + 0.18);
        float cl = smoothstep(0.45, 0.85, fbm(uv * 1.3 + vec2(time * 0.008, 0.0))) * smoothstep(0.0, 0.2, v.y);
        col = mix(col, mix(horizon, sunColor, 0.35) * (1.05 - stars * 0.45), cl * 0.6);
        float s = max(dot(v, sunDir), 0.0);
        col += sunColor * (pow(s, 1400.0) * 2.5 + pow(s, 14.0) * 0.22) * (1.0 - storm);
        vec2 g = floor(v.xz / (v.y + 0.35) * 260.0);
        col += vec3(step(0.9965, h(g))) * stars * (0.4 + 0.6 * h(g + 3.0)) * (1.0 - cl) * step(0.02, v.y);
        if (photoAmount > 0.0) {      // the photographed clouds by day; its horizon is skipped so no real trees show
          vec2 p = vec2(atan(v.z, v.x) / 6.2832 + 0.5, 0.545 + asin(clamp(v.y, 0.0, 1.0)) / 3.1416 * 0.9);
          vec3 shot = texture2D(photo, p).rgb * photoGain;
          vec3 tint = mix(horizon, top, 0.35);
          shot *= mix(vec3(1.0), tint / max(dot(tint, vec3(0.299, 0.587, 0.114)), 0.001), 0.45);
          col = mix(col, shot + sunColor * pow(s, 14.0) * 0.12, photoAmount * smoothstep(0.0, 0.14, v.y));
        }
        float slot = floor(time / 23.0), age = fract(time / 23.0) * 23.0;          // now and then, a falling star
        if (stars > 0.5 && age < 1.1) {
          vec3 from = normalize(vec3(h(vec2(slot, 1.0)) - 0.5, 0.45 + h(vec2(slot, 2.0)) * 0.3, h(vec2(slot, 3.0)) - 0.5));
          vec3 way = normalize(cross(from, vec3(h(vec2(slot, 4.0)) - 0.5, 1.0, 0.2)));
          float along = clamp(dot(v - from, way), age * 0.35 - 0.12, age * 0.35);
          float tail = smoothstep(age * 0.35 - 0.12, age * 0.35, along);
          col += vec3(0.8, 0.9, 1.0) * smoothstep(0.0022, 0.0, length(v - from - way * along)) * tail * (1.0 - age / 1.1) * (1.0 - storm) * 1.6;
        }
        float a = smoothstep(0.12, 0.5, v.y) * smoothstep(0.75, 0.35, v.y);
        float band = fbm(normalize(v.xz + 1e-5) * 5.0 + vec2(time * 0.04, v.y * 3.0 - time * 0.02));    // sampled round a circle, so no seam
        col += vec3(0.05, 0.32, 0.22) * a * smoothstep(0.5, 0.9, band) * stars * (1.0 - storm);
        col = mix(col, mix(horizon * 0.8, vec3(0.05, 0.07, 0.11), stars), storm * 0.9);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -2;
  scene.add(dome);

  const hemi = new THREE.HemisphereLight(0xbdd2f0, 0x4a5066, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.FogExp2(0x8899aa, 0.006);

  // snowfall in a box that follows the viewer
  const N = 16000, pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = Math.random() * 60;
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const su = { time: { value: 0 }, wind: { value: 0 }, center: { value: new THREE.Vector3() }, amount: { value: 0.3 }, shelter: { value: 0 } };
  const snow = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: su,
    vertexShader: `
      uniform float time, wind, amount, shelter; uniform vec3 center; varying float a;
      void main(){
        float id = fract(position.x * 7.13 + position.z * 3.7);
        vec3 p = position;
        p.y -= time * (1.2 + id + wind * 2.0);
        p.x += time * wind * 14.0 + sin(time * 0.7 + position.y) * 0.6;
        p = mod(p - center + 30.0, 60.0) - 30.0 + center;
        a = step(id, amount);
        if (shelter > 0.5 && abs(p.x) < 2.8 && abs(p.z) < 2.8 && p.y < 15.0) a = 0.0;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = (2.0 + id * 2.5) * (14.0 + wind * 16.0) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - 0.5); if (a < 0.5 || d > 0.5) discard; gl_FragColor = vec4(0.9,0.93,1.0, (0.5 - d) * 1.5); }',
  }));
  snow.frustumCulled = false;
  scene.add(snow);

  const a = new THREE.Color(), b = new THREE.Color();
  const lerpKey = (i, j, k, target) => target.set(KEYS[i][k]).lerp(b.set(KEYS[j][k]), a.r);
  let flash = 0;
  const clouded = new THREE.Color(0xcbd2dc), baseHemi = hemi.color.clone();
  const snowBounce = new THREE.Color(0x9aa6bd), baseGround = hemi.groundColor.clone();
  function update({ time, elapsed, storm, wind, viewer, mountains, shelter }) {
    let i = 0;
    while (i < KEYS.length - 2 && time > KEYS[i + 1][0]) i++;
    const j = i + 1;
    const f = THREE.MathUtils.clamp((time - KEYS[i][0]) / (KEYS[j][0] - KEYS[i][0]), 0, 1);
    a.setRGB(f, 0, 0);
    lerpKey(i, j, 1, u.top.value); lerpKey(i, j, 2, u.horizon.value); lerpKey(i, j, 3, scene.fog.color); lerpKey(i, j, 4, sun.color);
    const mixN = (k) => KEYS[i][k] + (KEYS[j][k] - KEYS[i][k]) * f;
    u.stars.value = mixN(7); u.time.value = elapsed; u.storm.value = storm;
    u.photoAmount.value = PHOTO.sky ? THREE.MathUtils.smoothstep(time, 0.02, 0.2) * (1 - THREE.MathUtils.smoothstep(time, 0.8, 0.99)) : 0;
    sun.intensity = mixN(5) * (1 - storm * 0.85);
    hemi.intensity = mixN(6) * (1 - storm * 0.35) + flash * 5;
    hemi.groundColor.copy(baseGround).lerp(snowBounce, u.photoAmount.value);      // by day, snow throws light back up under things
    hemi.color.copy(baseHemi).lerp(clouded, u.photoAmount.value * 0.6);      // the overcast sky lights the ground its own colour
    flash = Math.max(0, flash - 0.09);
    scene.fog.color.lerp(b.set(u.stars.value > 0.5 ? 0x333d52 : 0x8d99ab), storm * 0.85);
    scene.fog.density = 0.0055 + storm * 0.05 + u.stars.value * 0.002;
    // sun by day, moon by night
    const night = time > 1.05 && time < 1.95;
    const phase = night ? (time - 1.05) / 0.9 : THREE.MathUtils.clamp(time, 0.02, 1);
    const az = -1.9 + phase * 3.8, el = 0.12 + Math.sin(phase * Math.PI) * (night ? 0.5 : 0.55);
    u.sunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    u.sunColor.value.copy(sun.color);
    sun.position.copy(viewer).addScaledVector(u.sunDir.value, 200);
    sun.target.position.copy(viewer);
    mountains.sunDir.value.copy(u.sunDir.value);
    mountains.sunColor.value.copy(sun.color).multiplyScalar(sun.intensity * 0.5);
    mountains.ambient.value.copy(u.top.value).lerp(u.horizon.value, 0.5).multiplyScalar(hemi.intensity * 0.9);
    mountains.haze.value.copy(u.horizon.value).lerp(scene.fog.color, 0.5 + storm * 0.5);
    dome.position.copy(viewer);
    su.time.value = elapsed; su.center.value.copy(viewer); su.wind.value = storm * 0.9 + wind * 0.05;
    su.amount.value = 0.1 + storm * 0.9; su.shelter.value = shelter ? 1 : 0;
  }
  return { update, flash: (v = 1) => { flash = v; } };
}
