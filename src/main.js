import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildWorld, height, lakeDist, uniforms, FLOOR } from './world.js';
import { buildSky } from './sky.js';
import { buildTower } from './tower.js';
import { buildCameraSpots } from './cameras.js';
import { initAudio, ambience, sfx } from './audio.js';
import { createGame } from './game.js';
import { buildWoodlot } from './woodlot.js';
import { buildSightings } from './sightings.js';
import { buildGlass } from './glass.js';
import { buildDeath } from './death.js';
import { scoreUpdate, toggleMusic } from './score.js';
import { buildAtmosphere } from './atmosphere.js';
import { buildCabin, buildTimekeeping } from './cabin.js';
import { buildNight } from './night.js';
import { buildLandmarks } from './landmarks.js';
import { buildSnow, printTexture } from './snow.js';

const $ = (id) => document.getElementById(id);
const debug = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('debug');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// Resolution is the biggest cost, so never draw more than about 1.6 million pixels, and scale down further if frames run long.
const PIXELS = 1.6e6;
let scale = 1;
const pixelRatio = () => Math.min(devicePixelRatio, 1.25, Math.sqrt(PIXELS / (innerWidth * innerHeight))) * scale;
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;       // the sun barely moves, so shadows refresh a few times a second
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.domElement.className = 'view';
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 1600);
camera.rotation.order = 'YXZ';
const world = buildWorld(scene);
const sky = buildSky(scene);
const tower = buildTower(scene);
const cams = buildCameraSpots(scene);
const woodlot = buildWoodlot(scene, camera, world.trees);
const sightings = buildSightings(scene, world.trees);
const glazing = buildGlass(scene, tower);
const cabin = buildCabin(scene);
const timekeeping = buildTimekeeping(scene);
const beforeLights = scene.children.length;
const lights = buildNight(scene);
scene.children.slice(beforeLights).forEach((o) => { o.userData.weather = true; });     // kept out of camera photographs
const landmarks = buildLandmarks(scene, world.trees);
const beforeAir = scene.children.length;
const air = buildAtmosphere(scene);
scene.children.slice(beforeAir).forEach((o) => { o.userData.weather = true; });
buildSnow(scene);

const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
const composer = new EffectComposer(renderer, target);
composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.5, 0.86);
const bloomSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSize(Math.ceil(w / 2), Math.ceil(h / 2));   // glow is blurry anyway
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, dread: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, dread; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5; float r = dot(d, d);
      vec2 ca = d * r * (0.006 + dread * 0.025);
      vec3 c = vec3(texture2D(tDiffuse, vUv + ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ca).b);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, vec3(l), 0.2 + dread * 0.45);                                  // muted colour
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.2);                                 // deeper shadows, rolled highlights
      c *= mix(vec3(0.90, 0.99, 1.10), vec3(1.07, 1.0, 0.91), smoothstep(0.18, 0.75, l));  // blue shadows, warm light
      c = c * 0.965 + vec3(0.012, 0.016, 0.026);                                 // lifted, cold blacks
      c *= 1.0 - r * (0.65 + dread * 1.1);
      c += (fract(sin(dot(vUv * (time + 1.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (0.004 + dread * 0.03);          // barely there until things turn bad
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(grade);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  applyScale();
});
function applyScale() { renderer.setPixelRatio(pixelRatio()); composer.setPixelRatio(pixelRatio()); }

// ---------- input and movement ----------
const keys = new Set();
const player = { x: 0, z: 0.8, yaw: 0, pitch: -0.05, up: true, bob: 0, zoom: false };
let running = false, started = false;
const death = buildDeath(scene, camera, player, tower);

const lock = () => { if (!debug) renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); };
const game = createGame({ scene, renderer, camera, world, sky, tower, cams, player, world, woodlot, sightings, death, lock });

function begin() {
  initAudio();
  $('title').classList.add('hidden'); $('pause').classList.add('hidden'); $('hud').classList.remove('hidden');
  running = true;
  if (!started) { started = true; game.start(); }
  if (!game.panelOpen) lock();
}
if (matchMedia('(pointer: coarse)').matches) $('start').insertAdjacentHTML('beforebegin', '<p>This game needs a keyboard and mouse.</p>');
$('start').onclick = begin;
$('start').disabled = false; $('start').textContent = 'Begin';
$('resume').onclick = begin;
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && running && !game.panelOpen && !game.over && !debug) { running = false; $('pause').classList.remove('hidden'); keys.clear(); }
});
addEventListener('mousemove', (e) => {
  if (!running || game.panelOpen || (!document.pointerLockElement && !(debug && e.buttons))) return;
  const k = player.zoom ? 0.0006 : 0.0022;
  player.yaw -= e.movementX * k;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * k, -1.45, 1.45);
});
addEventListener('keydown', (e) => {
  if (!running) return;
  keys.add(e.code);
  if (e.repeat) return;
  if (game.panelOpen) { if (e.code === 'KeyQ') game.closePanel(); return; }
  if (e.code === 'KeyE') game.interact();
  if (e.code === 'KeyF') game.toggleLamp();
  if (e.code === 'KeyR') game.report();
  if (e.code === 'KeyB') player.zoom = true;
  if (e.code === 'KeyM') toggleMusic();
  if (e.code === 'KeyP') document.body.classList.toggle('photo');
  if (e.code === 'KeyO') $('fps').classList.toggle('hidden');
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyB') player.zoom = false; });
addEventListener('blur', () => keys.clear());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousedown', (e) => {
  if (!running || game.panelOpen) return;
  if (e.button === 2) player.zoom = true;
  else if (!document.pointerLockElement && !debug) lock();
  else if (e.button === 0 && !debug) game.interact();
});
addEventListener('mouseup', (e) => { if (e.button === 2) player.zoom = false; });

// [x from, x to, z from, z to] inside the cab
const FURNITURE = [[-3, -1.5, -0.75, 1.75], [-3, 0.4, -3, -1.75], [0.65, 3, -3, -1.8], [1.4, 3, -3, -1.4], [-1.15, -0.05, 1.95, 3]];
const furniture = (x, z) => FURNITURE.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);

function blocked(x, z) {
  if (Math.hypot(x, z + 40) > 215) return true;
  for (const t of world.trees) if (Math.abs(t.x - x) < 2 && Math.abs(t.z - z) < 2 && Math.hypot(t.x - x, t.z - z) < 0.28 * t.s + 0.25) return true;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (Math.hypot(x - sx * 4, z - sz * 4) < 0.55) return true;
  return false;
}

// your own footprints, pressed into the snow
const PRINTS = 400;
const prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.55).rotateX(-Math.PI / 2),
  new THREE.MeshLambertMaterial({ map: printTexture(), transparent: true, opacity: 0.75, depthWrite: false }), PRINTS);
prints.frustumCulled = false; prints.count = 0; scene.add(prints);
const dummy = new THREE.Object3D();
let printN = 0, stepAcc = 0;
function footprint() {
  const side = printN % 2 ? 0.14 : -0.14, x = player.x + Math.cos(player.yaw) * side, z = player.z - Math.sin(player.yaw) * side;
  if (lakeDist(x, z) < 6) return;
  dummy.position.set(x, height(x, z) + 0.04, z); dummy.rotation.y = player.yaw; dummy.updateMatrix();
  prints.setMatrixAt(printN++ % PRINTS, dummy.matrix);
  prints.count = Math.min(printN, PRINTS); prints.instanceMatrix.needsUpdate = true;
}
function move(dt) {
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  if (keys.has('ArrowLeft')) player.yaw += dt * 1.8;
  if (keys.has('ArrowRight')) player.yaw -= dt * 1.8;
  const moving = (f || s) && !game.frozen;
  if (moving) {
    const sprint = !player.up && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    const speed = (player.up ? 2.3 : sprint ? 6.8 : 4.4) * game.speed * dt / Math.hypot(f, s);
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const nx = player.x + (-sin * f + cos * s) * speed, nz = player.z + (-cos * f - sin * s) * speed;
    if (player.up) {
      // slide along walls and furniture: each axis is refused on its own, never pushed back
      const cx = THREE.MathUtils.clamp(nx, -2.45, 2.45), cz = THREE.MathUtils.clamp(nz, -2.45, 2.45);
      if (!furniture(cx, player.z) || furniture(player.x, player.z)) player.x = cx;
      if (!furniture(player.x, cz) || furniture(player.x, player.z)) player.z = cz;
    } else {
      if (!blocked(nx, player.z)) player.x = nx;
      if (!blocked(player.x, nz)) player.z = nz;
    }
    stepAcc += dt * (sprint ? 1.5 : 1);
    if (stepAcc > 0.48) { stepAcc = 0; sfx.step(!player.up); if (!player.up) footprint(); }
    player.bob += dt * (sprint ? 12 : 8.5) * game.speed;
  }
  const floor = player.up ? FLOOR : lakeDist(player.x, player.z) < 6 ? Math.max(height(player.x, player.z), -0.85) : height(player.x, player.z);
  camera.position.set(player.x, floor + 1.65 + (moving ? Math.sin(player.bob) * 0.035 : 0), player.z);
}

let elapsed = 0, last = performance.now(), average = 16, wait = 0, patience = 600;
// Keeps frames quick. Glow goes first and resolution last and least, because a low resolution looks grainy.
// Everything but the shadows comes back once frames have been steady for a while.
function adapt(ms) {
  if (!running || game.panelOpen || ms > 100) return;            // a one-off hitch says nothing about speed
  average += (ms - average) * 0.05;
  if (++wait < 120) return;
  if (average > 22) {
    if (bloom.enabled) bloom.enabled = false;
    else if (scale > 0.85) { scale = 0.85; applyScale(); }
    else if (average > 30 && renderer.shadowMap.enabled) renderer.shadowMap.enabled = false;
    else if (average > 30 && scale > 0.65) { scale -= 0.1; applyScale(); }
    else return;
    wait = 0; patience = Math.min(patience * 2, 7200);           // wait longer before trying full quality again
  } else if (average < 18 && wait > patience) {                  // 18, not less: a 60 Hz screen never beats 16.7
    if (scale < 0.99) { scale = Math.min(1, scale + 0.15); applyScale(); }
    else if (!bloom.enabled) bloom.enabled = true;
    else return;
    wait = 0;
  }
  $('fps').textContent = `${Math.round(1000 / average)} fps · ${Math.round(scale * 100)}% resolution`;
}
function frame(now) {
  adapt(now - last);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (running) elapsed += dt;
  if (running && !game.panelOpen) { move(dt); game.update(dt, elapsed); }
  if (!started) {                        // slow orbit behind the title screen
    const a = now * 0.00004 + 0.6;
    camera.position.set(Math.sin(a) * 34, 17, Math.cos(a) * 34);
    camera.lookAt(0, 10, -14);
  } else {
    const shake = game.chill > 0.3 ? (game.chill - 0.3) * 0.006 : 0;          // shivering
    camera.rotation.set(player.pitch + Math.sin(now * 0.041) * shake + (game.panelOpen ? 0 : Math.sin(now * 0.0017) * 0.0024), player.yaw + Math.sin(now * 0.057) * shake, 0);
  }
  if (death.active) { death.update(running ? dt : 0); player.zoom = false; }   // paused: the camera holds where it is
  const fov = player.zoom && !game.panelOpen ? 18 : 72;
  if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix(); }
  $('binos').style.opacity = player.zoom ? 1 : 0;

  const view = game.view();
  if (!started) Object.assign(view, { time: 0.975, stove: 1 });          // the title screen looks on at dusk
  cabin.visible = started && player.up;
  timekeeping.update({ night: game.night || 1, time: view.time, seconds: uniforms.time.value, visible: cabin.visible });
  lights.update({ outdoors: !started || !player.up, night: view.time > 0.96 && view.time < 1.97, lamp: !started || game.lampOn, stove: view.stove, storm: view.storm, day: game.night, time: uniforms.time.value });
  uniforms.time.value = elapsed || now / 1000;
  uniforms.wind.value = 0.3 + view.storm * 2.4;
  sky.update({ time: view.time, elapsed: uniforms.time.value, storm: view.storm, wind: uniforms.wind.value, viewer: camera.position, mountains: world.mountains, shelter: !view.windowOpen });
  ambience(running ? view.sound : { wind: 0.05 }, elapsed);
  scoreUpdate({ night: view.time > 1.05 && view.time < 1.95, dread: view.dread, outdoors: !player.up, storm: view.storm, stove: view.stove, hunted: view.hunted, over: game.over || death.active, playing: running });
  grade.uniforms.time.value = elapsed % 10; grade.uniforms.dread.value = view.dread;
  if (frames++ % 45 === 0) renderer.shadowMap.needsUpdate = true;
  if (frames % 30 === 0) $('fps').textContent = `${Math.round(1000 / average)} fps · ${Math.round(scale * 100)}% resolution`;
  air.update(dt, uniforms.time.value, { camera, outdoors: !started || !player.up, night: view.time > 1.05 && view.time < 1.95, storm: view.storm, stove: view.stove, lamp: game.lampOn, sun: world.mountains.sunDir.value });
  landmarks.update(dt, uniforms.time.value, { storm: view.storm, night: view.time > 1.05 && view.time < 1.95 });
  glazing.update(renderer, { dt, indoors: started && player.up, night: view.time > 1.05, lamp: game.lampOn, stove: view.stove, storm: view.storm, zoom: player.zoom });
  composer.render();
}
let frames = 0;
renderer.setAnimationLoop(frame);

// ice crystals creeping in from the edges of your eyes, drawn once
{
  const c = document.createElement('canvas'); c.width = 960; c.height = 600;
  const x = c.getContext('2d'); x.lineCap = 'round';
  const fern = (px, py, a, len, depth) => {
    const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len;
    x.strokeStyle = `rgba(225,242,255,${0.08 + depth * 0.09})`; x.lineWidth = depth * 0.45; x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke();
    if (depth > 1) for (const k of [0.3, 0.55, 0.8]) for (const s of [-1, 1]) fern(px + (ex - px) * k, py + (ey - py) * k, a + s * 0.9, len * (0.5 - k * 0.2), depth - 1);
  };
  for (let i = 0; i < 220; i++) {
    const side = i % 4, k = Math.random();
    const [px, py, a] = [[k * 960, 0, 1.57], [k * 960, 600, -1.57], [0, k * 600, 0], [960, k * 600, 3.14]][side];
    fern(px, py, a + (Math.random() - 0.5), 14 + Math.random() ** 2 * 74, 3);
  }
  $('frost').style.setProperty('--ice', `url(${c.toDataURL()})`);
}

if (debug) window.__t = { death, composer, sightings, world, THREE, woodlot, player, game, camera, scene, renderer, tower, cams, step: (s = 1) => { for (let i = 0; i < s * 20; i++) { elapsed += 0.05; move(0.05); game.update(0.05, elapsed); if (i < s * 20 - 1 && death.active) death.update(0.05); } frame(performance.now()); } };
