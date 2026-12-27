import { Ghosts } from "../water/audio";

const R = Math.random;

/** The hum, the carpet, and the things that share it with you. */
export class Hum extends Ghosts {
  startBed(dread, style) {
    this.stopBed();
    if (this.off) return;
    const { ctx, noise } = this.d;
    const to = this.spot({ gain: 0.0001, echo: 0.15 });
    to.gain.exponentialRampToValueAtTime(0.42, ctx.currentTime + 2);
    const nodes = [];
    const lamps = { yellow: 1, concrete: 0.5, office: 0, pool: 0.25 }[style];
    // mains buzz: the sound of this place
    for (const [f, v] of [[120, 0.1], [240, 0.045], [361, 0.02]]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.value = v * lamps;
      o.connect(lp).connect(g).connect(to);
      o.start();
      nodes.push(o);
    }
    [36, 36.6 + dread].forEach((f) => {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.12 + dread * 0.3;
      o.connect(g).connect(to);
      o.start();
      nodes.push(o);
    });
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "lowpass";
    bp.frequency.value = style === "pool" ? 700 : 260;
    const ag = ctx.createGain();
    ag.gain.value = 0.09;
    air.connect(bp).connect(ag).connect(to);
    air.start();
    nodes.push(air);
    this.beds = [{ to, nodes }];
  }
  /** Plaster feet, dragged. */
  scrape(gain, pan) {
    if (this.off) return;
    const to = this.spot({ gain, pan, echo: 0.6 });
    this.hiss(to, { from: 1100 + R() * 700, end: 500, q: 2.5, gain: 0.8, a: 0.03, h: 0.1, r: 0.14 });
    this.tone(to, { f: 95, end: 55, gain: 0.5, at: 0.16, a: 0.003, h: 0.01, r: 0.09 });
  }
  skitter(gain, pan) {
    if (this.off) return;
    const to = this.spot({ gain, pan, echo: 0.5 });
    for (let i = 0; i < 4; i++) this.hiss(to, { at: i * 0.055 + R() * 0.02, from: 2400 + R() * 1800, end: 900, q: 4, gain: 0.6, a: 0.001, h: 0.004, r: 0.03 });
  }
  giggle(pan) {
    if (this.off) return;
    const to = this.spot({ gain: 0.4, pan, echo: 1 });
    for (let i = 0; i < 7; i++) this.tone(to, { f: 640 + R() * 220 - i * 26, end: 480, type: "triangle", at: i * 0.11, a: 0.01, h: 0.02, r: 0.06, gain: 0.3, wob: 0.06, rate: 24 });
  }
  wrong() {
    if (this.off) return;
    const to = this.spot({ gain: 0.7, echo: 0.6 });
    for (const at of [0, 0.28]) this.tone(to, { f: 140, type: "square", at, a: 0.004, h: 0.16, r: 0.05, gain: 0.3 });
  }
  key() {
    if (this.off) return;
    this.tone(this.spot({ gain: 0.4, echo: 0.1 }), { f: 1180, gain: 0.25, a: 0.002, h: 0.03, r: 0.05 });
  }
  ping(pan) {
    if (this.off) return;
    const to = this.spot({ gain: 0.6, pan, echo: 0.5 });
    [880, 1320].forEach((f, i) => this.tone(to, { f, at: i * 0.12, gain: 0.25, a: 0.004, h: 0.05, r: 0.35 }));
  }
  blackout() {
    if (this.off) return;
    const to = this.spot({ gain: 0.8, echo: 1 });
    this.tone(to, { f: 110, end: 25, gain: 0.8, a: 0.004, h: 0.05, r: 0.8 });
    this.hiss(to, { from: 3000, end: 300, gain: 0.4, a: 0.002, h: 0.02, r: 0.2 });
  }
}
