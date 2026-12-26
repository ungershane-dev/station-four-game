// Fire, wind, snow footsteps and wolves are recordings (assets/sounds/, see CREDITS there); everything else is
// synthesised in code, which also stands in if a recording fails to load. Radio voices are short clips in audio/.
import { initScore } from './score.js';
import { DISPATCH, STATIC_LINES, RADIO, SIDE_CALLS, SIGHTING_LINES, clipName } from './story.js';

let ctx, master, echo, whistleGain, whistleFilter, creakAt = 8, noiseBuf, windGain, windFilter, fireGain, staticGain, droneGain, radioIn, voice = null, queue = [];
const clips = new Map();
const samples = {};                       // decoded recordings, by file name
const STEPS = ['01', '02', '04', '05', '07', '09', '11', '14'].map((n) => 'step' + n);
let fireRec = null, windRec = null, lastStep = '';

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = 0.85;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = w * 0.5 + last * 2; }
  windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.Q.value = 0.9; windFilter.frequency.value = 350;
  windGain = loop(noiseBuf, windFilter, 0.12);
  whistleFilter = ctx.createBiquadFilter(); whistleFilter.type = 'bandpass'; whistleFilter.Q.value = 22; whistleFilter.frequency.value = 900;
  whistleGain = loop(noiseBuf, whistleFilter, 0);              // wind finding the gaps in the frames
  // a short wooden-room echo for knocks and footfalls
  const room = ctx.createConvolver(), tail = ctx.createBuffer(2, ctx.sampleRate * 0.5, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const t = tail.getChannelData(c); for (let i = 0; i < t.length; i++) t[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / t.length, 3); }
  room.buffer = tail; echo = ctx.createGain(); echo.gain.value = 0.22; echo.connect(room).connect(master);
  const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 7000;
  fireGain = loop(fireBuffer(), soft, 0);
  const r = ctx.createBiquadFilter(); r.type = 'bandpass'; r.frequency.value = 1700; r.Q.value = 1.4;
  staticGain = loop(noiseBuf, r, 0);
  droneGain = ctx.createGain(); droneGain.gain.value = 0; droneGain.connect(master);
  for (const f of [46, 48.7, 92.4]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(droneGain); o.start(); }
  radioChain();
  initScore(ctx, master);
  for (const name of ['fire', 'wind', 'wolf', ...STEPS]) {
    fetch(`assets/sounds/${name}.m4a`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then((b) => ctx.decodeAudioData(b)).then((b) => {
      samples[name] = b;
      // the two loops repeat their first 0.4 s at the end, so any 'length minus 0.4 s' window is seamless
      if (name === 'fire') fireRec = recordedLoop(b);
      if (name === 'wind') windRec = recordedLoop(b);
    }).catch((e) => console.warn('sound not loaded:', name, e));
  }
  for (const text of new Set([...DISPATCH.flat(), ...STATIC_LINES, ...Object.values(RADIO), ...Object.values(SIDE_CALLS), ...Object.values(SIGHTING_LINES)])) load(text);
}

// A wood fire: a soft breathing roar, a little hiss, and irregular snaps and pops.
function fireBuffer() {
  const sr = ctx.sampleRate, len = sr * 12, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  let brown = 0, low = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr, w = Math.random() * 2 - 1;
    brown = (brown + 0.02 * w) / 1.02; low += (brown - low) * 0.08;
    const breathe = 0.75 + 0.15 * Math.sin(t * Math.PI * 2 * 5 / 12) + 0.1 * Math.sin(t * Math.PI * 2 * 17 / 12);
    d[i] = low * 2.6 * breathe + w * 0.006 * breathe;
  }
  for (let n = 0; n < 170; n++) {
    const pop = Math.random() < 0.07, at = Math.floor(Math.random() * (len - sr * 0.2));
    const amp = pop ? 0.45 : 0.05 + Math.random() ** 3 * 0.3, decay = sr * (pop ? 0.012 : 0.0006 + Math.random() * 0.003);
    const smoothing = pop ? 0.12 : 0.35 + Math.random() * 0.5;
    let f = 0;
    for (let i = 0; i < decay * 5; i++) { f += (Math.random() * 2 - 1 - f) * smoothing; d[at + i] += f * amp * Math.exp(-i / decay); }
  }
  return buf;
}

function loop(buffer, filter, vol) {
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(filter).connect(g).connect(master); src.start(0, Math.random() * 3);
  return g;
}

function recordedLoop(buffer) {
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  src.loopStart = 0.2; src.loopEnd = buffer.duration - 0.2;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(g).connect(master); src.start(0, 0.2);
  return g;
}
function play(buffer, { vol = 1, rate = 1, pan = 0, cutoff = 0, delay = 0 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = vol;
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  let head = src;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; head = src.connect(f); }
  head.connect(g).connect(p).connect(master); src.start(ctx.currentTime + delay);
}

// ---------- radio ----------
function radioChain() {
  radioIn = ctx.createGain();
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3100;
  const drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 2.6));
  const out = ctx.createGain(); out.gain.value = 0.75;
  radioIn.connect(hp).connect(lp).connect(drive).connect(out).connect(master);
}
function load(text) {
  const name = clipName(text);
  if (!clips.has(name)) clips.set(name, fetch(`audio/${name}.m4a`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject()).then((b) => ctx.decodeAudioData(b)).catch(() => null));
  return clips.get(name);
}
async function playNext() {
  if (voice || !queue.length) return;
  voice = 'loading';
  const item = queue.shift(), buffer = await load(item.text);
  if (voice !== 'loading') return;                  // radio was switched off meanwhile
  if (!buffer) { voice = null; item.onStart?.(6); return; }
  burst({ freq: 2400, type: 'bandpass', vol: 0.3, dur: 0.09 });
  voice = ctx.createBufferSource(); voice.buffer = buffer; voice.connect(radioIn);
  voice.onended = () => { voice = null; burst({ freq: 1900, type: 'bandpass', vol: 0.22, dur: 0.14 }); playNext(); };
  voice.start(ctx.currentTime + 0.12);
  item.onStart?.(buffer.duration + 1);
}
export function speak(text, onStart) {
  if (!ctx) return onStart?.(6);
  if (queue.length > 1) return;
  queue.push({ text, onStart }); playNext();
}
export function radioOff() {
  queue = [];
  if (voice && voice !== 'loading') { voice.onended = null; voice.stop(); }
  voice = null;
}

const set = (p, v, t = 0.3) => p.setTargetAtTime(v, ctx.currentTime, t);
export function ambience({ wind = 0.2, fire = 0, radio = 0, dread = 0 }, t) {
  if (!ctx) return;
  const swell = 0.8 + 0.25 * Math.sin(t * 0.37) + 0.15 * Math.sin(t * 1.13);
  set(windGain.gain, wind * swell * (windRec ? 0.3 : 1));      // with the recording in, the synth only adds body
  if (windRec) set(windRec.gain, Math.min(1.1, wind * swell * 0.9), 0.5);
  set(windFilter.frequency, 260 + wind * 500 + 120 * Math.sin(t * 0.23));
  const gust = Math.max(0, Math.sin(t * 0.41) * Math.sin(t * 0.17 + 1.3));        // gusts come and go
  set(whistleGain.gain, wind * gust * gust * (windRec ? 0.2 : 0.5), 0.5);
  set(whistleFilter.frequency, 650 + gust * 500 + 60 * Math.sin(t * 2.3), 0.2);
  if (t > creakAt && fire > 0) {                                                  // indoors, the old tower settles
    creakAt = t + 7 + Math.random() * 16 - Math.min(5, wind * 6);
    burst({ freq: 260 + Math.random() * 300, type: 'bandpass', q: 14, vol: 0.1 + wind * 0.15, dur: 0.35 + Math.random() * 0.5, pan: Math.random() * 1.6 - 0.8 });
  }
  set(fireGain.gain, fireRec ? 0 : fire * 0.55, 0.4);
  if (fireRec) set(fireRec.gain, fire * 0.8, 0.4);
  set(staticGain.gain, radio * (voice ? 0.05 : 0.014), 0.08);
  set(droneGain.gain, dread * 0.12, 1.5);
}
function burst({ freq = 200, q = 1, type = 'lowpass', vol = 0.5, dur = 0.2, delay = 0, pan = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  src.connect(f).connect(g).connect(p).connect(master); src.start(t, Math.random() * 3, dur + 0.05);
  if (echo && freq < 800) p.connect(echo);
}
function tone(freq, dur, vol = 0.2, delay = 0, type = 'sine', slide = 1) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  // boots on the outside stairs: each step a thump and the groan of a tread
  footfalls: (n = 2, vol = 0.3, gap = 0.7) => {
    for (let i = 0; i < n; i++) {
      const at = i * gap;
      burst({ freq: 130 + Math.random() * 60, vol: vol * 1.6, dur: 0.2, delay: at, pan: 0.5 });
      tone(70, 0.16, vol * 0.5, at);
      tone(260 + Math.random() * 120, 0.3, vol * 0.07, at + 0.08, 'sawtooth', 0.75);
    }
  },
  step: (snow) => {
    const loaded = snow ? STEPS.filter((n) => samples[n] && n !== lastStep) : [];
    if (loaded.length) {
      lastStep = loaded[Math.floor(Math.random() * loaded.length)];
      play(samples[lastStep], { vol: 0.4 + Math.random() * 0.1, rate: 0.92 + Math.random() * 0.16 });
    } else if (snow) {                // heel, then a scatter of tiny grains breaking
      burst({ freq: 420, vol: 0.16, dur: 0.11 });
      for (let i = 0; i < 9; i++) burst({ freq: 900 + Math.random() * 2600, type: 'bandpass', q: 1.6, vol: 0.03 + Math.random() * 0.07, dur: 0.02 + Math.random() * 0.03, delay: 0.01 + i * 0.014 + Math.random() * 0.01 });
    } else {                          // boot on plank, sometimes with a complaint from the board
      burst({ freq: 190 + Math.random() * 110, vol: 0.32, dur: 0.1 }); burst({ freq: 1800, type: 'bandpass', vol: 0.04, dur: 0.03 });
      if (Math.random() < 0.18) burst({ freq: 420 + Math.random() * 260, type: 'bandpass', q: 16, vol: 0.09, dur: 0.22, delay: 0.05 });
    }
  },
  knock: (n = 3, pan = 0) => { for (let i = 0; i < n; i++) { burst({ freq: 190, vol: 0.9, dur: 0.18, delay: i * 0.42, pan }); tone(85, 0.15, 0.3, i * 0.42); } },
  stairs: (n = 6) => { for (let i = 0; i < n; i++) { burst({ freq: 150 + i * 25, vol: 0.18 + i * 0.09, dur: 0.22, delay: i * 0.75 }); tone(300 + Math.random() * 90, 0.25, 0.02, i * 0.75 + 0.08, 'sawtooth', 0.8); } },
  creak: (pan = 0) => { tone(210 + Math.random() * 120, 0.9, 0.035, 0, 'sawtooth', 0.7); burst({ freq: 600, type: 'bandpass', q: 8, vol: 0.12, dur: 0.7, pan }); },
  rattle: () => { for (let i = 0; i < 9; i++) burst({ freq: 2200, type: 'bandpass', q: 5, vol: 0.35, dur: 0.06, delay: i * 0.09 + Math.random() * 0.04 }); },
  thunder: () => { burst({ freq: 130, vol: 1.4, dur: 3 }); burst({ freq: 900, vol: 0.4, dur: 0.4 }); },
  wood: () => { burst({ freq: 700, vol: 0.5, dur: 0.12 }); burst({ freq: 350, vol: 0.4, dur: 0.15, delay: 0.1 }); },
  shutter: () => { burst({ freq: 420, vol: 0.7, dur: 0.25 }); tone(130, 0.2, 0.15, 0, 'triangle', 0.6); },
  click: () => burst({ freq: 3000, type: 'highpass', vol: 0.15, dur: 0.04 }),
  chop: (clean) => { burst({ freq: clean ? 900 : 2200, type: clean ? 'lowpass' : 'bandpass', vol: clean ? 0.9 : 0.25, dur: clean ? 0.16 : 0.07 }); if (clean) tone(120, 0.14, 0.3, 0, 'triangle', 0.6); },
  crash: () => { burst({ freq: 240, vol: 1.3, dur: 0.9 }); burst({ freq: 1500, type: 'bandpass', vol: 0.5, dur: 0.6 }); for (let i = 0; i < 5; i++) burst({ freq: 700 + Math.random() * 900, vol: 0.3, dur: 0.08, delay: 0.1 + i * 0.07 }); },
  eat: () => { burst({ freq: 2600, type: 'bandpass', q: 3, vol: 0.25, dur: 0.1 }); for (let i = 0; i < 4; i++) burst({ freq: 500 + Math.random() * 500, vol: 0.25, dur: 0.09, delay: 0.5 + i * 0.33 }); },
  shiver: () => { for (let i = 0; i < 3; i++) burst({ freq: 800, type: 'bandpass', q: 1.5, vol: 0.12, dur: 0.22, delay: i * 0.26 }); },
  beep: () => tone(880, 0.09, 0.05, 0, 'square'),
  howl: () => {
    if (!ctx) return;
    if (samples.wolf) return play(samples.wolf, { vol: 0.3, cutoff: 2200, pan: Math.random() * 1.4 - 0.7 });   // far off
    tone(310, 1.2, 0.035, 0, 'triangle', 1.45); tone(450, 2.4, 0.03, 1.15, 'triangle', 0.7);
  },
  heart: () => { tone(58, 0.16, 0.5); tone(52, 0.16, 0.4, 0.24); },
  // the thing's voice: a torn, rising scream over a chest-deep growl
  shriek: () => {
    if (!ctx) return;
    for (const [f, type, vol] of [[310, 'sawtooth', 0.16], [327, 'sawtooth', 0.13], [655, 'square', 0.06], [71, 'sawtooth', 0.3]]) tone(f, 1.5, vol, 0, type, f < 100 ? 0.8 : 2.1);
    for (let i = 0; i < 14; i++) burst({ freq: 900 + Math.random() * 2400, type: 'bandpass', q: 3, vol: 0.5, dur: 0.1, delay: i * 0.075 });
  },
  breath: () => { burst({ freq: 420, type: 'bandpass', q: 1.2, vol: 0.5, dur: 1.1 }); burst({ freq: 260, type: 'bandpass', q: 2, vol: 0.4, dur: 1.3, delay: 1.15 }); },
  sting: () => { tone(880, 1.6, 0.18, 0, 'sawtooth', 0.12); tone(932, 1.6, 0.18, 0, 'sawtooth', 0.11); burst({ freq: 3000, type: 'bandpass', vol: 0.8, dur: 0.9 }); },
  good: () => { tone(520, 0.25, 0.08); tone(780, 0.35, 0.06, 0.12); },
};
