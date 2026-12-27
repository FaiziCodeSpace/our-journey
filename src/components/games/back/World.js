import * as THREE from "three";
import { CEIL, CELL, FLOORS, buildFloor } from "./maze";
import { T, caughtBy, hear, makeFoes, makePlayer, sees, stepFoes, stepPlayer, vanish } from "./sim";
import { Scene, free, glowMap } from "./scene";
import { makeCrawler, makeGrin, makeStiff } from "./models";
import { makePerson } from "../water/models";
import { Hum } from "./audio";
import { getOtherIdentity } from "@/lib/identity";

const STATES = ["roam", "stalk", "still", "hunt", "sniff", "feed", "gone", "wait"];
const STEP = 1 / 60;
const EYE = 1.42;
const BATTERY = 42;
const HOLD = 5; // seconds a lever stays down
const R = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const turn = (a, b, k, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-k * dt));
const r2 = (n) => Math.round(n * 100) / 100;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** One phone's copy of the Backrooms. "me" also runs the things in it. */
export class World {
  constructor(stage, { you, link, hud, report, soft, map }) {
    Object.assign(this, { stage, you, link, hud, report, soft, map });
    this.foe = getOtherIdentity(you);
    this.host = you === "me";
    this.dead = false;
    this.input = { x: 0, z: 0, run: false };
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }));
    this.quality = Math.min(window.devicePixelRatio || 1, 1.75);
    r.setPixelRatio(this.quality);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none";
    stage.prepend(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 90);
    this.camera.rotation.order = "YXZ";
    this.set = new Scene(this.scene, you);
    this.audio = new Hum();
    this.mate = makePerson(this.foe);
    this.mate.root.scale.setScalar(1.32);
    this.mate.root.traverse((o) => o.material && this.set.patch(o.material));
    this.scene.add(this.mate.root);
    this.marks = [0, 1].map((i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: (i === 0) === (you === "me") ? "#5B9BF3" : "#ff7fb0", depthTest: false, transparent: true, fog: false }));
      s.visible = false;
      s.renderOrder = 9;
      this.scene.add(s);
      return { s, until: 0 };
    });
    // the scare happens in its own little black room, so no wall can get in the way
    this.stageScene = new THREE.Scene();
    this.stageScene.add(new THREE.HemisphereLight("#ffd9c9", "#300", 1.1));
    const low = new THREE.PointLight("#ffe9d0", 5, 6, 1.5);
    low.position.set(0.25, -0.5, 0.9);
    this.stageScene.add(low);
    this.actor = makeStiff((m) => m);
    this.actorGrin = makeGrin();
    this.stageScene.add(this.actor.root, this.actorGrin.root);
    this.stageCam = new THREE.PerspectiveCamera(58, 1, 0.02, 20);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(stage);
    this.resize();
    this.last = performance.now();
    this.clock = 0;
    this.slow = 0.016;
    this.loop = (t) => {
      if (this.dead) return;
      this.raf = requestAnimationFrame(this.loop);
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      this.frame(dt);
    };
    stage.world = this;
  }

  start(index, seed) {
    this.load(index, seed);
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ------------------------------------------------------------ a floor */
  load(index, seed, attempt = 0) {
    Object.assign(this, { index, seed, attempt });
    this.m = buildFloor(index, seed);
    this.set.load(this.m);
    this.time = 0;
    this.acc = 0;
    this.openedAt = this.clock;
    const side = this.host ? -1 : 1;
    this.me = { p: makePlayer(this.m, side), alive: true, lost: 0, shield: 4, revive: 0 };
    this.look = { yaw: Math.PI, pitch: 0 };
    const o = makePlayer(this.m, -side);
    this.they = { x: o.x, z: o.z, yaw: Math.PI, alive: true, speed: 0, torch: false, hold: -1, heard: false, to: null, stride: 0 };
    this.done = 0; // one bit per thing picked up, the same on both phones
    this.pairs = 0;
    this.seq = 0;
    this.open = this.m.goal === "run";
    this.notes = {};
    this.hold = { i: -1, until: 0 };
    this.battery = BATTERY;
    this.torch = !!this.m.torch;
    this.foes?.forEach((f) => {
      this.scene.remove(f.body.root);
      free(f.body.root);
    });
    this.foes = makeFoes(this.m).map((f) => {
      const body = f.kind === "stare" ? makeStiff(this.set.patch) : f.kind === "grin" ? makeGrin() : makeCrawler(this.set.patch);
      body.root.scale.setScalar(f.kind === "stare" ? 0.98 : f.kind === "chase" ? 1.35 : f.kind === "ears" ? 1.05 : 1);
      this.scene.add(body.root);
      return { ...f, body, sx: f.x, sz: f.z, syaw: f.yaw, still: 0 };
    });
    this.walked = new Set();
    this.scare = 0;
    this.power = 1;
    this.dark = 0;
    this.out = 0;
    this.leaving = false;
    this.marks.forEach((k) => (k.until = 0));
    this.next = { net: 0, hud: 0, map: 0, breath: 2, heart: 0, omen: 12, scrape: 0, mate: 0 };
    this.audio.startBed(this.m.dread, this.m.style);
    this.hud({ title: { n: index + 1, name: this.m.name, line: this.m.line, key: `${seed}-${index}-${attempt}` }, lost: false, fade: false, scare: false, pad: false, said: null });
    this.sendSnap();
  }
  retry(attempt) {
    if (attempt > this.attempt) this.load(this.index, this.seed, attempt);
  }
  get waiting() {
    return !this.they.heard || this.link.silence > (this.link.direct ? 3 : 6);
  }

  /* ------------------------------------------------------------ between the phones */
  sendSnap() {
    const { p, alive } = this.me;
    this.link.sendSnap({
      l: this.index, a: this.attempt, r: this.seed, x: r2(p.x), z: r2(p.z), w: r2(this.look.yaw), v: r2(p.speed),
      b: (alive ? 1 : 0) | (this.torchOn ? 2 : 0) | (this.open ? 4 : 0), d: this.done, q: this.pairs, h: this.hold.until > this.time ? this.hold.i : -1,
      ...(this.host ? { s: this.seq, f: this.foes.flatMap((f) => [r2(f.x), r2(f.z), r2(f.yaw), STATES.indexOf(f.state), r2(f.speed), f.seen ? 1 : 0, r2(f.lit || 0)]) } : {}),
    });
  }
  onSnap(s) {
    if (s.l !== this.index || s.r !== this.seed) return;
    if (s.a > this.attempt) this.retry(this.host ? s.a + 1 : s.a); // someone reopened the game: line both up again
    if (s.a !== this.attempt) return;
    const t = this.they;
    const now = performance.now();
    const gap = t.to ? Math.max(0.03, (now - t.to.at) / 1000) : 1;
    if (!t.heard) Object.assign(t, { x: s.x, z: s.z });
    t.heard = this.met = true;
    t.to = { x: s.x, z: s.z, at: now, vx: t.to ? clamp((s.x - t.to.x) / gap, -5, 5) : 0, vz: t.to ? clamp((s.z - t.to.z) / gap, -5, 5) : 0 };
    Object.assign(t, { yaw: s.w, speed: s.v, alive: !!(s.b & 1), torch: !!(s.b & 2), hold: s.h });
    this.done |= s.d;
    this.pairs |= s.q;
    if (s.b & 4) this.unlock();
    if (this.host || !s.f) return;
    if (s.s !== this.seq) this.progress(s.s);
    this.foes.forEach((f, i) => {
      const [x, z, yaw, st, speed, seen, lit] = s.f.slice(i * 7, i * 7 + 7);
      if (st == null) return;
      if (Math.hypot(x - f.x, z - f.z) > 6) Object.assign(f, { sx: x, sz: z }); // it jumped: don't slide it through walls
      Object.assign(f, { x, z, yaw, state: STATES[st], speed, seen: !!seen, lit, rest: 0 });
    });
  }
  onEvent(e) {
    if (e.l !== this.index || e.a !== this.attempt || e.r !== this.seed) return;
    if (e.k === "noise") {
      if (this.host) hear(this.m, this.foes, e.x, e.z, e.n);
    } else if (e.k === "caught") {
      this.they.alive = false;
      this.audio.scream(0.6, this.pan(e), 0.9);
      if (this.host && this.foes[e.i]) Object.assign(this.foes[e.i], { state: "feed", t: 0 });
    } else if (e.k === "back") {
      this.they.alive = true;
      if (e.by) {
        this.report({ kind: "saved" });
        this.audio.chime();
      }
    } else if (e.k === "retry") this.retry(e.to);
    else if (e.k === "next") this.leave(e.to);
    else if (e.k === "turn") {
      this.spin(e.i);
      if (this.host) this.turned(e.i);
    } else if (e.k === "wrong") {
      this.audio.wrong();
      this.hud({ said: { text: "Wrong one! Start the order again", key: this.clock } });
    } else if (e.k === "mark") this.mark(1, e.x, e.z);
    else if (e.k === "say") {
      this.audio.ping(this.pan(this.they));
      this.hud({ said: { who: this.foe, ...e.note, key: this.clock } });
    }
  }
  tell(k, data = {}) {
    this.link.send(k, { l: this.index, a: this.attempt, r: this.seed, ...data });
  }

  /* ------------------------------------------------------------ puzzles */
  unlock() {
    if (this.open) return;
    this.open = true;
    this.audio.gate();
    this.hud({ pad: false, said: { text: "The exit is open!", key: this.clock } });
  }
  /** The one thing the Use button would do right now. */
  target() {
    const { p, alive } = this.me;
    if (!alive || this.leaving) return null;
    const face = (o, d) => flat(o, p) < d && (-Math.sin(this.look.yaw) * (o.x - p.x) - Math.cos(this.look.yaw) * (o.z - p.z)) / (flat(o, p) || 1) > 0.35 && sees(this.m, p, inFront(o));
    for (const it of this.m.items) {
      if (it.kind === "lever" && !(this.pairs & (1 << it.pair)) && face(it, 1.9)) return { do: "lever", i: it.i, label: "Pull" };
      if (it.kind === "valve" && !this.open && face(it, 1.9)) return { do: "valve", i: it.i, label: "Turn" };
    }
    if (this.m.goal === "code" && !this.open && face(this.m.door, 2.3)) return { do: "code", label: "Enter code" };
    return null;
  }
  use() {
    const t = this.target();
    if (!t || this.waiting) return;
    if (t.do === "code") return this.hud({ pad: true });
    if (t.do === "lever") {
      this.hold = { i: t.i, until: this.time + HOLD };
      this.audio.press();
    } else {
      this.spin(t.i);
      this.tell("turn", { i: t.i });
      if (this.host) this.turned(t.i);
    }
    this.noise(6, "thing");
  }
  spin(i) {
    this.set.items[i].turn = 0.9;
    this.audio.creak(this.pan(this.m.items[i]));
  }
  turned(i) {
    if (this.open) return;
    const right = this.m.items[i].symbol === this.m.order[this.seq];
    if (right) this.progress(this.seq + 1);
    else {
      this.progress(0);
      this.audio.wrong();
      this.tell("wrong");
      this.hud({ said: { text: "Wrong one! Start the order again", key: this.clock } });
    }
  }
  progress(n) {
    if (n > this.seq) this.audio.chime();
    this.seq = n;
    if (n >= this.m.need && this.m.goal === "valve") this.unlock();
  }
  tryCode(text) {
    if (text === this.m.code?.join("")) return this.unlock();
    this.audio.wrong();
    this.noise(16, "thing");
    this.hud({ said: { text: "Wrong code. That was loud…", key: this.clock } });
  }
  say(note) {
    this.tell("say", { note });
    this.audio.key();
    this.hud({ said: { text: "Sent", key: this.clock } });
  }
  /** Drops a light that shows through every wall: "come here". */
  point() {
    if (this.waiting) return;
    const { p } = this.me;
    let d = 1;
    const at = (k) => ({ x: p.x - Math.sin(this.look.yaw) * k, z: p.z - Math.cos(this.look.yaw) * k });
    while (d < 12 && sees(this.m, p, at(d + 0.6))) d += 0.4;
    const o = at(d);
    this.mark(0, o.x, o.z);
    this.tell("mark", { x: r2(o.x), z: r2(o.z) });
  }
  mark(i, x, z) {
    const k = this.marks[i];
    Object.assign(k, { x, z, until: this.clock + 25 });
    this.audio.ping(this.pan(k));
  }
  toggleTorch() {
    if (!this.m.torch) return;
    this.torch = !this.torch;
    this.audio.key();
  }
  get torchOn() {
    return this.torch && this.battery > 0 && !!this.m.torch && this.me.alive;
  }

  /** Everything that happens just because of where you're standing. */
  touch(dt) {
    const { p, alive } = this.me;
    if (!alive) return;
    for (const it of this.m.items) {
      const bit = 1 << it.i;
      if ((it.kind === "fuse" || it.kind === "battery") && !(this.done & bit) && flat(this.m.centre(it.cell), p) < 0.95) {
        if (it.kind === "battery") {
          if (this.battery > BATTERY - 6) continue;
          this.battery = Math.min(BATTERY, this.battery + 24);
        }
        this.done |= bit;
        this.audio.pickup();
      }
      if (it.kind === "digit" && it.reader === this.you && !(it.pos in this.notes) && flat(it, p) < 3 && sees(this.m, p, inFront(it))) {
        this.notes[it.pos] = it.digit;
        this.audio.chime();
      }
    }
    if (this.m.goal === "fuse" && !this.open && this.m.items.every((it) => it.kind !== "fuse" || this.done & (1 << it.i))) this.unlock();
    if (this.m.goal === "lever") {
      const mine = this.hold.until > this.time ? this.m.items[this.hold.i] : null;
      const other = this.they.hold >= 0 ? this.m.items[this.they.hold] : null;
      if (mine && other && mine.pair === other.pair && mine.i !== other.i && !(this.pairs & (1 << mine.pair))) {
        this.pairs |= 1 << mine.pair;
        this.audio.chime();
      }
      if (!this.open && this.pairs === (1 << this.m.need) - 1) this.unlock();
    }
    const board = this.m.items.find((it) => it.kind === "board");
    this.reading = !!board && flat(board, p) < 3 && sees(this.m, p, inFront(board));
    this.boardOn = !!board && (this.reading || (this.they.alive && flat(board, this.they) < 3));
    // helping your partner up
    if (!this.they.alive && this.m.goal !== "run" && flat(this.they, p) < 1.7) this.helping = Math.min(1, (this.helping || 0) + dt / 1.8);
    else this.helping = 0;
  }

  /* ------------------------------------------------------------ sound */
  pan(o) {
    const { p } = this.me;
    const d = flat(o, p) || 1;
    return (((o.x - p.x) * Math.cos(this.look.yaw) - (o.z - p.z) * Math.sin(this.look.yaw)) / d) * 0.9;
  }
  noise(loud, kind) {
    const { p } = this.me;
    if (kind !== "thing") this.audio.step(this.m.style === "pool");
    if (this.m.foes[0].kind !== "ears") return;
    if (loud > 4) this.loud = 1;
    if (this.host) hear(this.m, this.foes, p.x, p.z, loud);
    else if (loud > 4 || this.foes.some((f) => flat(f, p) < 5)) this.tell("noise", { x: r2(p.x), z: r2(p.z), n: loud });
  }

  /* ------------------------------------------------------------ caught and saved */
  caught(f) {
    Object.assign(this.me, { alive: false, lost: 0, revive: 0 });
    this.report({ kind: "caught" });
    this.tell("caught", { x: r2(f.x), z: r2(f.z), i: f.i });
    if (this.host) Object.assign(f, { state: "feed", t: 0 });
    this.scare = this.soft ? 0 : 1.2;
    this.scareAge = 0;
    this.killer = f.kind;
    this.actor.strike([1, 3, 5][Math.floor(R() * 3)]);
    if (this.soft) this.audio.rumble(0);
    else this.audio.caught();
    navigator.vibrate?.(this.soft ? 60 : [90, 40, 220]);
    this.hud({ lost: true, scare: !this.soft, pad: false });
  }
  comeBack(x, z, by) {
    const { p } = this.me;
    Object.assign(p, { x, z, vx: 0, vz: 0, stamina: T.STAMINA });
    Object.assign(this.me, { alive: true, shield: 3.5 });
    this.tell("back", { by });
    this.audio.chime();
    this.hud({ lost: false });
  }
  whileLost(dt) {
    const { me, they } = this;
    me.lost += dt;
    if (me.lost < 1.7) return;
    if (this.host && !they.alive) {
      const to = this.attempt + 1;
      this.tell("retry", { to });
      return this.retry(to);
    }
    if (!they.alive) return;
    if (this.m.goal === "run") {
      if (me.lost > 4) this.comeBack(they.x, they.z, false);
      return;
    }
    me.revive = flat(they, me.p) < 1.7 ? me.revive + dt : 0;
    if (me.revive > 1.8) this.comeBack(me.p.x, me.p.z, true);
    else if (me.lost > 30) {
      const c = this.m.centre(this.m.start);
      this.comeBack(c.x, c.z, false);
    }
  }
  leave(to) {
    if (this.leaving) return;
    this.leaving = true;
    this.hud({ fade: true });
    if (to >= FLOORS.length) this.audio.dawn();
    else this.audio.chime();
    this.report({ kind: "level", to });
  }

  /* ------------------------------------------------------------ one tick */
  tick(dt) {
    const { me, they, m } = this;
    this.time += dt;
    me.shield -= dt;
    if (me.alive) {
      const { yaw } = this.look;
      const { x, z, run } = this.input;
      const go = this.leaving ? { x: 0, z: 0 } : { x: x * Math.cos(yaw) + z * Math.sin(yaw), z: -x * Math.sin(yaw) + z * Math.cos(yaw), run };
      stepPlayer(me.p, go, m, dt, (l, k) => this.noise(l, k));
      const f = me.shield < 0 && !this.leaving && caughtBy(this.foes, me.p);
      if (f) this.caught(f);
    } else this.whileLost(dt);
    this.battery = clamp(this.battery + (this.torchOn ? -dt : dt * 0.4), 0, BATTERY);
    this.touch(dt);
    if (!this.host) return;
    stepFoes(this.foes, [{ x: me.p.x, z: me.p.z, yaw: this.look.yaw, alive: me.alive, torch: this.torchOn }, { x: they.x, z: they.z, yaw: they.yaw, alive: they.alive, torch: they.torch }], m, dt);
    // nothing gets to wait outside the lift
    const exit = m.door;
    const both = this.open && me.alive && they.alive && flat(exit, me.p) < 2 && flat(exit, they) < 2.2;
    this.out = both ? this.out + dt : 0;
    if (this.out > 0.7 && !this.leaving) {
      this.tell("next", { to: this.index + 1 });
      this.leave(this.index + 1);
    }
  }

  frame(dt) {
    this.clock += dt;
    this.tuneQuality(dt);
    const paused = this.waiting;
    if (!paused) {
      this.acc = Math.min(0.12, this.acc + dt);
      while (this.acc >= STEP) {
        this.acc -= STEP;
        this.tick(STEP);
      }
    }
    this.next.net -= dt;
    if (this.next.net <= 0) {
      this.next.net = 1 / 18;
      this.sendSnap();
    }
    this.animate(dt);
    this.mood(dt, paused);
    if (this.scare > 0) this.playScare(dt);
    else this.renderer.render(this.scene, this.camera);
  }
  tuneQuality(dt) {
    this.slow = this.slow * 0.97 + dt * 0.03;
    this.frames = (this.frames || 0) + 1;
    if (this.frames < 50 || this.slow < 0.026 || this.quality <= 0.65) return;
    this.frames = 0;
    this.quality = Math.max(0.65, this.quality * 0.78);
    this.renderer.setPixelRatio(this.quality);
    this.resize();
  }

  animate(dt) {
    const { me, they, m } = this;
    const direct = this.link.direct;
    if (they.to) {
      const ahead = Math.min(0.3, (performance.now() - they.to.at) / 1000 + (direct ? 0.03 : 0.12));
      const k = direct ? 16 : 7;
      they.x = damp(they.x, they.to.x + they.to.vx * ahead, k, dt);
      they.z = damp(they.z, they.to.z + they.to.vz * ahead, k, dt);
    }
    const b = this.mate.root;
    b.position.set(they.x, they.alive ? 0 : 0.28, they.z);
    b.rotation.y = turn(b.rotation.y, they.yaw + Math.PI, 12, dt);
    b.rotation.x = damp(b.rotation.x, they.alive ? 0 : -1.45, 8, dt);
    this.mate.pose(dt, { speed: they.alive ? they.speed : 0, air: false, wet: false });

    for (const f of this.foes) {
      const k = this.host ? 40 : direct ? 14 : 6;
      const o = f.body.root;
      const moved = Math.hypot(f.x - f.sx, f.z - f.sz);
      if (f.kind === "stare") {
        // it never moves on a screen that can see it, whatever the network says
        const visible = this.onScreen(f.sx, f.sz) && f.state !== "gone";
        if (!visible) {
          if (moved > 0.02) f.still += dt;
          if (moved > 5) f.still = 1;
          Object.assign(f, { sx: f.x, sz: f.z });
          if (f.still > 0.35) {
            f.still = 0;
            f.body.shift();
          }
          const eye = me.alive ? me.p : they;
          f.syaw = Math.atan2(eye.x - f.sx, eye.z - f.sz);
        }
      } else {
        f.sx = damp(f.sx, f.x, k, dt);
        f.sz = damp(f.sz, f.z, k, dt);
        f.syaw = turn(f.syaw, f.yaw, 12, dt);
        f.body.pose(dt, this.clock, f);
      }
      o.position.set(f.sx, 0, f.sz);
      o.rotation.y = f.syaw;
      o.visible = !["gone", "wait"].includes(f.state) && !(f.rest > 0);
    }

    // you
    const { p } = me;
    const cam = this.camera;
    const bob = Math.sin((p.stride / (p.running ? 1.9 : 1.45)) * Math.PI) * Math.min(1, p.speed / 3);
    this.lie = damp(this.lie || 0, me.alive ? 0 : 1, 6, dt);
    const near = this.nearest();
    const shake = ["hunt", "stalk"].includes(near.f?.state) ? clamp(0.05 - near.d * 0.007, 0, 0.05) : 0;
    cam.position.set(p.x + (R() - 0.5) * shake, EYE - this.lie * 1.1 + bob * 0.045 + (R() - 0.5) * shake, p.z);
    cam.rotation.set(this.look.pitch, this.look.yaw, this.lie * 1.1 + Math.sin(this.clock * 0.7) * 0.004);
    const want = (cam.aspect < 0.9 ? 80 : 68) + (p.running ? 7 : 0);
    if (Math.abs(cam.fov - want) > 0.1) {
      cam.fov = damp(cam.fov, want, 6, dt);
      cam.updateProjectionMatrix();
    }
    // torches: yours from the hand, theirs from where they stand, cut off at the first wall
    const u = this.set.u;
    const weak = this.battery < 7 && Math.sin(this.clock * 31) > 0.1 ? 0.3 : 1;
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
    u.ta.value.copy(cam.position).add(new THREE.Vector3(Math.cos(this.look.yaw) * 0.16, -0.2, -Math.sin(this.look.yaw) * 0.16));
    u.tad.value.copy(dir);
    u.torchN.value.set(this.torchOn ? weak : 0, 30);
    const td = { x: -Math.sin(they.yaw), z: -Math.cos(they.yaw) };
    let reach = 0.5;
    while (reach < 18 && sees(m, they, { x: they.x + td.x * reach, z: they.z + td.z * reach })) reach += 0.5;
    u.tb.value.set(they.x, 1.2, they.z);
    u.tbd.value.set(td.x, -0.04, td.z).normalize();
    u.mateN.value.set(they.torch && they.alive ? 0.9 : 0, reach + 0.6);

    const held = [this.hold.until > this.time ? this.hold.i : -1, they.hold];
    this.dark -= dt;
    this.power = damp(this.power, this.dark > 0 ? 0.05 : 1, 18, dt);
    this.red = damp(this.red || 0, m.goal === "run" && near.f?.state !== "wait" ? clamp(1.2 - near.d / 16, 0.15, 1) : 0, 2, dt);
    this.set.update(dt, this.clock, { done: this.done, pairs: this.pairs, held, open: this.open, power: this.power, red: this.red, board: this.boardOn && !this.open ? this.m.order[this.seq] : -1 });
    for (const k of this.marks) {
      k.s.visible = k.until > this.clock;
      if (!k.s.visible) continue;
      k.s.position.set(k.x, 1.3, k.z);
      k.s.scale.setScalar((0.5 + Math.sin(this.clock * 5) * 0.12) * (1 + flat(k, p) * 0.09));
      k.s.material.opacity = Math.min(1, k.until - this.clock) * 0.9;
    }
  }
  onScreen(x, z) {
    const o = { x, z };
    const { p } = this.me;
    const d = flat(o, p) || 1;
    const cos = (-Math.sin(this.look.yaw) * (x - p.x) - Math.cos(this.look.yaw) * (z - p.z)) / d;
    return d < 1 || (cos > Math.cos(Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * Math.max(1, this.camera.aspect)) + 0.12) && (sees(this.m, p, o, 30) || sees(this.m, p, { x: x + 0.35, z }, 30) || sees(this.m, p, { x: x - 0.35, z }, 30) || sees(this.m, p, { x, z: z + 0.35 }, 30) || sees(this.m, p, { x, z: z - 0.35 }, 30)));
  }
  nearest() {
    const who = this.me.alive ? this.me.p : this.they;
    let best = { d: 99, f: null };
    for (const f of this.foes) {
      const d = flat(f, who);
      if (!["gone", "wait"].includes(f.state) && !(f.rest > 0) && d < best.d) best = { d, f };
    }
    return best;
  }

  playScare(dt) {
    this.scare -= dt;
    this.scareAge += dt;
    const grin = this.killer === "grin";
    this.actor.root.visible = !grin;
    this.actorGrin.root.visible = grin;
    const near = 0.42 + 1.8 * Math.exp(-this.scareAge * 9);
    const j = this.scareAge > 0.14 ? 0.03 : 0;
    const face = new THREE.Vector3();
    if (grin) {
      this.actorGrin.pose(dt, this.clock, { lit: 0, speed: 0 });
      this.actorGrin.face.getWorldPosition(face);
    } else {
      this.actor.head.rotation.set(-0.1 + (R() - 0.5) * 0.08, 0, 0.25 + (R() - 0.5) * 0.1);
      this.actor.head.updateWorldMatrix(true, false);
      this.actor.head.localToWorld(face.set(0, 0.13, 0.1));
    }
    this.stageCam.position.set(face.x + (R() - 0.5) * j, face.y + (R() - 0.5) * j, face.z + near + (grin ? 0.35 : 0));
    this.stageCam.lookAt(face);
    this.renderer.render(this.stageScene, this.stageCam);
    if (this.scare <= 0) this.hud({ scare: false });
  }

  /* ------------------------------------------------------------ dread, and the screen */
  mood(dt, paused) {
    const { f, d } = this.nearest();
    const n = this.next;
    const every = (key, t, fn) => {
      n[key] -= dt;
      if (n[key] <= 0) {
        n[key] = t();
        fn();
      }
    };
    const hot = f && (f.state === "hunt" || f.kind === "stare" || f.kind === "grin");
    this.tension = damp(this.tension || 0, paused || !f ? 0 : clamp(1.15 - d / (hot ? 13 : 7), 0, 1), 2.4, dt);
    this.loud = Math.max(0, (this.loud || 0) - dt * 1.2);
    if (!paused) {
      const vol = clamp(1.05 - d / 15, 0, 0.9);
      if (f && f.speed > 0.5 && vol > 0.03) every("scrape", () => (f.kind === "stare" ? 0.42 : 0.3), () => this.audio[f.kind === "stare" ? "scrape" : f.kind === "grin" ? "wade" : "skitter"](vol * (f.kind === "grin" ? 0.3 : 0.8), this.pan(f)));
      if (f && f.kind !== "stare" && d < 12) every("breath", () => 3.5 + R() * 2, () => (f.kind === "grin" ? this.audio.giggle(this.pan(f)) : this.audio.breath(vol, this.pan(f))));
      if (this.tension > 0.25) every("heart", () => 1.15 - this.tension * 0.7, () => this.audio.heart(this.tension));
      every("omen", () => 11 + R() * 16 * (1.3 - this.m.dread), () => {
        const k = R();
        if (k < 0.3) this.audio.whisper(R() * 2 - 1);
        else if (k < 0.5) this.audio.creak(R() * 2 - 1);
        else if (k < 0.62) this.audio.scrape(0.2, R() * 2 - 1);
        else if (this.m.lamps.length) {
          this.dark = 0.25 + R() * this.m.dread * 1.1;
          this.audio.blackout();
        }
      });
      const t = this.they;
      if (t.alive && t.speed > 0.8 && flat(t, this.me.p) < 9) {
        t.stride += t.speed * dt;
        if (t.stride > 1.5) {
          t.stride = 0;
          this.audio.rumble(this.pan(t));
        }
      }
    }
    for (const q of [this.me.p, this.they]) this.walked.add(this.m.cellAt(q.x, q.z));
    every("map", () => 0.15, () => this.drawMap());
    every("hud", () => 0.12, () => {
      const { me, they, m } = this;
      const items = (k) => m.items.filter((it) => it.kind === k);
      this.hud({
        live: {
          paused: paused && (!this.met || this.clock - this.openedAt > 3.5), met: !!this.met, direct: this.link.direct, tension: r2(this.tension), noise: r2(this.loud), blind: m.foes[0].kind === "ears",
          goal: m.goal, open: this.open, count: m.goal === "fuse" ? items("fuse").filter((it) => this.done & (1 << it.i)).length : m.goal === "lever" ? (this.pairs & 1) + ((this.pairs >> 1) & 1) : this.seq, need: m.need,
          notes: { ...this.notes }, symbol: this.reading && !this.open ? m.order[this.seq] : -1, boardOn: this.boardOn && !this.reading,
          use: this.target()?.label || null, stamina: r2(me.p.stamina / T.STAMINA), tired: me.p.tired, torch: m.torch ? r2(this.battery / BATTERY) : null, torchOn: this.torchOn,
          mateLost: !they.alive && !paused, mate: Math.round(flat(they, me.p)), lostFor: me.alive ? 0 : Math.floor(me.lost), helping: r2(this.helping || 0), revive: r2(me.revive / 1.8), atExit: this.open && me.alive && flat(m.door, me.p) < 2, holding: this.hold.until > this.time && !(this.pairs & (1 << (m.items[this.hold.i]?.pair ?? 9))), mateHold: they.hold >= 0,
          staring: this.foes.some((q) => q.kind === "stare" && q.state !== "gone" && this.onScreen(q.sx, q.sz) && flat(q, me.p) < 14), chase: m.goal === "run",
        },
      });
    });
  }

  /** Only the parts one of you has walked through. */
  drawMap() {
    const c = this.map;
    if (!c) return;
    const g = c.getContext("2d");
    const { m } = this;
    const S = c.width;
    const { p } = this.me;
    const tall = m.h > 14;
    const k = tall ? S / 12 : Math.min(S / m.w, S / m.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.translate((S - k * m.w) / 2, tall ? S * 0.4 - (p.z / CELL) * k : (S - k * m.h) / 2);
    g.lineWidth = Math.max(2, k * 0.12);
    g.lineCap = "round";
    for (const q of this.walked) {
      const [x, y] = m.xy(q);
      g.fillStyle = "rgba(255,240,190,.17)";
      g.fillRect(x * k, y * k, k, k);
      g.strokeStyle = "rgba(255,245,215,.85)";
      for (const [dx, dy, a, b, e, f] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]]) if (m.wall(x, y, dx, dy)) {
        g.beginPath();
        g.moveTo((x + a) * k, (y + b) * k);
        g.lineTo((x + e) * k, (y + f) * k);
        g.stroke();
      }
    }
    const dot = (o, colour, r) => {
      g.fillStyle = colour;
      g.beginPath();
      g.arc((o.x / CELL) * k, (o.z / CELL) * k, r, 0, 7);
      g.fill();
    };
    for (const it of m.items) if (this.walked.has(it.cell) && !["fuse", "battery"].includes(it.kind)) dot(m.centre(it.cell), it.kind === "digit" ? "#fff" : it.kind === "board" ? "#7dffe6" : "#ff9f45", k * 0.15);
    if (this.walked.has(m.exit)) dot(m.centre(m.exit), "#4dff88", k * 0.24);
    for (const q of this.marks) if (q.until > this.clock && Math.sin(this.clock * 6) > -0.3) dot(q, "#ffe45c", k * 0.24);
    dot(this.they, this.foe === "her" ? "#ff7fb0" : "#5B9BF3", k * 0.25);
    g.save();
    g.translate((p.x / CELL) * k, (p.z / CELL) * k);
    g.rotate(-this.look.yaw);
    g.fillStyle = this.you === "her" ? "#ff7fb0" : "#5B9BF3";
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -k * 0.42);
    g.lineTo(k * 0.27, k * 0.3);
    g.lineTo(-k * 0.27, k * 0.3);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  /* ------------------------------------------------------------ odds and ends */
  steer(x, z, run) {
    Object.assign(this.input, { x, z, run });
  }
  setSoft(on) {
    this.soft = on;
  }
  turnView(dx, dy) {
    this.look.yaw -= dx;
    this.look.pitch = clamp(this.look.pitch - dy, -1.1, 1.1);
  }
  resize() {
    const w = this.stage.clientWidth || 1;
    const h = this.stage.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    for (const c of [this.camera, this.stageCam]) {
      if (!c) continue;
      c.aspect = w / h;
      c.updateProjectionMatrix();
    }
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.audio.close();
    this.set.dispose();
    for (const s of [this.scene, this.stageScene]) free(s);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    delete this.stage.world;
  }
}

/** A point just off the wall something hangs on, for checking you can see it. */
const inFront = (o) => ({ x: o.x - o.side[0] * 0.4, z: o.z - o.side[1] * 0.4 });
export { CEIL, FLOORS, vanish };
