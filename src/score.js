// The original score and the living soundscape, both generated in code. A slow piano in a minor mode by day,
// bowed pads at night that sour as danger rises, a pulse when something is hunting you; ravens, an owl,
// the lake ice groaning, trees cracking in the cold, the stovepipe ticking. M turns the music off.
let ctx, music, space, world, pad, padFilter, padGain, sour, on = true;
let nextNote = 2, nextChord = 0, nextPulse = 0, nextWild = 6, nextTick = 3, chordAt = 0;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const DAY = [57, 60, 62, 64, 67, 69, 72, 74, 76];                                  // A minor, pentatonic-ish
const CHORDS = [[45, 52, 57, 60], [41, 48, 57, 60], [38, 45, 53, 57], [40, 47, 55, 59], [45, 52, 60, 64], [43, 50, 55, 59]];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function initScore(context, out) {
  if (ctx) return;
  ctx = context;
  music = ctx.createGain(); music.gain.value = 0.9; music.connect(out);
  world = ctx.createGain(); world.connect(out);
  // a long, dark hall
  space = ctx.createConvolver();
  const ir = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * 0.35; d[i] = low * (1 - i / d.length) ** 2.6; } }
  space.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.55; space.connect(wet).connect(out);
  // the music's own echo hangs off the music bus, so muting or pausing silences all of it
  const hall = ctx.createConvolver(); hall.buffer = ir;
  const hallWet = ctx.createGain(); hallWet.gain.value = 0.45; music.connect(hall).connect(hallWet).connect(out);
  // four voices of detuned strings, always sounding, retuned at each chord change
  padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 420; padFilter.Q.value = 0.6;
  padGain = ctx.createGain(); padGain.gain.value = 0;
  padFilter.connect(padGain); padGain.connect(music);
  pad = CHORDS[0].map((n) => [-7, 6].map((cents) => {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = cents;
    const g = ctx.createGain(); g.gain.value = 0.045; o.connect(g).connect(padFilter); o.start(); return o;
  }));
  sour = ctx.createGain(); sour.gain.value = 0;                                    // a high, wrong note
  for (const f of [hz(81), hz(82) * 1.003]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(sour); o.start(); }
  sour.connect(music);
}

function voice(freq, { vol = 0.1, attack = 0.01, decay = 2, type = 'sine', pan = 0, slide = 1, wet = 0.8, to = music, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + attack + decay);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  p.pan.value = pan; o.connect(g).connect(p); p.connect(to);
  if (to === world) { const send = ctx.createGain(); send.gain.value = wet; p.connect(send).connect(space); }   // the wild echoes off the valley
  o.start(t); o.stop(t + attack + decay + 0.1);
}
const piano = (midi, vol, pan, delay = 0) => {
  for (const [mult, level, decay] of [[1, 1, 3.2], [2.003, 0.32, 1.7], [3.01, 0.1, 0.8]]) voice(hz(midi) * mult, { vol: vol * level, decay, pan, delay, type: mult === 1 ? 'triangle' : 'sine' });
};

// ---------- the wild ----------
const raven = () => { const pan = rand(-0.8, 0.8); for (let i = 0; i < pick([2, 3]); i++) voice(rand(520, 600), { vol: 0.02, attack: 0.02, decay: 0.19, type: 'sawtooth', slide: 0.72, pan, delay: i * 0.34, to: world, wet: 0.5 }); };
const owl = () => { const pan = rand(-0.9, 0.9); [[0, 0.3], [0.45, 0.18], [0.72, 0.5]].forEach(([at, len]) => voice(345, { vol: 0.035, attack: 0.08, decay: len, pan, delay: at, slide: 0.94, to: world, wet: 1 })); };
const lakeIce = () => {                                                           // the ice sings and complains
  const pan = rand(-0.7, 0.7);
  voice(rand(900, 1500), { vol: 0.022, attack: 0.005, decay: 1.3, slide: 0.12, pan, to: world, wet: 1.2 });
  voice(rand(55, 80), { vol: 0.09, attack: 0.15, decay: 2.2, slide: 0.7, pan, delay: 0.3, to: world, wet: 0.9 });
};
const treeCrack = () => { const pan = rand(-1, 1); voice(rand(190, 320), { vol: 0.07, attack: 0.003, decay: 0.09, type: 'square', slide: 0.4, pan, to: world, wet: 1.4 }); };

export function scoreUpdate({ night = false, dread = 0, outdoors = false, storm = 0, stove = 0, hunted = false, over = false, playing = false }) {
  if (!ctx) return;
  const t = ctx.currentTime, set = (p, v, k = 1.5) => p.setTargetAtTime(v, t, k);
  set(music.gain, on && playing && !over ? 0.9 : 0, 0.6);
  set(world.gain, playing ? 1 - storm * 0.7 : 0);
  set(padGain.gain, night ? 0.34 + dread * 0.5 : 0.07, 4);
  set(padFilter.frequency, night ? 300 + dread * 900 + (hunted ? 700 : 0) : 520, 3);
  set(sour.gain, hunted ? 0.016 : night ? Math.max(0, dread - 0.45) * 0.014 : 0, hunted ? 0.8 : 4);
  if (!playing) return;
  if (t > nextChord) {                                                             // drift to another chord
    nextChord = t + rand(13, 19);
    chordAt = (chordAt + pick([1, 2, 5])) % CHORDS.length;
    CHORDS[chordAt].forEach((n, i) => pad[i].forEach((o) => o.frequency.setTargetAtTime(hz(n), t, 2.5)));
  }
  if (on && !over && t > nextNote) {                                               // a few notes, then silence
    nextNote = t + (night ? rand(7, 17) : rand(3.5, 9));
    let n = pick(DAY) - (night ? 12 : 0);
    const count = night ? pick([1, 1, 2]) : pick([1, 2, 3, 4]);
    for (let i = 0; i < count; i++) { piano(n, night ? 0.05 : 0.07, rand(-0.4, 0.4), i * rand(0.42, 0.7)); n = pick(DAY) - (night ? 12 : 0); }
    if (night && dread > 0.5 && Math.random() < 0.4) piano(n + 1, 0.04, 0, 0.2);     // one that does not belong
  }
  if (on && !over && (hunted || dread > 0.75) && night && t > nextPulse) {          // drum like a pulse
    nextPulse = t + (hunted ? 0.62 : 1.15);
    voice(62, { vol: hunted ? 0.3 : 0.14, decay: 0.28, slide: 0.55, wet: 0.3 });
  }
  if (t > nextWild) {
    nextWild = t + rand(8, 22);
    if (storm < 0.3) pick(night ? [owl, owl, lakeIce, treeCrack] : [raven, raven, lakeIce, treeCrack])();
  }
  if (!outdoors && stove > 0.05 && t > nextTick) {                                  // hot iron ticking
    nextTick = t + rand(0.6, 4);
    voice(rand(1900, 3200), { vol: 0.012, attack: 0.002, decay: 0.05, pan: 0.6, to: world, wet: 0.2 });
  }
}
export const toggleMusic = () => (on = !on);
