import * as THREE from "three";
import { FLEET, SIZE, shipCells, validFleet } from "@/lib/games/battleship";
import { makeShip, makeMissile, makeJet } from "./ships";
import { Effects } from "./particles";
import { sfx } from "@/lib/sfx";

const MINE_Z = 22; // the two seas sit this far either side of the middle
const LEVEL = 0.2; // height of the grid above the water
const half = (SIZE - 1) / 2;
const lenOf = (id) => FLEET.find((f) => f.id === id).len;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const smooth = (k) => k * k * (3 - 2 * k);

const waveAt = (x, z, t) => 0.07 * Math.sin(x * 0.6 + t * 1.1) + 0.05 * Math.sin(z * 0.85 - t * 1.4) + 0.03 * Math.sin((x + z) * 1.5 + t * 2);

function skyFor(hour) {
  if (hour >= 6.5 && hour < 17) return { top: "#3D8FD1", low: "#CBEAF6", deep: "#0B5C86", shallow: "#2FA5BD", sun: "#FFF4DA", light: 3, amb: 2.4, sunPos: [14, 22, -18], night: 0 };
  if ((hour >= 5 && hour < 6.5) || (hour >= 17 && hour < 19)) return { top: "#5B4B8A", low: "#FFB48A", deep: "#1F4166", shallow: "#C9697F", sun: "#FFB070", light: 3, amb: 2.4, sunPos: [6, 7, -40], night: 0.25 };
  return { top: "#131C4A", low: "#5A7DB5", deep: "#0E3A66", shallow: "#2C7FA3", sun: "#DCE6FF", light: 3, amb: 3.2, sunPos: [-12, 20, -26], night: 1 };
}

function textSprite(text, { color = "#fff", bg = null, size = 0.62, px = 64 } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = px * 2;
  const g = c.getContext("2d");
  if (bg) {
    g.fillStyle = bg;
    g.beginPath();
    g.arc(px, px, px * 0.92, 0, 7);
    g.fill();
  }
  g.fillStyle = color;
  g.font = `700 ${px * 1.1}px Quicksand, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, px, px * 1.06);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
  s.scale.setScalar(size);
  return s;
}

/** A tiling ripple picture. Reading it is far cheaper than doing the maths per
 *  pixel, which is what made the old water slow on phones and laptops. */
export function rippleTexture() {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  const waves = Array.from({ length: 26 }, (_, i) => {
    const f = 2 + Math.floor(i / 2.2);
    const a = (i * 2.399) % 6.283;
    return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), i * 1.7, 1 / (f * 0.8)];
  });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let h = 0, dx = 0, dy = 0;
      for (const [fx, fy, ph, amp] of waves) {
        const t = ((x * fx + y * fy) / n) * 6.283 + ph;
        h += Math.sin(t) * amp;
        dx += Math.cos(t) * amp * fx;
        dy += Math.cos(t) * amp * fy;
      }
      data.set([128 + dx * 9, 128 + dy * 9, 128 + h * 34, 255].map((v) => Math.max(0, Math.min(255, v))), (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * The Battleship world. The big picture is always the enemy's sea; your own
 * fleet is drawn live into a small frame in the corner. The page lays out two
 * empty boxes (mainEl, insetEl) and this fills them, so it works the same in
 * portrait, landscape and full screen.
 */
export class SeaScene {
  constructor(stage, { mainEl, insetEl, onTarget, onFleet }) {
    this.stage = stage;
    this.mainEl = mainEl;
    this.insetEl = insetEl;
    this.onTarget = onTarget;
    this.onFleet = onFleet;
    this.setup = false;
    this.showMine = true; // main picture: my sea while placing, theirs in battle
    this.canAim = false;
    this.tweens = new Set();
    this.dead = false;
    this.shake = { mine: 0, foe: 0 };
    this.push = { x: 0, z: 0, k: 0 }; // camera leaning toward a shot
    this.frames = {};

    const now = new Date();
    const sky = skyFor(now.getHours() + now.getMinutes() / 60);
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }));
    this.quality = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.quality);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.setScissorTest(true);
    r.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none";
    stage.prepend(r.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.Fog(sky.low, 45, 110);
    this.mainCam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
    this.insetCam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
    const sun = new THREE.DirectionalLight(sky.sun, sky.light);
    sun.position.set(...sky.sunPos);
    scene.add(sun, new THREE.HemisphereLight(sky.low, sky.deep, sky.amb));
    this.flash = new THREE.PointLight("#FFB25E", 0, 14);
    scene.add(this.flash);

    this.buildSky(sky);
    this.buildWater(sky);
    this.fx = new Effects(scene);
    this.boards = { mine: this.buildBoard("mine", MINE_Z, "#C9ECFF"), foe: this.buildBoard("foe", -MINE_Z, "#FFFFFF") };
    this.buildMist();
    this.buildReticle();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(stage);
    this.resize();
    this.bindInput(r.domElement);

    this.last = performance.now();
    this.time = 0;
    this.slow = 0;
    this.loop = (t) => {
      if (this.dead) return;
      this.raf = requestAnimationFrame(this.loop);
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      this.step(dt);
      this.tune(dt);
    };
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Drops the resolution a notch if this device can't keep up. */
  tune(dt) {
    this.slow = this.slow * 0.96 + dt * 0.04;
    this.ticks = (this.ticks || 0) + 1;
    if (this.ticks < 90 || this.slow < 0.027 || this.quality <= 0.8) return;
    this.ticks = 0;
    this.quality = Math.max(0.8, this.quality * 0.75);
    this.renderer.setPixelRatio(this.quality);
    this.resize();
  }

  buildSky(sky) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(sky.top) }, low: { value: new THREE.Color(sky.low) }, sunC: { value: new THREE.Color(sky.sun) },
        sunD: { value: new THREE.Vector3(...sky.sunPos).normalize() }, night: { value: sky.night },
      },
      vertexShader: `varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 d; uniform vec3 top,low,sunC,sunD; uniform float night;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
        void main(){ vec3 n=normalize(d); vec3 c=mix(low,top,pow(clamp(n.y*1.6,0.,1.),.6));
          float s=dot(n,sunD); c+=sunC*(smoothstep(.9985,.9992,s)*1.1+pow(max(s,0.),80.)*.3);
          vec3 g=floor(n*160.); c+=night*step(.9975,h(g))*step(.05,n.y)*.8;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), m));
    // a few islands on the horizon
    const rock = new THREE.MeshStandardMaterial({ color: sky.night > 0.5 ? "#33506B" : "#6E9A78", flatShading: true, roughness: 1 });
    for (const [x, z, s] of [[-34, -62, 9], [-22, -70, 6], [30, -66, 10], [44, -58, 6], [-40, 0, 6], [42, 6, 7]]) {
      const g = new THREE.ConeGeometry(s, s * 0.6, 9, 3);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(i * 12.9) * s * 0.09);
      g.computeVertexNormals();
      const island = new THREE.Mesh(g, rock);
      island.position.set(x, s * 0.22, z);
      this.scene.add(island);
    }
  }

  buildWater(sky) {
    this.waterU = {
      t: { value: 0 }, map: { value: rippleTexture() }, deep: { value: new THREE.Color(sky.deep) }, shallow: { value: new THREE.Color(sky.shallow) },
      skyC: { value: new THREE.Color(sky.low) }, sunC: { value: new THREE.Color(sky.sun) }, sunD: { value: new THREE.Vector3(...sky.sunPos).normalize() },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.waterU,
      vertexShader: `uniform float t; varying vec3 w;
        void main(){ vec3 p=position;
          p.y+=.07*sin(p.x*.6+t*1.1)+.05*sin(p.z*.85-t*1.4)+.03*sin((p.x+p.z)*1.5+t*2.);
          w=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float t; uniform sampler2D map; uniform vec3 deep,shallow,skyC,sunC,sunD; varying vec3 w;
        void main(){
          vec3 a=texture2D(map,w.xz*.055+vec2(t*.012,t*.007)).rgb;
          vec3 b=texture2D(map,w.zx*.12+vec2(-t*.017,t*.013)).rgb;
          vec2 s=(a.xy+b.xy-1.); float h=(a.z+b.z)*.5;
          vec3 N=normalize(vec3(-s.x*.55,1.,-s.y*.55)); vec3 V=normalize(cameraPosition-w);
          vec3 c=mix(deep,shallow,smoothstep(.28,.72,h));
          c+=shallow*smoothstep(.035,.0,abs(a.z-b.z))*.22;           // thin caustic lines
          c=mix(c,skyC,clamp(pow(1.-max(dot(N,V),0.),3.)*.7,0.,.75));
          c+=sunC*pow(max(dot(reflect(-sunD,N),V),0.),240.)*.5;       // sparkle
          float d=length(cameraPosition-w); c=mix(c,skyC,smoothstep(45.,110.,d));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const g = new THREE.PlaneGeometry(220, 220, 130, 130);
    g.rotateX(-Math.PI / 2);
    this.scene.add(new THREE.Mesh(g, mat));
  }

  buildBoard(name, z, color) {
    const group = new THREE.Group();
    group.position.z = z;
    const pts = [];
    for (let i = 0; i <= SIZE; i++) {
      const v = i - SIZE / 2;
      pts.push(v, LEVEL, -SIZE / 2, v, LEVEL, SIZE / 2, -SIZE / 2, LEVEL, v, SIZE / 2, LEVEL, v);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.6 })));
    for (let i = 0; i < SIZE; i++) {
      const a = textSprite("ABCDEFGHIJ"[i], { size: 0.8 });
      a.position.set(i - half, LEVEL + 0.1, -SIZE / 2 - 0.5);
      const b = textSprite(String(i + 1), { size: 0.8 });
      b.position.set(-SIZE / 2 - 0.5, LEVEL + 0.1, i - half);
      group.add(a, b);
    }
    this.scene.add(group);
    return { name, group, z, ships: {}, marks: new Map(), fires: [], extras: [] };
  }

  /** Every square of theirs you haven't tried is covered by mist. */
  buildMist() {
    const g = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
    this.mist = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: "#EAF6FF", transparent: true, opacity: 0.2, depthWrite: false }), SIZE * SIZE);
    this.mist.frustumCulled = false;
    this.boards.foe.group.add(this.mist);
    this.clearMist();
  }
  setMist(x, y, on) {
    this.mist.setMatrixAt(y * SIZE + x, new THREE.Matrix4().makeScale(on ? 1 : 0, 1, on ? 1 : 0).setPosition(x - half, LEVEL + 0.01, y - half));
    this.mist.instanceMatrix.needsUpdate = true;
  }
  clearMist() {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) this.setMist(x, y, true);
  }

  buildReticle() {
    const g = (this.reticle = new THREE.Group());
    this.cells = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94), new THREE.MeshBasicMaterial({ color: "#FF4D6D", transparent: true, opacity: 0.4, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      g.add(m);
      return m;
    });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    this.ring.rotation.x = -Math.PI / 2;
    g.add(this.ring);
    g.visible = false;
    g.position.y = LEVEL + 0.03;
    this.scene.add(g);
  }

  show(whose) {
    this.showMine = whose === "mine";
  }
  allowAim(on) {
    this.canAim = on;
  }

  /** weapon: fire | airstrike | sonar */
  setTarget(cell, weapon = "fire") {
    this.target = cell;
    if (!cell) return;
    const spots = weapon === "sonar" ? [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b])) : weapon === "airstrike" ? [[-1, 0], [0, 0], [1, 0]] : [[0, 0]];
    this.cells.forEach((m, i) => {
      const s = spots[i];
      m.visible = !!s && cell.x + s[0] >= 0 && cell.x + s[0] < SIZE && cell.y + s[1] >= 0 && cell.y + s[1] < SIZE;
      if (s) m.position.set(s[0], 0, s[1]);
      m.material.color.set(weapon === "sonar" ? "#4FD1C5" : "#FF4D6D");
    });
    this.reticle.position.x = cell.x - half;
    this.reticle.position.z = cell.y - half - MINE_Z;
  }

  resize() {
    this.W = this.stage.clientWidth || 1;
    this.H = this.stage.clientHeight || 1;
    this.renderer.setSize(this.W, this.H, false);
    this.frames = {};
  }

  /**
   * Points a camera so the whole grid exactly fills `rect` inside a W x H
   * picture. Only recalculated when something about the layout changes.
   */
  frame(cam, z, rect, W, H) {
    const key = [z, rect.x, rect.y, rect.w, rect.h, W, H].map(Math.round).join();
    const known = this.frames[cam.uuid];
    if (known?.key === key) return known;
    const target = new THREE.Vector3(0, 0, z);
    const tilt = rect.w / rect.h < 1.05 ? 1.22 : 1.06; // narrow boxes look down more
    const dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    cam.aspect = W / H;
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    const corners = [[-5.95, -6], [5.2, -6], [-5.95, 5.2], [5.2, 5.2]].map(([x, y]) => new THREE.Vector3(x, LEVEL, z + y));
    let box;
    let d = 7;
    for (; d < 90; d += 0.25) {
      cam.position.copy(target).addScaledVector(dir, d);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      const p = corners.map((c) => c.clone().project(cam)).map((q) => [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H]);
      const xs = p.map((q) => q[0]);
      const ys = p.map((q) => q[1]);
      box = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
      if (box.r - box.l <= rect.w && box.b - box.t <= rect.h) break;
    }
    cam.setViewOffset(W, H, (box.l + box.r) / 2 - (rect.x + rect.w / 2), (box.t + box.b) / 2 - (rect.y + rect.h / 2), W, H);
    return (this.frames[cam.uuid] = { key, pos: cam.position.clone(), target });
  }

  render() {
    const s = this.stage.getBoundingClientRect();
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
    };
    const t = this.time;
    const aim = (cam, f, shake, push) => {
      const j = () => (Math.random() - 0.5) * shake;
      cam.position.copy(f.pos);
      if (push) cam.position.lerp(new THREE.Vector3(push.x, 5, push.z + 4), push.k * 0.3);
      cam.position.x += j() + Math.sin(t * 0.3) * 0.12;
      cam.position.y += j();
      cam.lookAt(push ? f.target.clone().lerp(new THREE.Vector3(push.x, 0, push.z), push.k * 0.3) : f.target);
    };
    const main = this.showMine ? this.boards.mine : this.boards.foe;
    const f = this.frame(this.mainCam, main.z, box(this.mainEl), this.W, this.H);
    aim(this.mainCam, f, this.shake[main.name], this.push);
    this.renderer.setViewport(0, 0, this.W, this.H);
    this.renderer.setScissor(0, 0, this.W, this.H);
    this.renderer.render(this.scene, this.mainCam);
    if (this.showMine) return;
    const b = box(this.insetEl);
    if (b.w < 20 || b.h < 20) return;
    const pad = Math.min(b.w, b.h) * 0.03;
    const g = this.frame(this.insetCam, MINE_Z, { x: pad, y: pad, w: b.w - pad * 2, h: b.h - pad * 2 }, b.w, b.h);
    aim(this.insetCam, g, this.shake.mine);
    this.renderer.setViewport(b.x, this.H - b.y - b.h, b.w, b.h);
    this.renderer.setScissor(b.x, this.H - b.y - b.h, b.w, b.h);
    this.renderer.render(this.scene, this.insetCam);
  }

  tween(ms, fn) {
    return new Promise((resolve) => this.tweens.add({ t: 0, ms, fn, resolve }));
  }

  place(mesh, ship) {
    const off = (lenOf(ship.id) - 1) / 2;
    mesh.position.set(ship.x - half + (ship.dir === "h" ? off : 0), 0, ship.y - half + (ship.dir === "v" ? off : 0));
    mesh.rotation.set(0, ship.dir === "v" ? -Math.PI / 2 : 0, 0);
  }

  putShip(board, ship, sunk) {
    let s = board.ships[ship.id];
    if (!s) {
      const mesh = makeShip(ship.id);
      board.group.add(mesh);
      s = board.ships[ship.id] = { mesh, sink: 0 };
    }
    s.ship = ship;
    if (!s.dragging) this.place(s.mesh, ship);
    if (sunk && !s.sink) this.wreck(s, 1);
    return s;
  }

  wreck(s, k) {
    s.sink = k;
    s.mesh.material.color.set("#ffffff").lerp(new THREE.Color("#8a7672"), k);
  }

  mark(board, x, y, hit) {
    const key = `${x},${y}`;
    if (board.marks.has(key)) return;
    const g = new THREE.Group();
    g.position.set(x - half, LEVEL, y - half);
    if (hit) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshBasicMaterial({ color: "#FF3B4E", transparent: true, opacity: 0.62, depthWrite: false }));
      p.rotation.x = -Math.PI / 2;
      p.position.y = 0.015;
      g.add(p);
      board.fires.push({ x: x - half, z: y - half + board.z });
    } else {
      const white = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, emissive: "#aebccb", emissiveIntensity: 0.4 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.08, 8, 20), white);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(ring);
    }
    board.group.add(g);
    board.marks.set(key, g);
    if (board.name === "foe") this.setMist(x, y, false);
  }

  reset() {
    for (const board of Object.values(this.boards)) {
      for (const s of Object.values(board.ships)) board.group.remove(s.mesh);
      for (const m of [...board.marks.values(), ...board.extras]) board.group.remove(m);
      board.ships = {};
      board.marks.clear();
      board.fires = [];
      board.extras = [];
    }
    this.clearMist();
    this.setTarget(null);
  }

  /** Brings the picture in line with the server, with no animation. */
  sync(view) {
    const dead = (ship, shots) => shipCells(ship).every((c) => shots.some((s) => s.x === c.x && s.y === c.y));
    view.myFleet?.forEach((s) => this.putShip(this.boards.mine, s, dead(s, view.foeShots)));
    view.foeFleet?.forEach((s) => this.putShip(this.boards.foe, s, dead(s, view.myShots)));
    view.foeShots.forEach((s) => this.mark(this.boards.mine, s.x, s.y, s.hit));
    view.myShots.forEach((s) => this.mark(this.boards.foe, s.x, s.y, s.hit));
  }

  /* ---- placing ships ---- */
  startSetup(fleet) {
    this.reset();
    this.setup = true;
    this.fleet = fleet.map((s) => ({ ...s }));
    this.fleet.forEach((s) => this.putShip(this.boards.mine, s));
  }
  endSetup() {
    this.setup = false;
    this.drag = null;
  }
  setFleet(fleet) {
    this.fleet = fleet.map((s) => ({ ...s }));
    this.fleet.forEach((s) => this.putShip(this.boards.mine, s));
  }

  cellAt(e, z) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.mainCam);
    const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -LEVEL), new THREE.Vector3());
    if (!p) return null;
    return { x: Math.floor(p.x + SIZE / 2), y: Math.floor(p.z - z + SIZE / 2) };
  }

  bindInput(el) {
    const inGrid = (c) => c && c.x >= 0 && c.y >= 0 && c.x < SIZE && c.y < SIZE;
    const clamp = (s) => {
      const max = SIZE - lenOf(s.id);
      return { ...s, x: Math.max(0, Math.min(s.dir === "h" ? max : SIZE - 1, s.x)), y: Math.max(0, Math.min(s.dir === "v" ? max : SIZE - 1, s.y)) };
    };
    const commit = (s) => {
      const next = this.fleet.map((q) => (q.id === s.id ? s : q));
      if (!validFleet(next)) return false;
      this.fleet = next;
      this.onFleet(next);
      return true;
    };
    el.addEventListener("pointerdown", (e) => {
      if (this.setup) {
        const c = this.cellAt(e, MINE_Z);
        const ship = inGrid(c) && this.fleet.find((s) => shipCells(s).some((q) => q.x === c.x && q.y === c.y));
        if (!ship) return;
        el.setPointerCapture(e.pointerId);
        this.drag = { ship, grab: { x: c.x - ship.x, y: c.y - ship.y }, now: ship, moved: false };
        this.boards.mine.ships[ship.id].dragging = true;
      } else if (this.canAim && !this.showMine) {
        const c = this.cellAt(e, -MINE_Z);
        if (inGrid(c)) this.onTarget(c);
      }
    });
    el.addEventListener("pointermove", (e) => {
      const d = this.drag;
      if (!d) return;
      const c = this.cellAt(e, MINE_Z);
      if (!c) return;
      const next = clamp({ ...d.ship, x: c.x - d.grab.x, y: c.y - d.grab.y });
      if (next.x === d.now.x && next.y === d.now.y) return;
      d.now = next;
      d.moved = true;
      const m = this.boards.mine.ships[d.ship.id].mesh;
      this.place(m, next);
      const ok = validFleet(this.fleet.map((q) => (q.id === next.id ? next : q)));
      m.material.color.set(ok ? "#ffffff" : "#FF6B6B");
    });
    const drop = () => {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      const s = this.boards.mine.ships[d.ship.id];
      s.dragging = false;
      s.mesh.material.color.set("#ffffff");
      if (d.moved) commit(d.now);
      else {
        // a tap turns the ship; nudge it along until it fits
        const turned = { ...d.ship, dir: d.ship.dir === "h" ? "v" : "h" };
        const tries = [0, -1, 1, -2, 2, -3, 3, -4, 4].map((k) => clamp(turned.dir === "v" ? { ...turned, y: turned.y + k } : { ...turned, x: turned.x + k }));
        if (!tries.some(commit)) sfx.ouch();
        else sfx.tap();
      }
      this.putShip(this.boards.mine, this.fleet.find((q) => q.id === d.ship.id));
    };
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
  }

  /* ---- things that happen ---- */
  async missileTo(p, board, onStep) {
    const m = makeMissile();
    m.scale.setScalar(1.5);
    // Mine leave from my side of the screen, theirs come over the horizon.
    const from = board.name === "foe" ? new THREE.Vector3(p.x * 0.4 + 2.5, 1, board.z + 8.5) : new THREE.Vector3(p.x * 0.4 - 3, 1.5, board.z - 13);
    this.scene.add(m);
    const high = 5.5;
    const at = (k) => new THREE.Vector3(from.x + (p.x - from.x) * k, from.y + (LEVEL - from.y) * k + Math.sin(k * Math.PI) * high, from.z + (p.z - from.z) * k);
    const up = new THREE.Vector3(0, 1, 0);
    let puffed = 0;
    await this.tween(1050, (k) => {
      const e = k * (0.55 + 0.45 * k); // speeds up on the way down
      const a = at(e);
      m.position.copy(a);
      m.quaternion.setFromUnitVectors(up, at(e + 0.01).sub(a).normalize());
      for (; puffed < k * 46; puffed++) {
        const q = puffed / 46;
        this.fx.trail(at(Math.max(0, q * (0.55 + 0.45 * q) - 0.03)));
      }
      onStep?.(k);
    });
    this.scene.remove(m);
  }

  async impact(board, c) {
    const p = new THREE.Vector3(c.x - half, LEVEL, c.y - half + board.z);
    if (c.hit) {
      sfx.boom();
      this.fx.explosion(p);
      this.shake[board.name] = 0.4;
      this.flash.position.set(p.x, 1.6, p.z);
      this.flash.intensity = 70;
      navigator.vibrate?.(60);
    } else {
      sfx.splash();
      this.fx.splash(p);
      this.shake[board.name] = 0.07;
    }
    this.mark(board, c.x, c.y, c.hit);
    if (c.sunk) await this.sinkShip(board, c.sunk);
  }

  async sinkShip(board, ship) {
    await wait(420);
    if (this.dead) return;
    sfx.sink();
    navigator.vibrate?.([80, 50, 160]);
    const s = this.putShip(board, ship);
    for (const c of shipCells(ship)) {
      this.fx.explosion(new THREE.Vector3(c.x - half, LEVEL, c.y - half + board.z), 0.65);
      this.shake[board.name] = 0.45;
      await wait(110);
    }
    await this.tween(1300, (k) => this.wreck(s, Math.max(0.001, smooth(k))));
  }

  async play(e, youFired) {
    if (this.dead) return;
    const board = youFired ? this.boards.foe : this.boards.mine;
    const spot = (c) => new THREE.Vector3(c.x - half, LEVEL, c.y - half + board.z);
    if (e.kind === "sonar") {
      sfx.sonar();
      const p = spot(e);
      [0, 0.3, 0.6].forEach((delay) => this.fx.ring(p, { size: 2.2, life: 1, delay, color: "#5EEAD4" }));
      await wait(1500);
      if (this.dead || e.count == null) return;
      const s = textSprite(String(e.count), { bg: e.count ? "#0F9F8F" : "#55616C", size: 0.95 });
      s.position.set(e.x - half, 1.1, e.y - half);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: "#2DD4BF", transparent: true, opacity: 0.22, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(e.x - half, LEVEL + 0.005, e.y - half);
      board.group.add(s, pad);
      board.extras.push(s, pad);
      return;
    }
    if (e.kind === "airstrike") {
      const jet = makeJet();
      jet.scale.setScalar(1.25);
      this.scene.add(jet);
      sfx.jet();
      const z = e.cells[0].y - half + board.z;
      const hits = [...e.cells].sort((a, b) => a.x - b.x);
      let dropped = 0;
      const falls = [];
      await this.tween(1900, (k) => {
        jet.position.set(-15 + k * 30, 4 - Math.sin(k * Math.PI) * 0.8, z);
        jet.rotation.x = Math.sin(k * 9) * 0.14;
        if (Math.random() < 0.5) this.fx.trail({ x: jet.position.x - 1.2, y: jet.position.y, z }, 0.7);
        while (dropped < hits.length && jet.position.x > hits[dropped].x - half - 1.4) falls.push(this.bomb(hits[dropped++], jet.position.clone(), board));
      });
      this.scene.remove(jet);
      await Promise.all(falls);
    } else {
      sfx.launch();
      const c = e.cells[0];
      const p = spot(c);
      const lean = youFired ? (k) => (this.push = { x: p.x, z: p.z, k: smooth(k) }) : null;
      await this.missileTo(p, board, lean);
      if (this.dead) return;
      await this.impact(board, c);
      if (lean) {
        await wait(260);
        await this.tween(600, (k) => lean(1 - k));
      }
    }
    await wait(500);
  }

  async bomb(c, from, board) {
    const m = makeMissile();
    m.rotation.x = Math.PI;
    this.scene.add(m);
    const to = new THREE.Vector3(c.x - half, LEVEL, c.y - half + board.z);
    await this.tween(480, (k) => m.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k * k, to.z));
    this.scene.remove(m);
    if (!this.dead) await this.impact(board, c);
  }

  step(dt) {
    this.time += dt;
    const t = this.time;
    for (const w of [...this.tweens]) {
      w.t += dt * 1000;
      const k = Math.min(1, w.t / w.ms);
      w.fn(k);
      if (k === 1) {
        this.tweens.delete(w);
        w.resolve();
      }
    }
    this.waterU.t.value = t;
    for (const b of Object.values(this.boards)) {
      for (const s of Object.values(b.ships)) {
        const m = s.mesh;
        m.position.y = waveAt(m.position.x, m.position.z + b.z, t) + (s.dragging ? 0.45 : 0.04) - s.sink * 0.2;
        m.rotation.z = Math.sin(t * 0.9 + m.position.x) * 0.018 + s.sink * 0.13;
        m.rotation.x = Math.cos(t * 0.8 + m.position.z) * 0.03 + s.sink * 0.2;
      }
      for (const f of b.fires) this.fx.flame(f.x, 0.4, f.z, dt);
    }
    this.reticle.visible = !!this.target && !this.showMine;
    this.ring.scale.setScalar(1 + Math.sin(t * 6) * 0.1);
    this.flash.intensity *= Math.exp(-7 * dt);
    this.shake.mine *= Math.exp(-5 * dt);
    this.shake.foe *= Math.exp(-5 * dt);
    this.fx.update(dt);
    this.render();
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    for (const w of this.tweens) w.resolve();
    this.tweens.clear();
    this.waterU.map.value.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
