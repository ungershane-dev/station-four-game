// Rules: the day/night cycle, survival, cameras, the visitor, storms and endings.
import * as THREE from 'three';
import { height, FLOOR, mat } from './world.js';
import { SIDES } from './tower.js';
import { ANOMALIES, FATAL } from './cameras.js';
import { figureMesh } from './figure.js';
import { JOURNAL, DISPATCH, STATIC_LINES, MORNINGS, RADIO, SIDE_CALLS, DAY_CALLS } from './story.js';
import { sfx, speak, radioOff } from './audio.js';
import { createTutorial } from './tutorial.js';

const $ = (id) => document.getElementById(id);
const rand = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = THREE.MathUtils.clamp;
const DAY = 300, NIGHT = 170, CHOPS = 7, ARMFUL = 6;           // seconds
const SAVE = 'thin-ice-save';

export function createGame({ scene, renderer, camera, tower, cams, player, sky, world, woodlot, sightings, death, lock }) {
  const g = {
    night: 1, phase: 'day', t: 0, warmth: 100, wood: 6, carry: 0, oil: 100, battery: 100, danger: 0,
    food: 100, rations: 12, speed: 1, chill: 0, windowOpen: false, lamp: false, radio: false, bar: false, wire: false, stove: 60,
    photos: {}, refs: {}, events: [], storm: null, stormAmt: 0,
    panelOpen: false, frozen: false, over: false, counter: null, broke: false, listened: 0, chatter: 0,
  };
  let snapshot = null, subTimer = 0, toastTimer = 0, target = null, heartAt = 0;

  // ---------- the visitor ----------
  const visitor = new THREE.Group();
  {
    const eye = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
    visitor.add(figureMesh(new THREE.MeshStandardMaterial({ color: 0x101016, roughness: 1, vertexColors: true }), 2.8));
    for (const x of [-0.06, 0.07]) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eye); dot.position.set(x, 2.52, 0.3); visitor.add(dot); }
  }
  visitor.visible = false; scene.add(visitor);
  g.figure = visitor;
  Object.defineProperty(g, 'lampOn', { get: () => g.lamp });
  const STAGES = [ // where it can stand, nearest last
    { r: 75 }, { r: 42 }, { r: 22 }, { r: 9 },
  ];
  g.visitor = { stage: 0, side: SIDES[0], seen: false };
  function placeVisitor(stage, side = g.visitor.side) {
    g.visitor.stage = stage; g.visitor.side = side; g.visitor.seen = false;
    const [dx, dz] = side.dir, r = STAGES[stage].r, off = (Math.random() - 0.5) * r * 0.5;
    const x = dx * r + dz * off, z = dz * r + dx * off;
    visitor.position.set(x, Math.max(height(x, z), -0.85), z);
    visitor.lookAt(0, visitor.position.y, 0);
    visitor.scale.setScalar(stage === 0 ? 1.7 : 1.15);
  }

  // a light on the far ridge that should not be there
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd28a, fog: false }));
  beacon.position.set(-34, height(-34, -235) + 13, -235); beacon.visible = false; scene.add(beacon);

  // ---------- messages ----------
  const say = (text, secs = 6) => { $('subs').textContent = text; subTimer = secs; };
  const toast = (text, secs = 5) => { $('toast').textContent = text; $('toast').style.opacity = 1; toastTimer = secs; };
  const radioSay = (text, prefix = '') => speak(text, (secs) => say('📻 ' + prefix + text, secs));   // caption appears as the voice starts
  const tutorial = createTutorial(radioSay);
  g.tutorial = tutorial;

  // ---------- panels ----------
  function openPanel(build) {
    g.panelOpen = true; player.zoom = false;
    const p = $('panel'); p.innerHTML = ''; p.classList.remove('hidden', 'small');
    build(p); document.exitPointerLock?.();
  }
  g.closePanel = () => {
    if (g.over) return;
    g.panelOpen = false; $('panel').classList.add('hidden'); lock();
  };
  const el = (tag, parent, props = {}) => { const e = Object.assign(document.createElement(tag), props); parent.appendChild(e); return e; };
  const button = (parent, text, fn) => el('button', parent, { textContent: text, onclick: () => { sfx.click(); fn(); } });
  function note(title, text, buttons = [['Close (Q)', () => g.closePanel()]]) {
    openPanel((p) => {
      el('h2', p, { textContent: title }); el('div', p, { className: 'note', textContent: text });
      const row = el('div', p, { className: 'row' });
      buttons.forEach(([t, fn]) => button(row, t, fn));
    });
  }

  // ---------- cameras and photos ----------
  const stamp = () => `NIGHT ${g.night - 1}  0${1 + Math.floor(Math.random() * 4)}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}`;
  const light = (pos) => sky.update({ time: 0.3, elapsed: 4, storm: 0, wind: 0.3, viewer: pos, mountains: world.mountains, shelter: false });
  function takeReference(key) {
    const spot = cams.spots[key]; cams.clear(spot);
    g.refs[key] = cams.photograph(renderer, spot, [], { stamp: 'REFERENCE', grainy: spot.near, light }).canvas;
  }
  // Decide what each camera caught overnight.
  function rollPhotos() {
    g.photos = {};
    const tierMax = g.night < 3 ? 0 : g.night < 4 ? 1 : 2;
    const keys = Object.keys(cams.spots).sort(() => Math.random() - 0.5);
    const fatalAt = g.night >= 4 ? rand(keys) : null;
    let found = 0;
    keys.forEach((key, i) => {
      const spot = cams.spots[key];
      let anomaly = null;
      if (key === fatalAt) anomaly = FATAL[(g.night - 4) % FATAL.length];
      else if (Math.random() < 0.55 + g.night * 0.04 || (found === 0 && i === keys.length - 1)) anomaly = rand(ANOMALIES.filter((a) => a.tier <= Math.max(tierMax, g.night === 2 ? 1 : 0)));
      if (anomaly) found++;
      g.photos[key] = { anomaly, pick: Math.floor(Math.random() * 9), stamp: stamp(), judged: false, shot: null };
    });
    g.counter = fatalAt && g.photos[fatalAt] ? { kind: g.photos[fatalAt].anomaly.counter, breach: 0 } : null;
  }
  function develop(key) {
    const ph = g.photos[key], spot = cams.spots[key];
    if (!ph.shot) {
      const targets = cams.apply(spot, ph.anomaly, ph.pick);
      visitor.visible = false;
      ph.shot = cams.photograph(renderer, spot, targets, { stamp: ph.stamp, smear: !!ph.anomaly?.counter, grainy: spot.near, light });
      cams.clear(spot);
    }
    return ph;
  }
  function judge(key, hit, falseFlag) {
    const ph = g.photos[key];
    ph.judged = true;
    if (ph.anomaly && hit) { g.danger = Math.max(0, g.danger - 4); sfx.good(); return `Flagged. ${ph.anomaly.note}`; }
    if (ph.anomaly) { g.danger += falseFlag ? 14 : 12; return 'You filed it and moved on. Something felt off.'; }
    if (falseFlag) { g.battery = Math.max(0, g.battery - 12); g.wood = Math.max(0, g.wood - 1); return 'Nothing there. You wasted supplies preparing for it.'; }
    sfx.good(); return 'All normal.';
  }
  function viewPhoto(key, after) {
    if (!g.refs[key]) takeReference(key);
    if (g.night === 1) {
      openPanel((p) => {
        el('h2', p, { textContent: cams.spots[key].name });
        el('div', p, { textContent: 'Reference photograph. Study it: this is what normal looks like.' });
        const fig = el('figure', el('div', p, { className: 'photos' }), { className: 'ref single' }); fig.appendChild(g.refs[key]);
        button(el('div', p, { className: 'row' }), 'Back', after);
      });
      return;
    }
    const ph = g.photos[key];
    if (!ph) { note(cams.spots[key].name, 'This camera was switched off last night. There is nothing on the card.', [['Back', after]]); return; }
    develop(key);
    openPanel((p) => {
      el('h2', p, { textContent: cams.spots[key].name });
      const msg = el('div', p, { textContent: ph.judged ? 'Already filed.' : 'If something is wrong, click on it. Otherwise file it as normal.' });
      const row = el('div', p, { className: 'photos' });
      const refFig = el('figure', row, { className: 'ref' }); refFig.appendChild(g.refs[key]); el('figcaption', refFig, { textContent: 'Reference' });
      const nowFig = el('figure', row); const c = ph.shot.canvas; nowFig.appendChild(c); el('figcaption', nowFig, { textContent: 'Last night' });
      const bar = el('div', p, { className: 'row' });
      const finish = (text) => { msg.textContent = text; c.onclick = null; normal.remove(); };
      const normal = button(bar, 'Nothing wrong', () => finish(judge(key, false, false)));
      button(bar, 'Back', after);
      if (ph.judged) normal.remove();
      else c.onclick = (e) => {
        const r = c.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
        const hit = ph.shot.rects.some(([x0, y0, x1, y1]) => u >= x0 && u <= x1 && v >= y0 && v <= y1);
        const ctx = c.getContext('2d'); ctx.strokeStyle = hit ? '#ffd24a' : '#c33'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(u * 640, v * 400, 26, 0, 7); ctx.stroke();
        finish(judge(key, hit, !hit));
      };
    });
  }
  function laptop() {
    openPanel((p) => {
      el('h2', p, { textContent: 'STATION 4 — WX TERMINAL' });
      el('div', p, { textContent: 'Near cameras send their pictures up. Far cameras must be visited on foot.' });
      for (const [key, s] of Object.entries(cams.spots)) {
        const row = el('div', p, { className: 'row' });
        if (!s.near) { el('span', row, { textContent: `${s.name}: walk there to read the card` }); continue; }
        const ph = g.photos[key];
        button(row, `${s.name}: view${ph && !ph.judged && g.night > 1 ? ' (new)' : ''}`, () => viewPhoto(key, laptop));
      }
      button(p, 'Close (Q)', () => g.closePanel());
    });
  }

  // ---------- flow ----------
  function save() {
    snapshot = { night: g.night, warmth: g.warmth, wood: g.wood, oil: g.oil, battery: g.battery, danger: g.danger, food: g.food, rations: g.rations, stove: g.stove };
    try { localStorage.setItem(SAVE, JSON.stringify(snapshot)); } catch { /* storage may be blocked */ }
  }
  function resetWorld() {
    g.phase = 'day'; g.t = 0; g.storm = null; g.stormAmt = 0; g.events = []; g.carry = 0; g.counter = null;
    g.lamp = g.radio = g.bar = g.wire = false; radioOff(); g.chill = 0; g.speed = 1; g.windowOpen = false; g.broke = false; g.listened = 0; g.lightReported = false;
    for (const s of Object.values(tower.shutters)) s.state = 'open';
    woodlot.reset(); sightings.clear();
    visitor.visible = false; tower.bar.visible = false; tower.wire.visible = false;
    Object.assign(player, { x: 0, z: 0.8, yaw: 0, pitch: -0.05, up: true, zoom: false });
  }
  function startDay() {
    resetWorld();
    cams.spots && Object.values(cams.spots).forEach((s) => cams.clear(s));
    if (g.night === 1) Object.keys(cams.spots).forEach((k) => { if (cams.spots[k].near) takeReference(k); });
    else rollPhotos();
    if (g.night >= 6) {
      const spot = cams.spots[g.night === 6 ? 'stairs' : 'trail'];
      cams.apply(spot, ANOMALIES.find((a) => a.id === (g.night === 6 ? 'cairn' : 'snowman')), 0);
      g.refs[spot.key] = cams.photograph(renderer, spot, [], { stamp: 'REFERENCE', grainy: spot.near, light }).canvas;
      cams.clear(spot);
    }
    save();
    toast(MORNINGS[g.night - 1], 7);
    if (DAY_CALLS[g.night]) radioSay(DAY_CALLS[g.night]);
  }
  g.start = () => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE)); } catch { /* ignore a bad save */ }
    const fresh = () => { startDay(); tutorial.start(); note('Station Four', `You are the winter caretaker. Survive seven nights until relief.

MOVE        W A S D  (Shift runs outside)
LOOK        Mouse
USE         E
LAMP        F
BINOCULARS  hold B or right mouse
REPORT      R  (radio on)
PAUSE       Esc   ·   MUSIC  M

By day, cut wood, eat and check the cameras. By night, feed the stove, watch the windows and report what you see. In a storm, shut the shutters.

Headphones recommended.`, [['Start', () => g.closePanel()]]); $('panel').classList.add('small'); };
    if (saved && saved.night > 1) note('Welcome back', `You reached night ${saved.night}.`, [
      ['Continue', () => { Object.assign(g, saved); g.closePanel(); startDay(); }],
      ['New game', () => { localStorage.removeItem(SAVE); fresh(); }],
    ]); else fresh();
  };

  function fade(mid) {
    g.frozen = true; $('fade').style.opacity = 1;
    setTimeout(() => { mid(); $('fade').style.opacity = 0; g.frozen = false; }, 700);
  }
  function startNight() {
    tutorial.stop();
    if (!player.up) { Object.assign(player, { x: 0.6, z: 1, yaw: 0, up: true }); g.warmth -= 20; g.carry = 0; toast('Dark. You drop the wood and stumble back up the stairs, half frozen.'); }
    else toast(`Night ${g.night}`);
    g.phase = 'night'; g.t = 0;
    if (g.night > 1) for (const [key, s] of Object.entries(cams.spots)) {
      const ph = g.photos[key];
      if (ph?.anomaly && !ph.judged) g.danger = Math.min(90, g.danger + (s.near ? 9 : 5));
    }
    const ev = [];
    const add = (t, type) => ev.push({ t, type });
    for (const at of g.night === 1 ? [10, 40, 115, 145] : [8, 45, 115, 140, 160]) add(at, 'oddity');
    add(20, 'sight');
    add(40, 'creak');
    add(27, 'howl'); add(118, 'creak');
    if (g.night === 1 || g.night >= 3) add(g.night === 1 ? 70 : 55 + Math.random() * 15, 'storm');
    add(g.night === 1 ? 135 : 125, 'sight');
    if (g.night >= 2) add(100, 'knock');
    if (g.night >= 4) add(150, 'stairs');
    if (g.night >= 6) add(108, 'storm');
    if (g.night === 7) add(150, 'storm');
    g.events = ev.sort((a, b) => a.t - b.t);
    placeVisitor(0, rand(SIDES)); visitor.visible = g.night >= 2;
    // dispatch calls at nightfall, so the radio comes on by itself (except when a photograph warned against it)
    if (g.counter?.kind !== 'silent' && g.battery > 0) { g.radio = true; g.chatter = 24; radioSay(DISPATCH[g.night - 1][0]); g.listened = 1; }
    if (g.night === 1) toast('Watch the windows. When something appears: hold B, center it, press R.', 9);
  }
  function survive() {
    visitor.visible = false;
    if (g.night >= 7) return ending();
    fade(() => { g.night++; g.danger = Math.max(0, g.danger - 6); g.oil = Math.min(100, g.oil + 30); g.battery = Math.min(100, g.battery + 35); g.warmth = Math.max(45, g.warmth); g.food = Math.max(25, g.food - 8); startDay(); });
  }
  function die(why, kind = 'hatch') {
    if (g.over) return;
    if (g.panelOpen) g.closePanel();
    g.over = true; g.frozen = true; document.body.classList.add('dying'); radioOff(); visitor.visible = false; sightings.clear(); beacon.visible = false;
    for (const id of ['report', 'prompt', 'subs', 'keys']) $(id).textContent = '';
    $('toast').style.opacity = 0;
    death.start(kind, () => note('You did not see morning', why, [['Retry this night', () => { death.reset(); document.body.classList.remove('dying'); g.over = false; g.frozen = false; Object.assign(g, snapshot); g.closePanel(); startDay(); }]]));
  }
  function ending() {
    g.over = true;
    try { localStorage.removeItem(SAVE); } catch { /* ignore */ }
    const text = g.danger < 35 ? 'RELIEF\n\nAldous limps up the stairs at first light. You ride down the mountain without looking back at the tower.'
      : g.danger < 70 ? 'SOMETHING RIDES DOWN\n\nThe relief man takes you home. He chats the whole way. You answer in your own voice, mostly correctly.\n\nIn the mirror, someone stands in the tower window, pounding on the glass.'
      : 'THE POST\n\nYou watch from the tree line as the relief man greets you at the foot of the stairs. You look well. You wave.\n\nIt is very cold out here.';
    document.body.classList.add('dawn');
    note('Seven nights', text, [['Play again', () => location.reload()]]);
  }

  // ---------- actions ----------
  const ray = new THREE.Raycaster();
  function aim() {
    ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = player.up ? 3.5 : 3.4;
    const posts = Object.values(cams.spots).flatMap((s) => s.post.children);
    const wood = woodlot.use.filter((o) => { const s = woodlot.snags[o.userData.snag]; return o.visible && (o.userData.id === 'tree' ? s.state === 'standing' : true); });
    const hit = ray.intersectObjects([...tower.use, ...posts, ...wood], false)[0];
    if (!hit) return null;
    lastHit = hit.object;
    const id = hit.object.userData.id;
    // windows reach a little further than other things (and never through binoculars)
    if (player.up && (id === 'shutter' ? player.zoom : hit.distance > 3)) return null;
    const upstairs = hit.point.y > FLOOR - 1;
    return upstairs === player.up || id === 'climb' ? hit.object.userData : null;
  }
  // Swinging is timed: the mark sweeps the bar, and only a strike in the green bites deep.
  let lastHit = null, cooldown = 0, sweep = 0;
  const mark = () => 0.5 + 0.5 * Math.sin(sweep);
  function strike() {
    if (cooldown > 0) return null;
    cooldown = 0.75; woodlot.swingAxe();
    const clean = Math.abs(mark() - 0.5) < (g.warmth < 35 || g.food < 25 ? 0.09 : 0.15);
    g.food = Math.max(0, g.food - 0.4);
    sfx.chop(clean);
    if (!clean) toast('Glancing blow.', 1);
    return clean ? 1 : 0.25;
  }
  function label(d) {
    const sh = d.side && tower.shutters[d.side];
    return {
      shutter: () => `${{ open: 'Close', closed: 'Crack open', cracked: 'Open fully' }[sh.state]} the ${sh.label} shutter`,
      stove: () => g.wood > 0 ? `Feed the stove (${g.wood} logs)` : 'The stove needs wood',
      radio: () => g.radio ? 'Switch radio off' : 'Switch radio on (uses battery)',
      laptop: () => 'Use the station computer',
      rations: () => g.rations < 1 ? 'No rations left' : g.food > 85 ? `You are not hungry (${g.rations} tins left)` : `Eat a tin (${g.rations} left)`,
      bed: () => g.phase === 'day' ? (g.night === 1 || Object.values(g.photos).some((p) => p.judged) ? 'Rest until nightfall' : 'Rest until nightfall (cards unchecked)') : 'No sleeping now',
      journal: () => 'Read the last keeper’s journal',
      hatch: () => g.bar ? 'The hatch is barred' : 'Go down the stairs',
      bar: () => g.bar ? 'Lift the bar' : 'Bar the hatch',
      climb: () => g.carry ? `Climb up with ${g.carry} logs` : 'Climb the stairs',
      tree: () => `Chop the dead tree (${Math.floor(woodlot.snags[d.snag].progress)}/${CHOPS}). Strike when the mark is in the green`,
      fallen: () => g.carry >= ARMFUL ? 'Your arms are full. Haul it home' : `Split this length (carrying ${g.carry}/${ARMFUL})`,
      tripwire: () => g.wire ? 'Tripwire is set' : 'String the can tripwire',
      camera: () => `Read the ${cams.spots[d.spot].name} card`,
    }[d.id]();
  }
  const actions = {
    shutter(d) {
      const s = tower.shutters[d.side];
      s.state = { open: 'closed', closed: 'cracked', cracked: 'open' }[s.state]; sfx.shutter();
    },
    stove() { if (g.wood > 0 && g.stove < 90) { g.wood--; g.stove = Math.min(100, g.stove + 34); sfx.wood(); } },
    radio() {
      g.radio = !g.radio && g.battery > 0; sfx.click();
      if (g.radio) {
        const lines = DISPATCH[g.night - 1];
        radioSay(lines[g.listened % lines.length]); g.listened++; g.chatter = 16;
      } else radioOff();
    },
    laptop() { sfx.beep(); laptop(); },
    rations() { if (g.rations > 0 && g.food <= 85) { g.rations--; g.food = Math.min(100, g.food + 45); sfx.eat(); toast(g.rations ? 'Cold, but it helps.' : 'That was the last tin.', 3); } },
    bed() { if (g.phase === 'day') fade(startNight); },
    journal() { note('Journal', JOURNAL.slice(0, g.night).map((e, i) => `Entry ${i + 1}. ${e}`).join('\n\n')); },
    hatch() {
      if (g.bar) return;
      if (g.phase === 'night') { toast('Not in the dark.'); return; }
      sfx.creak(); fade(() => Object.assign(player, { up: false, x: -2.6, z: 7, yaw: Math.PI, pitch: 0 }));
    },
    bar() { g.bar = !g.bar; tower.bar.visible = g.bar; sfx.shutter(); },
    climb() { sfx.stairs(4); fade(() => { g.wood += g.carry; g.carry = 0; Object.assign(player, { up: true, x: 0.9, z: 1, yaw: 0.6, pitch: -0.1 }); }); },
    tree(d) {
      const s = woodlot.snags[d.snag], hit = strike();
      if (hit === null) return;
      s.progress += hit;
      if (s.progress >= CHOPS) { woodlot.fell(s, player.x, player.z); sfx.creak(); toast('It is coming down.', 3); }
    },
    fallen(d, mesh) {
      if (g.carry >= ARMFUL) return;
      const hit = strike();
      if (hit === null) return;
      mesh.userData.split = (mesh.userData.split || 0) + hit;
      if (mesh.userData.split >= 2) { mesh.userData.split = 0; mesh.visible = false; g.carry = Math.min(ARMFUL, g.carry + 2); sfx.wood(); toast(`Split. Carrying ${g.carry} logs.`, 2); }
    },
    tripwire() { if (!g.wire) { g.wire = true; tower.wire.visible = true; sfx.rattle(); } },
    camera(d) { sfx.click(); viewPhoto(d.spot, () => g.closePanel()); },
  };
  g.interact = () => { if (!g.frozen && !g.over) { const d = aim(); if (d) { const carried = g.carry; actions[d.id](d, lastHit); learned(d.id, carried); } } };
  const learned = (id, carried) => {
    if (id === 'shutter' || id === 'stove') tutorial.did(id);
    if (id === 'laptop') tutorial.did('computer');
    if (id === 'climb' && carried) tutorial.did('wood');
  };
  g.toggleLamp = () => {
    if (!player.up) return;
    g.lamp = !g.lamp && g.oil > 0; sfx.click();
  };
  // What the player could report from here: the ridge light, the figure, or nothing.
  const angleTo = (p) => camera.getWorldDirection(new THREE.Vector3()).angleTo(p.clone().sub(camera.position).normalize());
  const chest = () => visitor.position.clone().add(new THREE.Vector3(0, 1.8, 0));
  const shut = (key) => player.up && tower.shutters[key].state === 'closed';
  const lightUp = () => g.phase === 'night' && g.night >= 2 && !g.storm && !g.lightReported;
  function sighted() {
    if (g.phase !== 'night') return null;
    const s = sightings.current;
    if (s && !g.storm && angleTo(s.point()) < (player.zoom ? 0.08 : 0.14) && !shut(s.side.key)) return 'sighting';
    if (lightUp() && angleTo(beacon.position) < (player.zoom ? 0.07 : 0.12) && !shut('north')) return 'light';
    if (visitor.visible && !g.visitor.seen && angleTo(chest()) < (player.zoom ? 0.07 : 0.16) && !shut(g.visitor.side.key)) return 'figure';
    return null;
  }
  g.report = () => {
    if (g.phase !== 'night') return toast('Nothing to report by day. Flag camera photos on the computer.', 3);
    if (!g.radio) return toast('The radio is off. Switch it on at the desk.', 3);
    const what = sighted();
    if (!what) return radioSay(visitor.visible && g.visitor.seen ? RADIO.have : RADIO.nothing);
    sfx.good();
    if (what === 'sighting') {
      const line = sightings.current.line;
      sightings.clear(); g.danger = Math.max(0, g.danger - 5); g.chatter = 16;
      radioOff();                                            // the reply cuts over any idle talk
      return radioSay(line);
    }
    if (what === 'light') {
      g.lightReported = true; g.danger = Math.max(0, g.danger - 5);
      return radioSay(RADIO.light);
    }
    g.visitor.seen = true; g.danger = Math.max(0, g.danger - 8);
    const to = chest().sub(camera.position);
    const bearing = Math.round((Math.atan2(to.x, -to.z) * 180 / Math.PI + 360) % 360);
    radioSay(RADIO.logged, `[bearing ${String(bearing).padStart(3, '0')}] `);
    setTimeout(() => { if (g.phase === 'night') visitor.visible = false; }, 2500);
  };

  // a sighting nobody reports slips away and leaves you a little less safe
  function expireSighting() {
    if (!sightings.current) return;
    sightings.clear();
    g.danger += g.night === 1 ? 2 : 4;
  }

  // ---------- night events ----------
  function fire(type) {
    if (type === 'oddity' && !g.storm) {
      expireSighting();
      const s = sightings.spawn(SIDES);
      g.chatter = Math.max(g.chatter, 14);
      setTimeout(() => { if (g.radio && sightings.current === s) radioSay(SIDE_CALLS[s.side.key]); }, 3500);
    }
    if (type === 'howl') sfx.howl();
    if (type === 'creak') sfx.creak(Math.random() * 2 - 1);
    if (type === 'sight') {
      const stage = clamp(Math.floor(g.danger / 30) + (g.night > 4 ? 1 : 0), 0, 3);
      placeVisitor(stage, rand(SIDES)); visitor.visible = g.night >= 2;
    }
    if (type === 'knock') { sfx.knock(3); say('Three knocks, from underneath the floor.', 4); if (g.danger > 45) setTimeout(() => sfx.rattle(), 2500); }
    if (type === 'stairs') {
      sfx.stairs(g.wire ? 4 : 7);
      if (g.wire) { setTimeout(() => sfx.rattle(), 3000); say('The cans on the stairs rattle. Something is coming up.', 5); }
      g.events.push({ t: g.t + 9, type: 'hatchTry' });
    }
    if (type === 'hatchTry') {
      if (g.bar) { sfx.rattle(); say('The hatch strains against the bar... then stops.', 5); }
      else if (g.danger > 35 || g.counter?.kind === 'bar') die('The hatch was not barred.');
      else { sfx.creak(); say('The hatch lifts an inch. Settles again.', 5); g.danger += 12; }
    }
    if (type === 'storm') {
      g.storm = { t: 0, warn: 14, len: g.night === 1 ? 26 : 30 + g.night * 2, exposed: 0, flashAt: 0, flashes: 0 };
      sfx.thunder(); toast('The wind is rising. Pull the shutters down.', 6);
      if (g.radio) radioSay(RADIO.whiteout);
    }
  }

  function updateStorm(dt) {
    const s = g.storm;
    if (!s) { g.stormAmt = Math.max(0, g.stormAmt - dt * 0.25); return; }
    s.t += dt;
    const hard = s.t > s.warn, done = s.t > s.warn + s.len;
    g.stormAmt = clamp(done ? 0 : hard ? 1 : s.t / s.warn * 0.6, 0, 1);
    const sh = Object.values(tower.shutters);
    const open = sh.filter((x) => x.state === 'open'), cracked = sh.filter((x) => x.state === 'cracked');
    if (hard && !done) {
      if (open.length) {
        g.warmth -= dt * open.length * 1.1; s.exposed += dt * open.length;
        if (s.exposed > 22 && !g.broke) { g.broke = true; g.wood = Math.floor(g.wood / 2); g.lamp = false; sfx.thunder(); toast('A window bursts inward. Half your wood is soaked.'); }
      }
      g.warmth -= dt * cracked.length * 0.5;
      if (s.t > s.flashAt) {
        s.flashAt = s.t + 4 + Math.random() * 3; s.flashes++;
        sky.flash(1); sfx.thunder();
        // each flash it is somewhere new, creeping closer
        const side = cracked.length && Math.random() < 0.65 ? cracked[0] : rand(SIDES);
        const stage = clamp(Math.floor(s.flashes / 2) - 1 + Math.floor(g.danger / 40), 0, 3);
        if (g.night >= 2 && s.flashes % 3 !== 2) { placeVisitor(stage, side); visitor.visible = true; } else visitor.visible = false;
        if (g.lamp && cracked.length) g.danger += 3;
      }
    }
    if (done) {
      if (g.night >= 2) { placeVisitor(clamp(1 + Math.floor(g.danger / 35), 1, 3), cracked.length ? rand(SIDES.filter((x) => x.key !== cracked[0].key)) : rand(SIDES)); visitor.visible = true; }
      if (!cracked.length && g.night >= 2) g.danger += 4;
      g.storm = null; toast('The wind drops. Look before it moves again.');
      g.events.push({ t: g.t + 13, type: 'afterStorm' });
    }
  }

  // Make the cold something you can feel: red edges, frost, shivering and slow legs.
  let coldTimer = 0, shiverTimer = 0, hungerTimer = 0;
  function chilled(dt, hungry) {
    const open = Object.values(tower.shutters).filter((s) => s.state === 'open').length;
    const exposed = player.up && g.storm && g.storm.t > g.storm.warn && open > 0;
    g.windowOpen = !!(g.storm && g.storm.t > g.storm.warn && open > 0);
    const want = Math.max(exposed ? 0.55 + open * 0.1 : 0, clamp((55 - g.warmth) / 45, 0, 1));
    g.chill += (want - g.chill) * Math.min(1, dt * 1.6);
    g.speed = 1 - 0.55 * clamp((50 - g.warmth) / 40, 0, 1) - (exposed ? 0.2 : 0) - (hungry ? 0.15 : 0);
    g.speed = Math.max(0.35, g.speed * (player.up ? 1 : 1 - g.carry * 0.055));     // an armful is heavy
    if ((coldTimer -= dt) <= 0) {
      if (exposed) { toast('The open window is freezing you. PULL THE SHUTTERS DOWN.', 4); coldTimer = 7; }
      else if (g.warmth < 35) { toast(g.stove > 0 ? 'You are freezing. Close up and stay by the stove.' : 'You are freezing. Feed the stove.', 4); coldTimer = 16; }
    }
    if (g.chill > 0.35 && (shiverTimer -= dt) <= 0) { sfx.shiver(); shiverTimer = 3.5; }
    if (hungry && (hungerTimer -= dt) <= 0) { toast('Your stomach cramps. Eat something.', 3); hungerTimer = 30; }
  }

  // ---------- per frame ----------
  g.update = (dt, elapsed) => {
    if (g.over) return;
    if (subTimer > 0 && (subTimer -= dt) <= 0) $('subs').textContent = '';
    if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').style.opacity = 0;
    if (g.frozen) return;

    g.stove = Math.max(0, g.stove - dt * (g.phase === 'night' ? 0.85 : 0.25));
    g.food = Math.max(0, g.food - dt * (g.phase === 'night' ? 0.11 : 0.19));
    const hungry = g.food < 25;
    const warmRate = (!player.up ? (g.phase === 'night' ? -1.4 : -0.3) : g.stove > 0 ? (g.stove > 30 ? 1.2 : 0.3) : (g.phase === 'night' ? -0.9 : -0.2)) - (hungry ? 0.45 : 0);
    g.warmth = clamp(g.warmth + warmRate * dt, 0, 100);
    if (g.lamp) { g.oil = Math.max(0, g.oil - dt * 0.35); if (!g.oil) g.lamp = false; }
    if (g.radio) {
      g.battery = Math.max(0, g.battery - dt * 0.14); if (!g.battery) { g.radio = false; radioOff(); }
      if ((g.chatter -= dt) <= 0) {
        g.chatter = 14 + Math.random() * 9;
        radioSay(g.night >= 3 && Math.random() < 0.4 ? rand(STATIC_LINES) : DISPATCH[g.night - 1][g.listened++ % DISPATCH[g.night - 1].length]);
      }
    }
    chilled(dt, hungry);
    if (g.warmth <= 0) return die('The cold took you before anything else could.', 'cold');

    cooldown = Math.max(0, cooldown - dt); sweep += dt * 4.2;
    woodlot.update(dt, !player.up && (target?.id === 'tree' || target?.id === 'fallen'), () => sfx.crash(), player.up);
    g.t += dt;
    if (tutorial.active && g.phase === 'day') {
      g.t = Math.min(g.t, DAY * 0.6);                    // the light holds while you are still being shown round
      if (!g.panelOpen) tutorial.update(dt, Object.values(tower.shutters).every((s) => s.state === 'open'));
    }
    if (g.phase === 'day') { if (g.t >= DAY) fade(startNight); }
    else {
      while (g.events.length && g.events[0].t <= g.t && !g.storm) {
        const e = g.events.shift();
        if (e.type === 'afterStorm') {
          if (visitor.visible && g.visitor.stage >= 3 && !g.visitor.seen) { fire('stairs'); g.danger += 6; }
        } else fire(e.type);
        if (g.over) return;
        g.events.sort((a, b) => a.t - b.t);
      }
      updateStorm(dt);
      sightings.update(dt, !!g.storm);
      if (sightings.current?.age > 30) { expireSighting(); toast('Whatever it was, it is gone.', 3); }
      const c = g.counter;
      const breaking = c && ((c.kind === 'dark' && g.lamp) || (c.kind === 'silent' && g.radio));
      if (breaking) {
        if (!c.breach) { sfx.rattle(); c.heard = 0; toast(c.kind === 'dark' ? 'The photograph warned you: NO LIGHT TONIGHT. Something has seen the lamp.' : 'A voice on the radio says your name. You were warned: NO RADIO.', 8); }
        c.breach += dt;
        // it climbs while you hesitate: each flight is louder than the last
        const flight = Math.floor(c.breach / 3.5);
        if (flight >= c.heard) { c.heard = flight + 1; sfx.footfalls(3 + flight, 0.12 + flight * 0.14, 0.62); if (flight) toast(flight > 2 ? 'IT IS AT THE HATCH.' : 'Boots on the stairs. Getting closer.', 3); }
        if (c.breach > 13) return die(c.kind === 'dark' ? 'It followed the lamplight up the stairs.' : 'You kept listening, and it learned where you were.');
      } else if (c?.breach) { c.breach = 0; sfx.creak(); toast('The footsteps stop. Then they go back down.', 5); }
      for (const s of Object.values(cams.spots)) if (s.near) g.battery = Math.max(0, g.battery - dt * 0.05);
      // being watched: an unreported figure that stays close wears you down
      if (visitor.visible && !g.storm) g.danger += dt * [0, 0.02, 0.07, 0.16][g.visitor.stage];
      if (g.danger >= 100) return die('It stopped waiting.');
      if (g.danger > 55 && elapsed > heartAt) { heartAt = elapsed + clamp(2.2 - g.danger / 70, 0.7, 2); sfx.heart(); }
      if (g.t >= NIGHT && !g.storm) survive();
    }
  };

  // visuals that follow state, plus the values the renderer and mixer need
  // slim gauges in place of rows of block characters; rebuilt only when a value visibly changes
  let shown = '', card = '';
  function gauges(night) {
    const rows = [['Warmth', g.warmth], ['Food', g.food], ['Stove', g.stove], ['Oil', g.oil], ['Battery', g.battery]].map(([n, v]) => [n, Math.round(clamp(v, 0, 100))]);
    const wood = `${g.wood}${g.carry ? `  (+${g.carry} carried)` : ''}`, key = rows.map((r) => r[1]).join() + wood;
    if (key !== shown) {
      shown = key;
      $('stats').innerHTML = rows.map(([n, v]) => `<p${v < 25 ? ' class="low"' : ''}><span>${n}</span><b><i style="width:${v}%"></i></b></p>`).join('') + `<p><span>Wood</span><em>${wood}</em></p>`;
    }
    const now = `${night ? 'Night' : 'Day'} ${g.night}`;
    if (now !== card) {                                            // a title card as each day and night begins
      card = now;
      const el = $('card'); el.textContent = now; el.classList.remove('play'); void el.offsetWidth; el.classList.add('play');
    }
  }
  g.view = () => {
    const night = g.phase === 'night';
    const time = night ? 1.12 + 0.76 * clamp(g.t / NIGHT, 0, 1) + (g.t > NIGHT - 8 ? (g.t - NIGHT + 8) / 80 : 0) : 0.06 + 0.94 * clamp(g.t / DAY, 0, 1);
    for (const s of Object.values(tower.shutters)) {
      const want = { open: 0.06, closed: 1, cracked: 0.8 }[s.state];
      s.panel.scale.y += (want - s.panel.scale.y) * 0.12;
    }
    const flick = 0.85 + Math.random() * 0.15;
    tower.fire.intensity = g.stove > 0 ? (2 + g.stove * 0.06) * flick : 0;
    tower.ember.visible = g.stove > 0;
    const now = performance.now() / 1000, heat = clamp(g.stove / 60, 0, 1);
    tower.flames.forEach((f, i) => {
      const k = 0.6 + 0.4 * Math.sin(now * (7 + i) + i * 2.3) * Math.sin(now * (3 + i * 0.7));
      f.visible = g.stove > 0; f.scale.set(0.07 + 0.03 * k, (0.07 + 0.14 * k) * (0.35 + heat * 0.65), 1); f.position.y = 0.3 + f.scale.y * 0.32;
    });
    tower.tins.forEach((t, i) => { t.visible = i < g.rations; });
    tower.lampLight.intensity = g.lamp ? 9 * (g.danger > 75 && Math.random() < 0.08 ? 0.1 : 1) : 0;
    const daylight = night ? 0 : Math.sin(Math.PI * clamp(time, 0.08, 0.92));
    tower.fill.intensity = night ? 0.5 : 3 * daylight;
    for (const [key, light] of Object.entries(tower.windows)) {
      const open = { open: 1, cracked: 0.25, closed: 0 }[tower.shutters[key].state] ?? 1;
      light.material.opacity = open * (night ? 0.025 : 0.05 + 0.13 * daylight) * (1 - g.stormAmt * 0.6);
    }
    tower.bulbMat.color.set(g.lamp ? 0xffd9a0 : 0x554433);
    if (tower.flame) tower.flame.visible = g.lamp;
    tower.dial.material.color.set(g.radio ? 0x8dff9a : 0x223322);
    tower.logs.children.forEach((l, i) => { l.visible = i < g.wood; });
    beacon.visible = night && g.night >= 2 && !g.storm && !g.lightReported && Math.sin(g.t * 0.7) > -0.8;
    tower.chair.rotation.y = g.night >= 4 ? -1.9 : 0;          // the room changes too
    tower.mug.position.x = g.night >= 5 ? -1.45 : -0.55;

    // key reminders, and a clear prompt when something is in your sights
    const what = g.panelOpen ? null : sighted();
    $('keys').textContent = g.over ? '' : night ? `Hold B or right mouse: binoculars\nR: report by radio (${g.radio ? 'radio ON' : 'radio OFF, switch on at desk'})\nF: lamp   E: use` : 'E: use   F: lamp';
    const c = g.counter, hunted = c?.breach > 0;
    $('report').textContent = g.over ? '' : hunted ? (c.kind === 'dark' ? 'PUT OUT THE LAMP  [F]' : 'SWITCH OFF THE RADIO  (at the desk)') : !what ? '' : g.radio ? `[R] Report ${what === 'light' ? 'the light' : what === 'figure' ? 'the figure' : 'what you see'}` : 'Something to report. Switch the radio on first.';
    target = g.panelOpen ? null : aim();
    $('prompt').textContent = target ? `[E] ${label(target)}` : '';
    const chopping = target?.id === 'tree' || (target?.id === 'fallen' && g.carry < ARMFUL);
    $('swing').classList.toggle('hidden', !chopping);
    if (chopping) $('swing').firstElementChild.style.left = `${mark() * 100}%`;
    const left = Math.max(0, Math.ceil((night ? NIGHT : DAY) - g.t));
    $('clock').textContent = `${night ? 'NIGHT' : 'DAY'} ${g.night} of 7   ${night ? 'dawn' : 'dark'} in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const bar = (v) => '█'.repeat(Math.ceil(v / 10)).padEnd(10, '·');
    gauges(night);
    $('goal').textContent = tutorial.active ? tutorial.task : g.storm ? 'Shutters down. One may be cracked to peek.'
      : night ? (lightUp() ? 'A light is blinking on the north ridge. Report it.' : 'Keep the stove fed. Watch the windows and report what you see.')
      : g.night === 2 ? 'Check the camera cards for movement overnight. Cut wood and eat.'
      : g.night === 1 ? 'Look around. Cut wood out along the south-east trail. Rest on the bed when ready.' : 'Check the cards. Cut wood. Eat. Prepare for dark.';
    $('frost').style.opacity = clamp(g.chill * 0.35, 0, 0.35);
    $('chill').style.opacity = clamp(g.chill * (0.82 + 0.18 * Math.sin(now * 4)), 0, 1);

    return {
      time, hunted: g.counter?.breach > 0, stove: clamp(g.stove / 60, 0, 1), storm: g.stormAmt, dread: clamp((g.danger - 30) / 70, 0, 1),
      sound: { wind: 0.1 + g.stormAmt * 0.55 + (player.up ? 0 : 0.05) + (g.windowOpen ? 0.25 : 0), fire: player.up && g.stove > 0 ? clamp(1.25 - Math.hypot(player.x - 2, player.z + 2) / 7, 0.4, 1) * clamp(0.35 + g.stove / 70, 0, 1) : 0, radio: g.radio ? 1 : 0, dread: night ? clamp(g.danger / 90, 0.08, 1) : 0 },
    };
  };
  return g;
}
