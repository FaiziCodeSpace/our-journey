import * as THREE from "three";
import LEVELS from "./levels";
import { HEARS, T, blockUnder, hear, isCaught, makeBlocks, makeHunter, makePlayer, stepBlocks, stepHunter, stepPlayer } from "./sim";
import { Scenery, heartShape, rockGeometry } from "./scenery";
import { makeListener, makePerson } from "./models";
import { Ghosts } from "./audio";
import { getOtherIdentity } from "@/lib/identity";

const STATES = ["drift", "rouse", "hunt", "search", "feed", "chase", "wait"];
const STEP = 1 / 60;
const STONES = 3; // the most you can carry; you start with one and find the rest
const REGROW = 35;
const R = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const turn = (a, b, k, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-k * dt));
const r2 = (n) => Math.round(n * 100) / 100;

/**
 * One phone's copy of the hall. Each of you moves your own character with no
 * delay. "me" also runs the hunter and tells the other phone where it is.
 */
export class World {
  constructor(stage, { you, link, hud, report, soft }) {
    this.stage = stage;
    this.you = you;
    this.foe = getOtherIdentity(you);
    this.host = you === "me";
    this.link = link;
    this.hud = hud;
    this.report = report; // tells the server: caught, saved, level
    this.soft = soft;
    this.dead = false;
    this.firstPerson = false;
    this.input = { x: 0, z: 0, jump: false, sneak: false };
    this.look = { yaw: 0, pitch: 0.4, idle: 9 };

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }));
    this.quality = Math.min(window.devicePixelRatio || 1, 1.75);
    r.setPixelRatio(this.quality);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;
    r.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none";
    stage.prepend(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.08, 90);
    this.scene.add(this.camera);
    this.scenery = new Scenery(this.scene);
    this.audio = new Ghosts();

    this.torch = new THREE.SpotLight("#e8fff4", 0, 24, 0.44, 0.55, 1.1);
    this.scene.add(this.torch, this.torch.target);
    this.body = makePerson(you);
    this.mate = makePerson(this.foe);
    this.thing = makeListener();
    this.figure = makeListener(); // the one that may not really be there
    this.figure.root.visible = false;
    this.scene.add(this.body.root, this.mate.root, this.thing.root, this.figure.root);
    const shadow = () => {
      const o = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.5, depthWrite: false }));
      o.renderOrder = 3;
      this.scene.add(o);
      return o;
    };
    this.shadows = [shadow(), shadow()];
    const pink = new THREE.MeshBasicMaterial({ color: "#ff7fb0", side: THREE.DoubleSide });
    this.soul = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(0.55)), pink);
    this.soulLight = new THREE.PointLight("#ff7fb0", 9, 9, 1.5);
    this.soul.add(this.soulLight);
    this.soul.visible = false;
    this.scene.add(this.soul);
    this.stones = [];
    this.stoneGeo = rockGeometry(0.13);
    this.stoneMat = new THREE.MeshStandardMaterial({ color: "#c9c4bd", roughness: 0.7, emissive: "#ff5f9a", emissiveIntensity: 0.35, flatShading: true });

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
    stage.world = this; // handy in the browser console
  }

  start(level) {
    this.load(level);
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ------------------------------------------------------------ level */
  load(index, attempt = 0) {
    this.index = index;
    this.attempt = attempt;
    this.level = LEVELS[index];
    this.blocks = makeBlocks(this.level);
    this.scenery.load(this.level, this.blocks);
    this.time = 0;
    this.openedAt = this.clock;
    this.acc = 0;
    this.me = { p: makePlayer(this.host ? -0.9 : 0.9), alive: true, shield: 3, lost: 0, loud: 0 };
    this.they = { x: this.host ? 0.9 : -0.9, y: 0.42, z: 0.8, yaw: Math.PI, on: 0, alive: true, wet: false, speed: 0, air: false, safe: 0, to: null, heard: false };
    this.hunter = makeHunter(this.level);
    this.shown = { ...this.hunter };
    this.stoneCount = 1;
    this.finds = this.blocks.filter((b) => b.stone).map((b) => ({ i: b.i, back: 0 }));
    this.foundAt = -9;
    this.stones.forEach((s) => this.scene.remove(s.o));
    this.stones = [];
    this.out = 0;
    this.leaving = false;
    this.scare = 0;
    this.dark = 0;
    this.darkFor = 0;
    this.look.yaw = 0;
    this.look.pitch = this.firstPerson ? 0.12 : 0.4;
    this.next = { drip: 1, breath: 2, heart: 0, omen: 9 + R() * 8, tune: 5, bubble: 1, hud: 0, net: 0, wake: 0 };
    this.tune = 0;
    this.figure.root.visible = false;
    this.audio.startBed(this.level.dread);
    this.hud({ title: { n: index + 1, name: this.level.name, line: this.level.line, key: `${index}-${attempt}` }, lost: false, fade: false });
    this.sendSnap();
  }

  /** Both caught: the level starts over for both of you. */
  retry(attempt) {
    if (attempt <= this.attempt) return;
    this.load(this.index, attempt);
  }

  get waiting() {
    return !this.they.heard || this.link.silence > (this.link.direct ? 3 : 6);
  }

  /* ------------------------------------------------------------ network */
  sendSnap() {
    const { p, alive } = this.me;
    const h = this.hunter;
    this.link.sendSnap({
      l: this.index, a: this.attempt, t: r2(this.time), x: r2(p.x), y: r2(p.y), z: r2(p.z), w: r2(p.yaw), o: p.on, f: p.safe, v: r2(p.speed),
      g: this.gateBits(), b: (alive ? 1 : 0) | (p.wet ? 2 : 0) | (p.on < 0 && !p.wet ? 4 : 0),
      ...(this.host ? { h: [r2(h.x), r2(h.y), r2(h.z), r2(h.yaw), STATES.indexOf(h.state), r2(h.speed)] } : {}),
    });
  }

  onSnap(s) {
    if (s.l !== this.index) return;
    if (s.a > this.attempt) this.retry(this.host ? s.a + 1 : s.a); // one of you reopened the game: start the level level
    if (s.a !== this.attempt) return;
    const t = this.they;
    const first = !t.heard;
    this.met = true;
    t.heard = true;
    const now = performance.now();
    const gap = t.to ? Math.max(0.03, (now - t.to.at) / 1000) : 1;
    t.to = { x: s.x, y: s.y, z: s.z, at: now, vx: t.to ? clamp((s.x - t.to.x) / gap, -7, 7) : 0, vz: t.to ? clamp((s.z - t.to.z) / gap, -7, 7) : 0 };
    if (first) Object.assign(t, { x: s.x, y: s.y, z: s.z });
    this.blocks.forEach((b, i) => b.kind === "gate" && s.g & (1 << i % 31) && (b.open = true));
    t.yaw = s.w;
    t.on = s.o;
    t.safe = s.f;
    t.speed = s.v;
    t.alive = !!(s.b & 1);
    t.wet = !!(s.b & 2);
    t.air = !!(s.b & 4);
    if (!this.host) {
      // keep our clocks together, so sliding blocks match
      const lag = this.link.direct ? 0.05 : 0.35;
      const off = s.t + lag - this.time;
      this.time += Math.abs(off) > 0.8 ? off : off * 0.12;
      if (s.h) {
        const [x, y, z, yaw, st, speed] = s.h;
        const state = STATES[st];
        if (state !== this.hunter.state) this.changed(state, this.hunter.state);
        Object.assign(this.hunter, { x, y, z, yaw, state, speed });
      }
    }
  }

  /** Which gates are open. Whoever sees it first tells the other. */
  gateBits() {
    return this.blocks.reduce((n, b, i) => (b.kind === "gate" && b.open ? n | (1 << i % 31) : n), 0);
  }

  onEvent(e) {
    if (e.l !== this.index || e.a !== this.attempt) {
      if (e.k === "retry" && e.l === this.index) this.retry(e.to);
      return;
    }
    if (e.k === "noise") {
      this.sound(e.w, e.x, e.z, e.n);
      if (this.host) this.heard(e.x, e.z, e.n);
    } else if (e.k === "took") {
      const f = this.finds.find((q) => q.i === e.i);
      if (f) f.back = this.time + REGROW;
    } else if (e.k === "stone") this.addStone(e.p, e.v);
    else if (e.k === "caught") {
      this.they.alive = false;
      this.feed(e.x, e.z);
      this.audio.scream(0.7, this.pan(e.x, e.z), 1);
      this.scenery.ripple(e.x, e.z, 1);
      this.hud({ note: { who: "them", key: performance.now() } });
    } else if (e.k === "back") {
      this.they.alive = true;
      if (e.by) {
        this.report({ kind: "saved" });
        this.audio.chime();
      }
    } else if (e.k === "retry") this.retry(e.to);
    else if (e.k === "next") this.leave(e.to);
  }
  tell(k, data = {}) {
    this.link.send(k, { l: this.index, a: this.attempt, ...data });
  }

  /* ------------------------------------------------------------ sound and the hunter */
  /** -1 left .. 1 right, from where the camera is looking. */
  pan(x, z) {
    const dx = x - this.camera.position.x;
    const dz = z - this.camera.position.z;
    const d = Math.hypot(dx, dz) || 1;
    return ((dx * Math.cos(this.look.yaw) - dz * Math.sin(this.look.yaw)) / d) * 0.85;
  }
  sound(kind, x, z, loud, mine = false) {
    const d = Math.hypot(x - this.me.p.x, z - this.me.p.z);
    const vol = mine ? 1 : clamp(1.1 - d / 26, 0.05, 1);
    const pan = mine ? 0 : this.pan(x, z);
    if (kind === "splash") {
      this.audio.splash(vol, pan);
      this.scenery.ripple(x, z, 1);
    } else if (kind === "wade") {
      this.audio.wade(vol * 0.8, pan);
      this.scenery.ripple(x, z, 0.45);
    } else if (kind === "clack") this.audio.land();
    else if (mine && kind === "land") this.audio.land();
    else if (mine && kind === "step") this.audio.step(this.blocks[this.me.p.on]?.y < -0.05);
  }
  noise(loud, kind) {
    const { p } = this.me;
    this.sound(kind, p.x, p.z, loud, true);
    // Footsteps, jumps and landings are only for your own ears. Water is what it hears.
    if (!HEARS.has(kind)) return;
    this.me.loud = 1;
    if (this.host) this.heard(p.x, p.z, loud);
    this.tell("noise", { x: r2(p.x), z: r2(p.z), n: r2(loud), w: kind });
  }
  heard(x, z, loud) {
    const was = this.hunter.state;
    if (hear(this.hunter, this.level, x, z, loud) && this.hunter.state !== was) this.changed(this.hunter.state, was);
  }
  changed(now, was) {
    const p = this.pan(this.hunter.x, this.hunter.z);
    if (now === "rouse" || (now === "chase" && was === "wait")) {
      this.audio.sting(p);
      this.scenery.ripple(this.hunter.x, this.hunter.z, 0.9);
      this.shake = Math.max(this.shake || 0, 0.25);
    } else if (now === "hunt" && was === "search") this.audio.scream(0.6, p, 0.6);
    else if (now === "search") this.audio.breath(1, p);
  }
  feed(x, z) {
    if (!this.host) return;
    Object.assign(this.hunter, { state: "feed", t: 0, x, z });
  }

  throwStone() {
    if (!this.me.alive || this.stoneCount < 1 || this.waiting) return;
    this.stoneCount--;
    const { p } = this.me;
    const { yaw, pitch } = this.look;
    const up = clamp(0.55 - pitch * 0.5, 0.15, 0.9);
    const from = [p.x, p.y + 0.8, p.z].map(r2);
    const v = [-Math.sin(yaw) * 9.5, 5.5 * up + 2, -Math.cos(yaw) * 9.5].map(r2);
    this.addStone(from, v);
    this.tell("stone", { p: from, v });
  }
  addStone([x, y, z], [vx, vy, vz]) {
    const o = new THREE.Mesh(this.stoneGeo, this.stoneMat);
    o.position.set(x, y, z);
    this.scene.add(o);
    this.stones.push({ o, x, y, z, vx, vy, vz });
  }
  /** Loose stones lying on some of the blocks. */
  findStones() {
    const { p, alive } = this.me;
    if (!alive || p.on < 0 || this.stoneCount >= STONES) return;
    const f = this.finds.find((q) => q.i === p.on && q.back <= this.time);
    if (!f) return;
    f.back = this.time + REGROW;
    this.stoneCount++;
    this.audio.pickup();
    this.tell("took", { i: f.i });
    this.foundAt = this.clock;
  }
  stepStones(dt) {
    this.stones = this.stones.filter((s) => {
      s.vy -= 14 * dt;
      s.x = clamp(s.x + s.vx * dt, -this.level.hall, this.level.hall);
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.o.position.set(s.x, s.y, s.z);
      s.o.rotation.set(s.y * 3, s.z * 4, 0);
      const b = s.vy < 0 ? blockUnder(this.blocks, s.x, s.z, s.y + 0.2) : null;
      const landed = b && s.y <= b.top + b.y;
      if (!landed && s.y > 0) return true;
      this.scene.remove(s.o);
      this.sound(landed ? "clack" : "splash", s.x, s.z, landed ? 24 : 45);
      if (this.host) this.heard(s.x, s.z, landed ? 24 : 45);
      return false;
    });
  }

  /* ------------------------------------------------------------ being caught, being saved */
  caught() {
    const { p } = this.me;
    Object.assign(this.me, { alive: false, lost: 0 });
    this.report({ kind: "caught" });
    this.tell("caught", { x: r2(this.hunter.x), z: r2(this.hunter.z) });
    this.feed(p.x, p.z);
    this.scare = this.soft ? 0 : 1.15;
    this.scareAge = 0;
    if (this.soft) this.audio.rumble(0);
    else this.audio.caught();
    navigator.vibrate?.(this.soft ? 60 : [90, 40, 220]);
    this.hud({ lost: true, scare: !this.soft });
  }
  comeBack(block, by) {
    const b = this.blocks[block];
    const p = makePlayer();
    Object.assign(p, { x: b.cx + (this.host ? -0.35 : 0.35), y: b.top + b.y + 0.3, z: b.cz, safe: this.blocks[block].kind === "solid" ? block : this.me.p.safe, on: -1 });
    Object.assign(this.me, { p, alive: true, shield: 2.6 });
    this.stoneCount = Math.max(1, this.stoneCount);
    this.tell("back", { by });
    this.audio.chime();
    this.hud({ lost: false });
  }
  whileLost(dt) {
    this.me.lost += dt;
    const { lost } = this.me;
    const t = this.they;
    if (lost < 1.6) return;
    if (this.host && !t.alive) {
      const to = this.attempt + 1;
      this.tell("retry", { to });
      return this.retry(to);
    }
    if (!t.alive) return;
    if (this.level.chase) {
      if (lost > 4 && t.on >= 0 && !this.blocks[t.on].gone) this.comeBack(t.on, false);
      return;
    }
    const b = this.blocks[this.me.p.safe];
    if (t.on >= 0 && Math.hypot(t.x - b.cx, t.z - b.cz) < Math.max(1.5, b.w * 0.5)) this.comeBack(this.me.p.safe, true);
    else if (lost > 16) this.comeBack(0, false);
  }

  leave(to) {
    if (this.leaving) return;
    this.leaving = true;
    this.hud({ fade: true });
    if (to >= LEVELS.length) this.audio.dawn();
    else this.audio.chime();
    this.report({ kind: "level", to });
  }

  /* ------------------------------------------------------------ one tick */
  tick(dt) {
    const { me, they } = this;
    this.time += dt;
    const standing = new Set();
    if (me.alive && me.p.on >= 0) standing.add(me.p.on);
    if (they.alive && they.on >= 0) standing.add(they.on);
    const open = this.gateBits();
    stepBlocks(this.blocks, this.time, dt, standing);
    for (const i of standing) if (this.blocks[i].kind === "plate" && !this.pressed?.has(i)) this.audio.press();
    this.pressed = standing;
    if (this.gateBits() !== open) {
      this.audio.gate();
      this.shake = Math.max(this.shake || 0, 0.12);
    }
    this.findStones();
    me.shield -= dt;
    if (me.alive) {
      const { yaw } = this.look;
      const { x, z } = this.input;
      const world = { x: x * Math.cos(yaw) + z * Math.sin(yaw), z: -x * Math.sin(yaw) + z * Math.cos(yaw), jump: this.input.jump, sneak: this.input.sneak };
      if (this.leaving) world.x = world.z = 0;
      this.input.jump = false;
      stepPlayer(me.p, world, this.blocks, this.level, dt, (l, k) => this.noise(l, k));
      if (me.shield < 0 && !this.leaving && isCaught(this.hunter, me.p)) this.caught();
    } else this.whileLost(dt);

    if (this.host) {
      const was = this.hunter.state;
      stepHunter(this.hunter, [{ x: me.p.x, z: me.p.z, alive: me.alive }, { x: they.x, z: they.z, alive: they.alive }], this.blocks, this.level, dt);
      if (this.hunter.state !== was) this.changed(this.hunter.state, was);
      const both = me.alive && they.alive && me.p.on === this.level.exit && they.on === this.level.exit;
      this.out = both ? this.out + dt : 0;
      if (this.out > 0.7 && !this.leaving) {
        this.tell("next", { to: this.index + 1 });
        this.leave(this.index + 1);
      }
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
      this.stepStones(dt);
    } else this.input.jump = false;
    this.next.net -= dt;
    if (this.next.net <= 0) {
      this.next.net = 1 / 18;
      this.sendSnap();
    }
    this.animate(dt);
    this.mood(dt, paused);
    this.renderer.render(this.scene, this.camera);
  }

  /** Pixels first, then smoke: whatever this phone can manage. */
  tuneQuality(dt) {
    this.slow = this.slow * 0.97 + dt * 0.03;
    this.frames = (this.frames || 0) + 1;
    if (this.frames < 50 || this.slow < 0.026 || this.quality <= 0.65) return;
    this.frames = 0;
    this.quality = Math.max(0.65, this.quality * 0.78);
    this.renderer.setPixelRatio(this.quality);
    if (this.quality < 0.85) this.scenery.smoke.geometry.instanceCount = 26;
    this.resize();
  }

  animate(dt) {
    const { me, they } = this;
    const p = me.p;
    // the other one: ease to where they should be by now
    if (they.to) {
      const ahead = Math.min(0.3, (performance.now() - they.to.at) / 1000 + (this.link.direct ? 0.03 : 0.12));
      const k = this.link.direct ? 16 : 7;
      they.x = damp(they.x, they.to.x + they.to.vx * ahead, k, dt);
      they.z = damp(they.z, they.to.z + they.to.vz * ahead, k, dt);
      they.y = damp(they.y, they.to.y, k * 1.2, dt);
    }
    this.body.root.position.set(p.x, p.y, p.z);
    this.body.root.rotation.y = p.yaw;
    this.body.root.visible = me.alive && !this.firstPerson && (me.shield < 0 || Math.sin(this.clock * 26) > -0.4);
    this.body.pose(dt, { speed: p.speed, air: p.on < 0 && !p.wet, wet: p.wet });
    this.mate.root.position.set(they.x, they.y, they.z);
    this.mate.root.rotation.y = turn(this.mate.root.rotation.y, they.yaw, 12, dt);
    this.mate.root.visible = they.alive;
    this.mate.pose(dt, { speed: they.speed, air: they.air, wet: they.wet });
    [[p, me.alive], [they, they.alive]].forEach(([q, on], i) => {
      const b = blockUnder(this.blocks, q.x, q.z, q.y + 0.2);
      const s = this.shadows[i];
      s.visible = on;
      s.position.set(q.x, (b ? b.top + b.y : 0.02) + 0.012, q.z);
      s.scale.setScalar(clamp(1.25 - (q.y - s.position.y) * 0.35, 0.5, 1.2));
    });

    const h = this.hunter;
    const v = this.shown;
    const k = this.host ? 40 : this.link.direct ? 14 : 6;
    v.x = damp(v.x, h.x, k, dt);
    v.y = damp(v.y, h.y, k, dt);
    v.z = damp(v.z, h.z, k, dt);
    v.yaw = turn(v.yaw, h.yaw, 12, dt);
    this.thing.root.position.set(v.x, v.y, v.z);
    this.thing.root.rotation.y = v.yaw;
    this.thing.root.visible = v.y > -2.8 && !(this.scare > 0);
    this.thing.pose(dt, this.clock, h);
    this.next.wake -= dt;
    if (this.next.wake <= 0 && h.speed > 0.4 && h.y > -2.7) {
      const up = h.y > -1.6;
      this.next.wake = up ? 0.22 : 1.1;
      this.scenery.ripple(v.x, v.z, up ? 0.6 : 0.16); // a faint trail even when it's under: watch for it
      if (up) this.audio.wade(clamp(1 - this.distance() / 22, 0, 0.7), this.pan(v.x, v.z));
    }

    // the heart of whoever is lost, waiting on the last safe stone
    const waiting = !me.alive && !this.level.chase ? this.blocks[p.safe] : !they.alive && !this.level.chase ? this.blocks[they.safe] : null;
    this.soul.visible = !!waiting && this.scare <= 0;
    if (waiting) {
      this.soul.position.set(waiting.cx, waiting.top + waiting.y + 0.95 + Math.sin(this.clock * 2) * 0.08, waiting.cz);
      this.soul.rotation.y = this.clock * 1.5;
      this.soul.scale.setScalar(1 + Math.sin(this.clock * 7) * 0.08);
    }
    this.aimCamera(dt);
    this.dark = damp(this.dark, this.darkFor > 0 ? 1 : 0, 14, dt);
    this.darkFor -= dt;
    this.scenery.update(dt, this.clock, this.camera, this.blocks, { finds: this.finds, now: this.time, pressed: this.pressed, dark: this.dark, tension: this.tension || 0, torch: { ...this.torchAt(), on: this.level.torch ? 1 : 0 } });
  }

  torchAt() {
    const { x, y, z } = this.torch.position;
    return { x, y, z, dir: this.torch.target.position.clone().sub(this.torch.position).normalize() };
  }
  distance() {
    const who = this.me.alive ? this.me.p : this.they;
    return Math.hypot(this.shown.x - who.x, this.shown.z - who.z);
  }

  aimCamera(dt) {
    const cam = this.camera;
    if (this.scare > 0) {
      // It comes up out of the dark, straight at you, and stops nose to nose.
      this.scare -= dt;
      this.scareAge += dt;
      const { root, head } = this.figure;
      const near = 0.49 + 1.9 * Math.exp(-this.scareAge * 9);
      root.visible = true;
      root.rotation.y = 0;
      root.position.set(clamp(this.me.p.x, 2 - this.level.hall, this.level.hall - 2), -0.6, this.me.p.z);
      this.figure.pose(dt, this.clock, { state: "hunt", speed: 0 });
      head.rotation.y = 0;
      head.updateWorldMatrix(true, false);
      const face = head.localToWorld(new THREE.Vector3(0, 0.07, 0.1));
      const j = this.scareAge > 0.15 ? 0.035 : 0;
      cam.position.set(face.x + (R() - 0.5) * j, face.y - 0.06 + (R() - 0.5) * j, face.z + near);
      cam.lookAt(face);
      this.torch.position.copy(cam.position).add(new THREE.Vector3(0.12, -0.3, 0.2)); // lit from below
      this.torch.target.position.copy(face);
      this.torch.target.updateMatrixWorld();
      this.torch.intensity = 1.5;
      this.dark = this.darkFor = 1;
      if (this.scare <= 0) {
        root.visible = false;
        this.darkFor = 0;
      }
      if (this.scare <= 0) this.hud({ scare: false });
      return;
    }
    const who = this.me.alive ? this.me.p : this.they.alive ? this.they : this.blocks[this.me.p.safe] ? { x: this.blocks[this.me.p.safe].cx, y: 0.5, z: this.blocks[this.me.p.safe].cz } : this.me.p;
    const l = this.look;
    l.idle += dt;
    // when you just run ahead without steering the view, it slowly looks ahead too
    if (!this.freeLook && l.idle > 0.9 && this.me.alive && this.me.p.vz < -2) l.yaw = turn(l.yaw, clamp(-this.me.p.vx * 0.05, -0.3, 0.3), 0.7, dt);
    const fp = this.firstPerson && this.me.alive;
    this.eye = this.eye || new THREE.Vector3(who.x, who.y, who.z);
    const far = this.eye.distanceTo(new THREE.Vector3(who.x, who.y, who.z)) > 7;
    const f = far ? 1e3 : 1;
    this.eye.x = damp(this.eye.x, who.x, (fp ? 60 : 18) * f, dt);
    this.eye.z = damp(this.eye.z, who.z, (fp ? 60 : 18) * f, dt);
    this.eye.y = damp(this.eye.y, who.y, (fp ? 40 : 9) * f, dt); // smooth over the hops
    const fwd = new THREE.Vector3(-Math.sin(l.yaw) * Math.cos(l.pitch), -Math.sin(l.pitch), -Math.cos(l.yaw) * Math.cos(l.pitch));
    const head = new THREE.Vector3(this.eye.x, this.eye.y + (fp ? 0.86 : 1.02), this.eye.z);
    if (fp) cam.position.copy(head);
    else {
      cam.position.copy(head).addScaledVector(fwd, this.camera.aspect < 0.9 ? -5.2 : -4.7);
      cam.position.y = clamp(cam.position.y, 0.3, 5.2);
      cam.position.x = clamp(cam.position.x, -this.level.hall + 0.3, this.level.hall - 0.3);
      cam.position.z = Math.min(8.4, cam.position.z);
    }
    this.shake = (this.shake || 0) * Math.exp(-3 * dt);
    const j = this.shake + (["hunt", "chase"].includes(this.hunter.state) ? clamp(0.09 - this.distance() * 0.011, 0, 0.09) : 0);
    cam.position.x += (R() - 0.5) * j;
    cam.position.y += (R() - 0.5) * j;
    cam.lookAt(head.clone().addScaledVector(fwd, 6));
    const base = this.camera.aspect < 0.9 ? 74 : 60;
    const want = base + (this.hunter.state === "chase" ? 7 : 0);
    if (Math.abs(cam.fov - want) > 0.1) {
      cam.fov = damp(cam.fov, want, 3, dt);
      cam.updateProjectionMatrix();
    }
    this.torch.position.copy(head).addScaledVector(fwd, 0.2);
    this.torch.target.position.copy(head).addScaledVector(fwd, 9);
    this.torch.target.updateMatrixWorld();
    const blink = this.dark > 0.3 && Math.sin(this.clock * 37) > 0.2 ? 0.1 : 1;
    this.torch.intensity = this.level.torch && this.me.alive ? 60 * blink : 0;
  }

  /* ------------------------------------------------------------ dread */
  /** The director: decides when to breathe down your neck and when to let you rest. */
  mood(dt, paused) {
    const h = this.hunter;
    const d = this.distance();
    const awake = ["rouse", "hunt", "search", "chase"].includes(h.state);
    const goal = paused || h.state === "wait" ? 0 : clamp(1.15 - d / (awake ? 17 : 11), 0, 1) * (awake ? 1 : 0.55);
    this.tension = damp(this.tension || 0, goal, 2.2, dt);
    this.me.loud = Math.max(0, this.me.loud - dt * 1.3);
    const n = this.next;
    const every = (key, t, fn) => {
      n[key] -= dt;
      if (n[key] <= 0) {
        n[key] = t();
        fn();
      }
    };
    every("drip", () => 0.7 + R() * 3.5, () => this.audio.drip());
    if (!paused) {
      if (d < 15 && h.state !== "feed") every("breath", () => (awake ? 2.1 : 4.5) + R(), () => this.audio.breath(clamp(1.1 - d / 15, 0.08, 1), this.pan(h.x, h.z)));
      if (this.tension > 0.22) every("heart", () => 1.15 - this.tension * 0.72, () => this.audio.heart(this.tension));
      const { dread } = this.level;
      every("omen", () => 7 + (1 - dread) * 12 + R() * 9, () => {
        if (awake || !this.me.alive) return; // never on top of the real thing
        const pick = R();
        const side = R() * 2 - 1;
        if (pick < 0.3) this.audio.whisper(side);
        else if (pick < 0.5) this.audio.creak(side);
        else if (pick < 0.62 + dread * 0.12) this.tune = 9;
        else if (dread > 0.25) {
          if (R() < dread * 0.7) {
            this.darkFor = 0.7 + dread * 1.2 + R() * 0.8;
            this.audio.rumble(side);
          }
          this.haunt();
        }
      });
      if (this.tune > 0) every("tune", () => 0.55 + R() * 0.25, () => this.audio.musicBox(12 - this.tune--));
      this.stepFigure(dt);
      if (h.state === "drift") every("bubble", () => 1.6 + R() * 3, () => d < 12 && this.scenery.ripple(h.x + R() - 0.5, h.z + R() - 0.5, 0.2));
    }

    n.hud -= dt;
    if (n.hud <= 0) {
      n.hud = 0.12;
      const m = this.me;
      this.hud({
        live: {
          paused: paused && (!this.met || this.clock - this.openedAt > 3.5), behind: this.heartBehind(), heart: this.they.alive ? 0 : Math.round(Math.hypot(this.blocks[this.they.safe].cx - m.p.x, this.blocks[this.they.safe].cz - m.p.z)), tension: r2(this.tension), noise: r2(m.loud), stones: this.stoneCount, direct: this.link.direct,
          button: this.buttonHint(), found: this.clock - (this.foundAt ?? -9) < 2.2, mateLost: !this.they.alive && !paused, wet: m.alive && m.p.wet, lostFor: m.alive ? 0 : Math.floor(m.lost), chase: !!this.level.chase,
          mate: Math.round(Math.hypot(this.they.x - m.p.x, this.they.z - m.p.z)), atExit: m.p.on === this.level.exit, 
        },
      });
    }
  }

  /** What the buttons near you want, in one word the screen can explain. */
  buttonHint() {
    const { p, alive } = this.me;
    if (!alive) return null;
    const on = p.on >= 0 ? this.blocks[p.on] : null;
    const gate = (g) => this.blocks.find((b) => b.kind === "gate" && b.group === g);
    if (on?.kind === "plate") {
      const g = gate(on.group);
      if (!g) return this.they.alive && this.they.z > this.blocks[this.level.exit].z + 6 ? "hold" : null;
      return g.open ? null : "other";
    }
    const mate = this.they.alive && this.they.on >= 0 ? this.blocks[this.they.on] : null;
    if (mate?.kind === "plate" && Math.abs(mate.cz - p.z) < 14) {
      const g = gate(mate.group);
      return g ? (g.open ? null : "yours") : "cross";
    }
    return this.blocks.some((b) => b.kind === "gate" && !b.open && p.z - b.z > 0 && p.z - b.z < 4) ? "both" : null;
  }

  /** Is the heart I need to reach out of view, back the way we came? */
  heartBehind() {
    if (this.they.alive || !this.me.alive || this.level.chase) return false;
    const b = this.blocks[this.they.safe];
    const { yaw } = this.look;
    return -(b.cx - this.me.p.x) * Math.sin(yaw) - (b.cz - this.me.p.z) * Math.cos(yaw) < -0.5;
  }

  /** Something standing in the mist ahead. Only on YOUR screen. */
  haunt() {
    const { p } = this.me;
    const z = p.z - 15 - R() * 5;
    if (z < this.level.end + 2) return;
    this.figure.root.position.set((R() < 0.5 ? -1 : 1) * (1.5 + R() * (this.level.hall - 3)), -0.95, z);
    this.figure.root.rotation.y = 0;
    this.figure.root.visible = true;
    this.figureFor = 3.5 + R() * 2;
    this.audio.whisper(this.pan(this.figure.root.position.x, z));
  }
  stepFigure(dt) {
    if (!this.figure.root.visible || this.scare > 0) return;
    this.figureFor -= dt;
    this.figure.pose(dt, this.clock, { state: "search", speed: 0 });
    if (this.figureFor < 0 || Math.abs(this.figure.root.position.z - this.me.p.z) < 9.5) {
      this.figure.root.visible = false;
      this.darkFor = Math.max(this.darkFor, 0.14);
    }
  }

  /* ------------------------------------------------------------ odds and ends */
  steer(x, z, sneak) {
    Object.assign(this.input, { x, z, sneak });
  }
  jump() {
    this.input.jump = true;
  }
  setSoft(on) {
    this.soft = on;
  }
  /** With a mouse the view is entirely yours: it never drifts by itself. */
  setFreeLook(on) {
    this.freeLook = on;
  }
  setView(first) {
    this.firstPerson = first;
    this.look.pitch = first ? 0.12 : 0.4;
  }
  turnView(dx, dy) {
    this.look.yaw -= dx;
    this.look.pitch = clamp(this.look.pitch + dy, this.firstPerson ? -1 : -0.25, 1.15);
    this.look.idle = 0;
  }
  resize() {
    const w = this.stage.clientWidth || 1;
    const h = this.stage.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.audio.close();
    this.scenery.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) m?.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    delete this.stage.world;
  }
}
export { T, LEVELS };
