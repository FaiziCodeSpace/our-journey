"use client";

/** All sounds are made in the browser, so there are no audio files to load. */
const MUTE_KEY = "memory-lane:muted";
let live = null; // { ctx, out }
let sea = null;

export const isMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
};
export function setMuted(on) {
  localStorage.setItem(MUTE_KEY, on ? "1" : "0");
  if (on) stopSea();
}

/** One shared volume and limiter, so big sounds are loud but never crackle. */
export function makeDesk(ctx) {
  const out = ctx.createGain();
  out.gain.value = 1.3;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  out.connect(limiter).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, out, noise };
}

export function desk() {
  if (typeof window === "undefined") return null;
  if (!live) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    live = makeDesk(new AC());
  }
  if (live.ctx.state === "suspended") live.ctx.resume().catch(() => {});
  return live;
}

// Phones keep sound locked until the first touch. Unlock it right then, or
// the first splash (which comes from the network, not a tap) stays silent.
if (typeof window !== "undefined") {
  for (const e of ["pointerdown", "keydown"]) window.addEventListener(e, () => !isMuted() && desk(), { passive: true });
}

function env(d, gain, t, a, h, r) {
  const g = d.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + a);
  g.gain.setValueAtTime(gain, t + a + h);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + r);
  g.connect(d.out);
  return g;
}
function tone(d, { f, to = f, type = "sine", gain = 0.15, at = 0, a = 0.01, h = 0.02, r = 0.2 }) {
  const t = d.ctx.currentTime + at;
  const o = d.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + a + h + r);
  o.connect(env(d, gain, t, a, h, r));
  o.start(t);
  o.stop(t + a + h + r + 0.05);
}
function hiss(d, { from, to = from, gain = 0.3, at = 0, a = 0.01, h = 0.03, r = 0.5, type = "lowpass", q = 1 }) {
  const t = d.ctx.currentTime + at;
  const s = d.ctx.createBufferSource();
  s.buffer = d.noise;
  s.loop = true;
  const f = d.ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + a + h + r);
  s.connect(f).connect(env(d, gain, t, a, h, r));
  s.start(t, Math.random() * 2);
  s.stop(t + a + h + r + 0.05);
}
const chord = (d, notes, gap, o = {}) => notes.forEach((f, i) => tone(d, { f, at: i * gap, type: "triangle", r: 0.35, ...o }));
/** Little rising blips: droplets falling back, or air escaping a wreck. */
const bubbles = (d, n, from, span, gain) => {
  for (let i = 0; i < n; i++) {
    const f = 350 + Math.random() * 900;
    tone(d, { f, to: f * 1.9, gain: gain * (0.5 + Math.random() / 2), at: from + Math.random() * span, a: 0.004, h: 0, r: 0.05 + Math.random() * 0.05 });
  }
};

/* ---- little cartoon voices ----
 * A buzzing "throat" through three filters shaped like a mouth. Changing the
 * filters changes the vowel, which is enough to say na, ha, waah, ooh, mwah. */
const MOUTH = { a: [820, 1250, 2700], o: [470, 850, 2500], u: [330, 750, 2300], e: [520, 1850, 2550], m: [260, 950, 2200] };

function voice(d, { f, to = f, vowel = "a", from = vowel, at = 0, len = 0.2, gain = 0.4, attack = 0.02, wobble = 0, rate = 6, type = "sawtooth" }) {
  const c = d.ctx;
  const t = c.currentTime + at;
  const end = t + len;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, end);
  if (wobble) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = rate;
    depth.gain.value = f * wobble;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(end + 0.1);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, Math.max(t + attack, end - 0.07));
  g.gain.exponentialRampToValueAtTime(0.0001, end + 0.03);
  g.connect(d.out);
  MOUTH[vowel].forEach((hz, i) => {
    const b = c.createBiquadFilter();
    b.type = "bandpass";
    b.Q.value = [5, 8, 10][i];
    b.frequency.setValueAtTime(MOUTH[from][i], t);
    b.frequency.exponentialRampToValueAtTime(hz, t + Math.min(0.09, len * 0.45));
    const level = c.createGain();
    level.gain.value = [1.6, 1.1, 0.5][i];
    o.connect(b).connect(level).connect(g);
  });
  o.start(t);
  o.stop(end + 0.1);
}

/** One sound per emoji. Same names as EMOTES in lib/games/emotes.js. */
const EMOTE_SOUNDS = {
  // "na na na na na!", the playground tune
  tease: (d) => [[392, 0], [392, 0.2], [330, 0.4], [440, 0.6], [392, 0.8], [330, 1.02]].forEach(([f, at], i) => voice(d, { f, from: "m", vowel: "a", at, len: i === 5 ? 0.34 : 0.17, attack: 0.035, gain: 0.55 })),
  laugh: (d) => [0, 1, 2, 3, 4, 5].forEach((i) => {
    hiss(d, { from: 1600, gain: 0.16, at: i * 0.155, a: 0.01, h: 0.01, r: 0.04, type: "bandpass", q: 0.8 });
    voice(d, { f: 400 - i * 24, to: 330 - i * 22, at: 0.03 + i * 0.155, len: 0.1, attack: 0.012, gain: 1.3 });
  }),
  cry: (d) => {
    voice(d, { f: 520, to: 330, from: "u", vowel: "a", len: 0.75, gain: 0.5, attack: 0.09, wobble: 0.05, rate: 7 });
    [0.88, 1.06, 1.24].forEach((at) => voice(d, { f: 470, to: 400, vowel: "u", at, len: 0.09, gain: 0.4 }));
    voice(d, { f: 470, to: 270, from: "u", vowel: "a", at: 1.42, len: 0.65, gain: 0.45, attack: 0.08, wobble: 0.06, rate: 7 });
  },
  angry: (d) => {
    voice(d, { f: 92, to: 118, from: "m", vowel: "e", len: 0.95, gain: 0.75, attack: 0.12, wobble: 0.28, rate: 27 });
    hiss(d, { from: 420, to: 900, gain: 0.16, a: 0.15, h: 0.5, r: 0.3, type: "bandpass", q: 2 });
  },
  scream: (d) => voice(d, { f: 620, to: 1080, from: "e", vowel: "a", len: 1, gain: 0.42, attack: 0.05, wobble: 0.035, rate: 11 }),
  kiss: (d) => {
    voice(d, { f: 240, to: 290, vowel: "m", len: 0.28, gain: 0.5, attack: 0.07 });
    tone(d, { f: 700, to: 2300, gain: 0.4, at: 0.3, a: 0.004, h: 0, r: 0.05 });
    hiss(d, { from: 3400, gain: 0.35, at: 0.3, a: 0.002, h: 0.005, r: 0.035, type: "bandpass", q: 2 });
    voice(d, { f: 330, to: 250, from: "u", vowel: "a", at: 0.35, len: 0.34, gain: 0.5 });
  },
  love: (d) => [0, 0.2, 0.75, 0.95].forEach((at, i) => tone(d, { f: i % 2 ? 72 : 88, to: 42, gain: i % 2 ? 0.55 : 0.75, at, a: 0.008, h: 0.03, r: 0.14, type: "triangle" })),
  ooh: (d) => voice(d, { f: 262, to: 392, from: "u", vowel: "o", len: 0.42, gain: 0.5, attack: 0.08 }) || voice(d, { f: 392, to: 240, from: "o", vowel: "u", at: 0.42, len: 0.55, gain: 0.5, attack: 0.02 }),
  clap: (d) => {
    for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) hiss(d, { from: 1100 + Math.random() * 900, gain: 0.75, at: i * 0.14 + Math.random() * 0.035, a: 0.001, h: 0.004, r: 0.045, type: "bandpass", q: 1.3 });
  },
  party: (d) => {
    hiss(d, { from: 2600, gain: 0.8, a: 0.001, h: 0.004, r: 0.07, type: "highpass" });
    [0.12, 0.42].forEach((at, i) => voice(d, { f: 440, to: i ? 620 : 520, vowel: "e", at, len: i ? 0.55 : 0.2, gain: 0.3, type: "square", wobble: 0.02, rate: 24 }));
    chord(d, [1047, 1319, 1568, 2093], 0.07, { at: 0, gain: 0.08 });
  },
  sleep: (d) => [0, 1.25].forEach((at) => {
    voice(d, { f: 74, to: 92, from: "m", vowel: "o", at, len: 0.6, gain: 0.7, attack: 0.2, wobble: 0.2, rate: 21 });
    tone(d, { f: 1150, to: 620, gain: 0.07, at: at + 0.68, a: 0.1, h: 0.1, r: 0.28 });
  }),
  poop: (d) => voice(d, { f: 130, to: 66, from: "o", vowel: "u", len: 0.62, gain: 1, attack: 0.015, wobble: 0.3, rate: 31 }) || voice(d, { f: 105, to: 82, vowel: "u", at: 0.7, len: 0.12, gain: 0.9, wobble: 0.3, rate: 36 }),
};

export const SOUNDS = {
  ...EMOTE_SOUNDS,
  tock: (d) => {
    hiss(d, { from: 1500, gain: 1.6, a: 0.001, h: 0.004, r: 0.04, type: "bandpass", q: 3 });
    tone(d, { f: 760, to: 560, gain: 0.5, a: 0.001, h: 0, r: 0.045 });
  },
  tickClock: (d) => {
    hiss(d, { from: 2600, gain: 1.6, a: 0.001, h: 0.004, r: 0.035, type: "bandpass", q: 3 });
    tone(d, { f: 1250, to: 980, gain: 0.45, a: 0.001, h: 0, r: 0.035 });
  },
  seal: (d) => {
    tone(d, { f: 190, to: 90, gain: 0.5, a: 0.002, r: 0.1 });
    hiss(d, { from: 3200, to: 900, gain: 0.5, a: 0.002, h: 0.01, r: 0.12, type: "bandpass", q: 1 });
  },
  paper: (d) => [0, 0.09, 0.2, 0.33].forEach((at) => hiss(d, { from: 3000 + Math.random() * 2500, to: 5200, gain: 0.3, at, a: 0.02, h: 0.01, r: 0.09, type: "bandpass", q: 0.7 })),
  tap: (d) => tone(d, { f: 520, to: 700, gain: 0.07, r: 0.06 }),
  nope: (d) => tone(d, { f: 240, to: 170, type: "triangle", gain: 0.16, r: 0.14 }),
  launch: (d) => {
    tone(d, { f: 150, to: 45, gain: 0.5, r: 0.3 });
    hiss(d, { from: 500, to: 3200, gain: 0.35, a: 0.04, h: 0.25, r: 0.75, type: "bandpass", q: 0.8 });
    tone(d, { f: 1500, to: 480, gain: 0.05, at: 0.45, a: 0.15, h: 0.1, r: 0.45 }); // whistle coming down
  },
  boom: (d) => {
    hiss(d, { from: 7000, to: 900, gain: 0.7, a: 0.002, h: 0.01, r: 0.12, type: "highpass" });
    hiss(d, { from: 2600, to: 70, gain: 1, a: 0.004, h: 0.08, r: 1.3 });
    tone(d, { f: 130, to: 28, gain: 0.9, a: 0.004, h: 0.05, r: 0.9 });
    for (let i = 0; i < 7; i++) hiss(d, { from: 1800, to: 500, gain: 0.12, at: 0.35 + Math.random() * 0.8, a: 0.003, h: 0, r: 0.07, type: "bandpass", q: 3 });
  },
  splash: (d) => {
    tone(d, { f: 210, to: 48, gain: 0.7, a: 0.004, h: 0.02, r: 0.28 }); // the plunge
    hiss(d, { from: 700, to: 2600, gain: 1.2, a: 0.015, h: 0.08, r: 0.55, type: "bandpass", q: 0.5 }); // water thrown up
    hiss(d, { from: 5200, to: 2200, gain: 0.55, at: 0.18, a: 0.12, h: 0.12, r: 1, type: "bandpass", q: 0.4 }); // spray raining back
    bubbles(d, 16, 0.3, 0.9, 0.1);
  },
  sink: (d) => {
    hiss(d, { from: 900, to: 45, gain: 0.9, a: 0.03, h: 0.4, r: 1.8 });
    tone(d, { f: 175, to: 58, type: "sawtooth", gain: 0.13, a: 0.2, h: 0.3, r: 1.5 }); // steel groaning
    tone(d, { f: 232, to: 71, type: "sawtooth", gain: 0.08, at: 0.25, a: 0.2, h: 0.2, r: 1.5 });
    bubbles(d, 34, 0.8, 1.9, 0.12);
  },
  sonar: (d) => [0, 0.55].forEach((at, i) => tone(d, { f: 1250, to: 1190, gain: 0.3 / (i + 1), at, r: 0.9 })),
  jet: (d) => {
    hiss(d, { from: 300, to: 1700, gain: 0.7, a: 0.8, h: 0.15, r: 1, type: "bandpass", q: 0.7 });
    tone(d, { f: 320, to: 190, type: "sawtooth", gain: 0.05, a: 0.7, h: 0.2, r: 0.9 });
  },
  card: (d) => hiss(d, { from: 2500, to: 5200, gain: 0.6, a: 0.005, h: 0.01, r: 0.09, type: "bandpass" }),
  uno: (d) => chord(d, [523, 659, 784], 0.08, { gain: 0.2 }),
  ouch: (d) => tone(d, { f: 330, to: 130, type: "sawtooth", gain: 0.12, r: 0.35 }),
  turn: (d) => chord(d, [659, 988], 0.11, { gain: 0.24, r: 0.4 }),
  tick: (d) => tone(d, { f: 880, gain: 0.14, r: 0.08 }),
  match: (d) => chord(d, [523, 659, 784, 1047], 0.09, { gain: 0.2 }),
  miss: (d) => chord(d, [330, 262], 0.16, { gain: 0.2 }),
  pop: (d) => tone(d, { f: 420, to: 900, gain: 0.2, r: 0.08 }),
  start: (d) => chord(d, [392, 523, 659], 0.1, { gain: 0.2 }),
  win: (d) => chord(d, [523, 659, 784, 1047, 784, 1047], 0.13, { gain: 0.24 }),
  lose: (d) => chord(d, [392, 349, 311, 262], 0.2, { gain: 0.18 }),
};

export const sfx = Object.fromEntries(
  Object.entries(SOUNDS).map(([name, play]) => [name, () => {
    if (isMuted()) return;
    const d = desk();
    if (d) play(d);
  }])
);

/** Soft waves in the background while Battleship is open. */
export function startSea() {
  if (sea || isMuted()) return;
  const d = desk();
  if (!d) return;
  const s = d.ctx.createBufferSource();
  s.buffer = d.noise;
  s.loop = true;
  const f = d.ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 520;
  const g = d.ctx.createGain();
  g.gain.value = 0.045;
  const swell = d.ctx.createOscillator();
  swell.frequency.value = 0.13;
  const depth = d.ctx.createGain();
  depth.gain.value = 0.028;
  swell.connect(depth).connect(g.gain);
  s.connect(f).connect(g).connect(d.out);
  s.start();
  swell.start();
  sea = [s, swell];
}
export function stopSea() {
  sea?.forEach((n) => n.stop());
  sea = null;
}
