"use client";

import { desk, isMuted } from "@/lib/sfx";

/**
 * Everything you hear in Still Water, made from scratch in the browser.
 * Most of the fear is in here: wear headphones, it pans left and right.
 */
const R = Math.random;

export class Ghosts {
  constructor() {
    this.d = desk();
    this.beds = [];
    if (!this.d) return;
    const { ctx } = this.d;
    this.out = ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(this.d.out);
    // a big tiled hall: 3.4 seconds of echo
    const len = Math.floor(ctx.sampleRate * 3.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const a = ir.getChannelData(c);
      let low = 0;
      for (let i = 0; i < len; i++) {
        low += (R() * 2 - 1 - low) * (0.5 - 0.4 * (i / len)); // echoes get duller as they fade
        a[i] = low * (1 - i / len) ** 3.2;
      }
    }
    this.hall = ctx.createConvolver();
    this.hall.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.85;
    this.hall.connect(wet).connect(this.out);
  }

  get off() {
    return !this.d || isMuted();
  }

  /** A little chain: volume, stereo place, echo. Returns the thing to plug into. */
  spot({ gain = 1, pan = 0, echo = 0.4 }) {
    const { ctx } = this.d;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p);
    p.connect(this.out);
    const send = ctx.createGain();
    send.gain.value = echo;
    p.connect(send).connect(this.hall);
    return g;
  }

  tone(to, { f, end = f, type = "sine", at = 0, a = 0.01, h = 0.02, r = 0.3, gain = 0.3, wob = 0, rate = 6 }) {
    const { ctx } = this.d;
    const t = ctx.currentTime + at;
    const stop = t + a + h + r;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(15, end), stop);
    if (wob) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = rate;
      lg.gain.value = f * wob;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(stop);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + a);
    g.gain.setValueAtTime(gain, t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, stop);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(stop + 0.05);
  }

  hiss(to, { from, end = from, type = "bandpass", q = 1, at = 0, a = 0.01, h = 0.02, r = 0.3, gain = 0.3 }) {
    const { ctx, noise } = this.d;
    const t = ctx.currentTime + at;
    const stop = t + a + h + r;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(end, stop);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + a);
    g.gain.setValueAtTime(gain, t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, stop);
    s.connect(f).connect(g).connect(to);
    s.start(t, R() * 2);
    s.stop(stop + 0.05);
  }

  /* ---- the hall itself ---- */
  startBed(dread) {
    this.stopBed();
    if (this.off) return;
    const { ctx, noise } = this.d;
    const to = this.spot({ gain: 0.0001, echo: 0.5 });
    to.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 3);
    const nodes = [];
    // two almost-equal low notes beat against each other: a slow, sick pulse
    [41, 41.7, 61.4 + dread * 2.2].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? "sawtooth" : "sine";
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 90 + dread * 130;
      const g = ctx.createGain();
      g.gain.value = i < 2 ? 0.16 + dread * 0.12 : 0.1;
      o.connect(lp).connect(g).connect(to);
      o.start();
      nodes.push(o);
    });
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 320;
    bp.Q.value = 0.8;
    const ag = ctx.createGain();
    ag.gain.value = 0.07;
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.07;
    const sg = ctx.createGain();
    sg.gain.value = 180;
    swell.connect(sg).connect(bp.frequency);
    air.connect(bp).connect(ag).connect(to);
    air.start();
    swell.start();
    nodes.push(air, swell);
    this.beds = [{ to, nodes }];
  }
  stopBed() {
    for (const { to, nodes } of this.beds) {
      to.gain.setTargetAtTime(0.0001, this.d.ctx.currentTime, 0.4);
      setTimeout(() => nodes.forEach((n) => n.stop()), 2500);
    }
    this.beds = [];
  }

  drip() {
    if (this.off) return;
    const to = this.spot({ gain: 0.25 + R() * 0.3, pan: R() * 2 - 1, echo: 1.2 });
    const f = 900 + R() * 1300;
    this.tone(to, { f, end: f * 1.7, gain: 0.35, a: 0.002, h: 0, r: 0.06 });
  }
  /** Words you can almost make out. */
  whisper(pan) {
    if (this.off) return;
    const to = this.spot({ gain: 0.5, pan, echo: 0.8 });
    let at = 0;
    for (let i = 0; i < 6 + R() * 5; i++) {
      const len = 0.06 + R() * 0.15;
      this.hiss(to, { from: 1300 + R() * 2600, end: 900 + R() * 2400, q: 3.5, at, a: 0.03, h: len, r: 0.08, gain: 0.5 });
      at += len + 0.07 + R() * 0.1;
    }
  }
  creak(pan) {
    if (this.off) return;
    const to = this.spot({ gain: 0.35, pan, echo: 1 });
    this.tone(to, { f: 140 + R() * 90, end: 90 + R() * 60, type: "sawtooth", a: 0.2, h: 0.3, r: 0.8, gain: 0.12, wob: 0.18, rate: 9 + R() * 8 });
  }
  /** A broken music box, a few slow notes of its own small tune. */
  musicBox(step) {
    if (this.off) return;
    const tune = [0, 3, 7, 10, 7, 3, 2, 5, 8, 7, 2, -1];
    const to = this.spot({ gain: 0.3, pan: Math.sin(step) * 0.7, echo: 1.3 });
    const f = 622 * 2 ** (tune[step % tune.length] / 12) * (1 + (R() - 0.5) * 0.012);
    this.tone(to, { f, gain: 0.3, a: 0.003, h: 0, r: 1.3, type: "triangle" });
    this.tone(to, { f: f * 3.01, gain: 0.07, a: 0.002, h: 0, r: 0.4 });
  }

  /* ---- you ---- */
  step(wet) {
    if (this.off) return;
    const to = this.spot({ gain: 0.3, pan: (R() - 0.5) * 0.3, echo: 0.35 });
    this.hiss(to, { from: 420 + R() * 260, end: 200, gain: 0.5, a: 0.003, h: 0.005, r: 0.06, q: 1.2 });
    if (wet) this.tone(to, { f: 500 + R() * 300, end: 900, gain: 0.12, a: 0.003, h: 0, r: 0.05 });
  }
  land() {
    if (this.off) return;
    const to = this.spot({ gain: 0.5, echo: 0.5 });
    this.tone(to, { f: 130, end: 52, gain: 0.6, a: 0.003, h: 0.01, r: 0.13 });
    this.hiss(to, { from: 700, end: 240, gain: 0.35, a: 0.003, h: 0.01, r: 0.08 });
  }
  splash(gain, pan) {
    if (this.off) return;
    const to = this.spot({ gain, pan, echo: 0.9 });
    this.tone(to, { f: 200, end: 45, gain: 0.9, a: 0.004, h: 0.03, r: 0.3 });
    this.hiss(to, { from: 700, end: 2600, gain: 1.2, a: 0.012, h: 0.08, r: 0.55, q: 0.5 });
    this.hiss(to, { from: 5000, end: 2000, gain: 0.5, at: 0.18, a: 0.12, h: 0.12, r: 1, q: 0.4 });
  }
  wade(gain, pan) {
    if (this.off) return;
    const to = this.spot({ gain, pan, echo: 0.7 });
    this.hiss(to, { from: 380, end: 1300, gain: 0.7, a: 0.06, h: 0.06, r: 0.24, q: 0.8 });
    this.tone(to, { f: 300 + R() * 200, end: 700, gain: 0.1, at: 0.12, a: 0.004, h: 0, r: 0.07 });
  }
  rumble(pan) {
    if (this.off) return;
    const to = this.spot({ gain: 0.6, pan, echo: 0.6 });
    this.hiss(to, { from: 260, end: 90, type: "lowpass", gain: 0.9, a: 0.02, h: 0.3, r: 0.5 });
  }
  heart(k) {
    if (this.off) return;
    const to = this.spot({ gain: 0.35 + k * 0.75, echo: 0.05 });
    this.tone(to, { f: 74, end: 38, gain: 0.95, a: 0.008, h: 0.03, r: 0.13 });
    this.tone(to, { f: 62, end: 36, gain: 0.7, at: 0.19, a: 0.008, h: 0.02, r: 0.12 });
  }
  chime() {
    if (this.off) return;
    const to = this.spot({ gain: 0.6, echo: 1 });
    [523, 659, 988].forEach((f, i) => this.tone(to, { f, at: i * 0.11, gain: 0.25, a: 0.01, h: 0.05, r: 0.9, type: "triangle" }));
  }

  /* ---- it ---- */
  breath(gain, pan) {
    if (this.off) return;
    const to = this.spot({ gain, pan, echo: 0.6 });
    this.hiss(to, { from: 380, end: 620, q: 2.2, a: 0.45, h: 0.15, r: 0.35, gain: 0.55 });
    this.hiss(to, { from: 560, end: 210, q: 2.6, at: 1, a: 0.25, h: 0.2, r: 0.8, gain: 0.7 });
    // wet clicking at the back of the throat
    for (let i = 0; i < 9; i++) this.tone(to, { f: 95 + R() * 40, end: 60, type: "square", at: 1.05 + i * 0.075 + R() * 0.03, a: 0.002, h: 0, r: 0.022, gain: 0.35 });
  }
  scream(gain, pan, len = 1.3) {
    if (this.off) return;
    const { ctx } = this.d;
    const to = this.spot({ gain, pan, echo: 0.8 });
    // through a mouth shape, then crushed, so it sounds torn
    const curve = new Float32Array(256).map((_, i) => Math.tanh((i / 128 - 1) * 5));
    const tear = ctx.createWaveShaper();
    tear.curve = curve;
    const throat = [720, 1450, 2900].map((f, i) => {
      const b = ctx.createBiquadFilter();
      b.type = "bandpass";
      b.frequency.value = f;
      b.Q.value = 3;
      const g = ctx.createGain();
      g.gain.value = [1, 0.9, 0.6][i];
      b.connect(g).connect(to);
      tear.connect(b);
      return b;
    });
    setTimeout(() => throat.forEach((b) => b.disconnect()), (len + 1) * 1000);
    for (const [f, e] of [[330, 760], [347, 820], [510, 1130]]) this.tone(tear, { f, end: e, type: "sawtooth", a: 0.05, h: len * 0.5, r: len * 0.5, gain: 0.34, wob: 0.06, rate: 23 + R() * 9 });
    this.hiss(to, { from: 1800, end: 3600, q: 0.7, a: 0.03, h: len * 0.5, r: len * 0.4, gain: 0.4 });
  }
  /** It has heard something. */
  sting(pan) {
    if (this.off) return;
    const to = this.spot({ gain: 0.9, echo: 0.9 });
    this.tone(to, { f: 58, end: 27, gain: 1, a: 0.01, h: 0.25, r: 1.3 });
    [311, 329.6, 349.2, 466].forEach((f) => this.tone(to, { f, end: f * 1.06, type: "sawtooth", a: 0.02, h: 0.12, r: 1, gain: 0.05 }));
    this.scream(0.55, pan, 0.8);
  }
  pickup() {
    if (this.off) return;
    const to = this.spot({ gain: 0.6, echo: 0.3 });
    this.hiss(to, { from: 2600, end: 900, gain: 0.35, a: 0.002, h: 0.02, r: 0.07, q: 1.5 });
    [740, 1110].forEach((f, i) => this.tone(to, { f, at: 0.05 + i * 0.07, gain: 0.16, a: 0.004, h: 0.03, r: 0.3, type: "triangle" }));
  }
  press() {
    if (this.off) return;
    const to = this.spot({ gain: 0.8, echo: 0.5 });
    this.tone(to, { f: 150, end: 62, gain: 0.7, a: 0.003, h: 0.03, r: 0.16 });
    this.hiss(to, { from: 1500, end: 400, gain: 0.4, a: 0.002, h: 0.02, r: 0.08, q: 1 });
  }
  /** Rusty bars going up. */
  gate() {
    if (this.off) return;
    const to = this.spot({ gain: 0.9, echo: 0.9 });
    this.tone(to, { f: 58, end: 44, gain: 0.7, a: 0.02, h: 1.3, r: 0.6, type: "sawtooth" });
    for (let i = 0; i < 13; i++) this.hiss(to, { at: i * 0.13, from: 2100 + R() * 1500, end: 800, gain: 0.3, a: 0.002, h: 0.015, r: 0.09, q: 6 });
  }
  caught() {
    if (this.off) return;
    this.scream(1.25, 0, 1.2);
    const to = this.spot({ gain: 1, echo: 0.5 });
    this.tone(to, { f: 95, end: 24, gain: 1, a: 0.004, h: 0.2, r: 1 });
    this.hiss(to, { from: 3500, end: 300, gain: 0.9, a: 0.003, h: 0.15, r: 0.7, q: 0.4 });
  }
  dawn() {
    if (this.off) return;
    const to = this.spot({ gain: 0.7, echo: 1 });
    [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(to, { f, at: i * 0.32, gain: 0.16, a: 0.5, h: 1.6, r: 2.6, type: "triangle" }));
  }

  close() {
    if (!this.d) return;
    this.stopBed();
    const { out, hall } = this;
    setTimeout(() => {
      hall.disconnect();
      out.disconnect();
    }, 3000);
  }
}
