import * as THREE from "three";
import { rippleTexture } from "../sea/SeaScene";

const R = Math.random;
export const CEIL = 5.6;

/** A lump of broken tile, just the right size to throw. */
export function rockGeometry(size) {
  const g = new THREE.IcosahedronGeometry(size, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 41 + p.getY(i) * 57 + p.getZ(i) * 73));
    p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.8, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

function canvasTexture(size, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Old bathhouse tiles: chipped, stained, with long dark streaks. */
const tileTexture = () =>
  canvasTexture(512, (g, n) => {
    g.fillStyle = "#39423f";
    g.fillRect(0, 0, n, n);
    const k = n / 8;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const v = 128 + R() * 46 - (R() < 0.08 ? 70 : 0);
        g.fillStyle = `rgb(${v * 0.92},${v},${v * 0.95})`;
        g.fillRect(x * k + 2, y * k + 2, k - 4, k - 4);
        g.fillStyle = "rgba(255,255,255,.07)";
        g.fillRect(x * k + 4, y * k + 4, k - 14, 5);
      }
    for (let i = 0; i < 26; i++) {
      const x = R() * n;
      const h = n * (0.3 + R() * 0.7);
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, `rgba(12,18,14,${0.25 + R() * 0.45})`);
      grad.addColorStop(1, "rgba(12,18,14,0)");
      g.fillStyle = grad;
      g.fillRect(x, 0, 4 + R() * 22, h);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${30 + R() * 30},${45 + R() * 30},25,${R() * 0.25})`;
      g.beginPath();
      g.arc(R() * n, R() * n, 6 + R() * 50, 0, 7);
      g.fill();
    }
  }, true);

const stoneTexture = () =>
  canvasTexture(256, (g, n) => {
    g.fillStyle = "#9aa39c";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) {
      const v = 95 + R() * 110;
      g.fillStyle = `rgba(${v},${v * 1.02},${v * 0.97},.35)`;
      g.fillRect(R() * n, R() * n, 1 + R() * 5, 1 + R() * 5);
    }
    g.strokeStyle = "rgba(25,32,30,.55)";
    for (let i = 0; i < 5; i++) {
      let x = R() * n;
      let y = R() * n;
      g.lineWidth = 0.6 + R() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 7; s++) g.lineTo((x += R() * 60 - 30), (y += R() * 60 - 30));
      g.stroke();
    }
  });

const puffTexture = () =>
  canvasTexture(256, (g, n) => {
    for (let i = 0; i < 70; i++) {
      const a = R() * 6.28;
      const d = R() ** 0.7 * n * 0.3;
      const r = n * (0.07 + R() * 0.15);
      const x = n / 2 + Math.cos(a) * d;
      const y = n / 2 + Math.sin(a) * d;
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, "rgba(255,255,255,.15)");
      c.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = c;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });

/** Something was dragged along here. */
const bloodTexture = () =>
  canvasTexture(512, (g, n) => {
    g.lineCap = "round";
    const smear = (x, y, len, a) => {
      for (let i = 0; i < 46; i++) {
        const o = (R() - 0.5) * 70;
        g.strokeStyle = `rgba(${70 + R() * 60},${R() * 8},${R() * 8},${0.12 + R() * 0.3})`;
        g.lineWidth = 1 + R() * 7;
        g.beginPath();
        g.moveTo(x - Math.sin(a) * o, y + Math.cos(a) * o);
        const l = len * (0.5 + R() * 0.5);
        g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 - Math.sin(a) * o, y + Math.sin(a) * l * 0.5 + Math.cos(a) * o + 20, x + Math.cos(a) * l, y + Math.sin(a) * l + o * 0.4);
        g.stroke();
      }
    };
    smear(90, 170, 330, 0.12);
    // a hand, sliding down
    for (let f = 0; f < 5; f++) smear(200 + f * 34, 120 + Math.abs(f - 2) * 16, 230, 1.45 + f * 0.05 - 0.1);
    for (let i = 0; i < 34; i++) {
      const x = 60 + R() * 400;
      const y = 90 + R() * 160;
      const h = 30 + R() * 220;
      g.strokeStyle = `rgba(${75 + R() * 45},4,5,.75)`;
      g.lineWidth = 1.5 + R() * 3.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 6, Math.min(n - 12, y + h));
      g.stroke();
      g.fillStyle = "rgba(95,4,6,.8)";
      g.beginPath();
      g.arc(x, y, 2 + R() * 8, 0, 7);
      g.fill();
    }
  });

/** Kept between levels, so changing level is instant. */
export class Scenery {
  constructor(scene) {
    this.scene = scene;
    this.tex = { tile: tileTexture(), stone: stoneTexture(), puff: puffTexture(), ripple: rippleTexture(), blood: bloodTexture() };
    this.buildWater();
    this.buildSmoke();
    this.lamps = [0, 1, 2].map(() => {
      const l = new THREE.PointLight("#ffd9a0", 0, 15, 1.7);
      scene.add(l);
      return l;
    });
    this.sky = new THREE.HemisphereLight("#9fc4c0", "#0a1210", 1);
    scene.add(this.sky);
    this.group = null;
    this.rock = rockGeometry(0.15);
    this.rockMat = new THREE.MeshStandardMaterial({ color: "#d2cbc4", roughness: 0.7, emissive: "#ff5f9a", emissiveIntensity: 0.4, flatShading: true });
  }

  buildWater() {
    this.drops = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 99, 0)); // x, z, age, strength
    this.nextDrop = 0;
    this.wu = {
      t: { value: 0 }, map: { value: this.tex.ripple }, drops: { value: this.drops }, fogC: { value: new THREE.Color() }, fogD: { value: 0.06 },
      deep: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, lamp: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      torch: { value: new THREE.Vector4() }, torchDir: { value: new THREE.Vector3(0, 0, -1) }, blood: { value: 0 },
    };
    const g = new THREE.PlaneGeometry(1, 1, 60, 200).rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, uniforms: this.wu,
      vertexShader: `uniform float t; varying vec3 w; varying float vd;
        void main(){ vec4 p=modelMatrix*vec4(position,1.); p.y+=.018*sin(p.x*1.3+t*.9)+.015*sin(p.z*1.7-t*.7); w=p.xyz;
          vec4 v=viewMatrix*p; vd=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform float t,fogD,blood; uniform sampler2D map; uniform vec4 drops[10]; uniform vec4 lamp[3]; uniform vec4 torch; uniform vec3 torchDir,fogC,deep,glow; varying vec3 w; varying float vd;
        void main(){
          vec3 a=texture2D(map,w.xz*.07+vec2(t*.006,t*.004)).rgb, b=texture2D(map,w.zx*.16+vec2(-t*.009,t*.006)).rgb;
          vec2 s=(a.xy+b.xy-1.)*.16; float foam=0.;
          for(int i=0;i<10;i++){ float age=drops[i].z; if(age>5.) continue; vec2 d=w.xz-drops[i].xy; float r=length(d)+.001; float front=age*3.1;
            float k=exp(-abs(r-front)*1.7)*exp(-age*.85)*drops[i].w; s+=d/r*sin((r-front)*7.)*k*.75; foam+=smoothstep(.55,1.,k*sin((r-front)*7.+1.))*.6; }
          vec3 N=normalize(vec3(-s.x,1.,-s.y)), V=normalize(cameraPosition-w);
          float fr=pow(1.-max(dot(N,V),0.),4.);
          vec3 c=mix(deep,glow,.10+fr*.75);
          for(int i=0;i<3;i++){ vec3 L=lamp[i].xyz-w; float d=length(L); L/=d; c+=glow*lamp[i].w*(pow(max(dot(reflect(-L,N),V),0.),70.)*1.5+.05/(1.+d*d*.12)); }
          vec3 TL=torch.xyz-w; float td=length(TL); TL/=td; float cone=smoothstep(.86,.97,dot(-TL,torchDir))*torch.w; c+=vec3(.75,.85,.8)*cone*(pow(max(dot(reflect(-TL,N),V),0.),40.)*.8+.10/(1.+td*.12));
          c+=foam*vec3(.5,.6,.58)*(.25+dot(glow,vec3(.6)));
          c=mix(c,vec3(.20,.0,.01),blood*.55);
          float f=1.-exp(-fogD*fogD*vd*vd); c=mix(c,fogC,f);
          gl_FragColor=vec4(c,mix(.84,1.,max(fr,f)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.water.renderOrder = 2;
    this.scene.add(this.water);
  }
  ripple(x, z, strength) {
    this.drops[this.nextDrop].set(x, z, 0, strength);
    this.nextDrop = (this.nextDrop + 1) % this.drops.length;
  }

  buildSmoke() {
    const COUNT = 46;
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    const at = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) at.set([R() * 2 - 1, 0.25 + R() ** 1.6 * 2.6, R(), R()], i * 4);
    g.setAttribute("at", new THREE.InstancedBufferAttribute(at, 4));
    g.instanceCount = COUNT;
    this.su = { t: { value: 0 }, map: { value: this.tex.puff }, col: { value: new THREE.Color() }, hw: { value: 6 }, cam: { value: 0 }, dens: { value: 1 } };
    this.smoke = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.su,
      vertexShader: `attribute vec4 at; uniform float t,hw,cam; varying vec2 u; varying float a; varying vec3 wp;
        void main(){ float span=34.; float z=cam+5.-mod(at.z*span+cam+t*(.12+at.w*.2),span);
          vec3 p=vec3(at.x*hw+sin(t*.13+at.w*20.)*1.2,at.y,z); vec4 v=viewMatrix*vec4(p,1.);
          float s=4.+at.w*5.; float r=at.w*6.28+t*.05*(at.w-.5); mat2 m=mat2(cos(r),sin(r),-sin(r),cos(r));
          v.xy+=(m*position.xy)*s*vec2(1.25,.72); u=uv; wp=(inverse(viewMatrix)*v).xyz; a=smoothstep(2.5,8.,-v.z)*smoothstep(28.,14.,-v.z); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 col; uniform float dens,hw; varying vec2 u; varying float a; varying vec3 wp;
        void main(){ float k=texture2D(map,u).a*a*dens*smoothstep(.0,1.3,wp.y)*smoothstep(hw+.4,hw-1.4,abs(wp.x))*smoothstep(5.6,4.4,wp.y); if(k<.004) discard; gl_FragColor=vec4(col,k);
          #include <colorspace_fragment>
        }`,
    }));
    this.smoke.frustumCulled = false;
    this.smoke.renderOrder = 5;
    this.scene.add(this.smoke);
  }

  /** Builds one hall and its blocks. */
  load(level, blocks) {
    this.unload();
    this.level = level;
    const g = (this.group = new THREE.Group());
    const tint = new THREE.Color(level.tint);
    const dark = tint.clone().multiplyScalar(0.16 + level.light * 0.17);
    this.scene.fog = new THREE.FogExp2(dark, level.fog);
    this.scene.background = dark.clone();
    this.fogBase = dark.clone();
    this.sky.color.copy(tint).lerp(new THREE.Color("#ffffff"), 0.35);
    this.sky.groundColor.copy(tint).multiplyScalar(0.12);
    this.skyBase = 0.35 + level.light * 0.95;

    const len = -level.end + 22;
    const mid = 9 - len / 2;
    const W = level.hall * 2 + 1;
    this.water.scale.set(W, 1, len);
    this.water.position.z = mid;
    this.wu.fogC.value.copy(dark);
    this.wu.fogD.value = level.fog;
    this.wu.deep.value.copy(tint).multiplyScalar(0.045);
    this.wu.glow.value.copy(tint).lerp(new THREE.Color("#fff1d8"), 0.4).multiplyScalar(0.5);
    this.su.col.value.copy(dark).lerp(tint, 0.42).lerp(new THREE.Color("#ffffff"), 0.1);
    this.su.hw.value = level.hall;
    this.su.dens.value = 0.45 + level.dread * 0.4;

    const wallMat = (rx, ry) => {
      const t = this.tex.tile.clone();
      t.repeat.set(rx, ry);
      t.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ map: t, color: tint.clone().lerp(new THREE.Color("#ffffff"), 0.35), roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
    };
    const plane = (w, h, m, x, y, z, rx, ry) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      g.add(o);
      return o;
    };
    const side = wallMat(len / 3.2, 2);
    plane(len, CEIL + 1, side, -W / 2, (CEIL - 1) / 2, mid, 0, Math.PI / 2);
    plane(len, CEIL + 1, side, W / 2, (CEIL - 1) / 2, mid, 0, -Math.PI / 2);
    plane(W, len, wallMat(W / 3.2, len / 3.2), 0, CEIL, mid, Math.PI / 2, 0);
    plane(W, CEIL + 1, wallMat(W / 3.2, 2), 0, (CEIL - 1) / 2, 9, 0, Math.PI);
    plane(W, CEIL + 1, wallMat(W / 3.2, 2), 0, (CEIL - 1) / 2, 9 - len, 0, 0);

    // columns and the beams between them
    const n = Math.floor(len / 7.5);
    const pillar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.42, CEIL + 1, 10), wallMat(1, 2), n * 2);
    const beam = new THREE.InstancedMesh(new THREE.BoxGeometry(W, 0.5, 0.55), wallMat(4, 0.3), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const z = 4 - i * 7.5;
      pillar.setMatrixAt(i * 2, m4.makeTranslation(-W / 2 + 0.55, (CEIL - 1) / 2, z));
      pillar.setMatrixAt(i * 2 + 1, m4.makeTranslation(W / 2 - 0.55, (CEIL - 1) / 2, z));
      beam.setMatrixAt(i, m4.makeTranslation(0, CEIL - 0.25, z));
    }
    g.add(pillar, beam);

    // hanging lamps
    this.lampAt = [];
    for (let z = -1, i = 0; z > level.end - 3; z -= level.lamps, i++) this.lampAt.push({ x: (i % 2 ? 1 : -1) * level.hall * 0.42, y: 3.7, z, on: 1, seed: R() * 99, broken: R() < level.flicker });
    const bulb = new THREE.MeshBasicMaterial({ color: "#ffe2b0" });
    this.bulbs = this.lampAt.map((l) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bulb.clone());
      o.position.set(l.x, l.y, l.z);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 12, 1, true), new THREE.MeshStandardMaterial({ color: "#2f3a37", side: THREE.DoubleSide, roughness: 0.5 }));
      shade.position.y = 0.13;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, CEIL - l.y), shade.material);
      cord.position.y = (CEIL - l.y) / 2;
      o.add(shade, cord);
      g.add(o);
      return o;
    });

    this.dress(g, level, W, len, mid);

    // the blocks
    const RIM = { solid: "#BFE9DD", sink: "#FFC061", move: "#8FD0FF", crumble: "#FF7F6B", plate: "#FF7FB0", bridge: "#D0A2FF" };
    const gated = new Set(blocks.filter((b) => b.kind === "gate").map((b) => b.group));
    this.finds = new Map();
    this.blockMeshes = blocks.map((b) => {
      if (b.kind === "gate") return this.buildGate(g, b);
      // what stands still stands on the floor, so you can see why it has to walk around
      const depth = ["solid", "plate"].includes(b.kind) ? 2.6 : b.kind === "bridge" ? 0.35 : 0.85;
      const geo = new THREE.BoxGeometry(b.w, depth, b.d);
      const rim = new THREE.Color(RIM[b.kind]);
      const m = new THREE.MeshStandardMaterial({ map: this.tex.stone, color: new THREE.Color("#ffffff").lerp(rim, 0.3), roughness: 0.8, emissive: rim, emissiveIntensity: 0.035 + (level.torch ? 0.02 : 0) });
      const o = new THREE.Mesh(geo, m);
      // a thin glowing edge: you must always be able to see where you can stand
      const e = b.w / 2;
      const f = b.d / 2;
      const y = depth / 2 + 0.006;
      const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-e, -f], [e, -f], [e, f], [-e, f]].map(([x, z]) => new THREE.Vector3(x, y, z))), new THREE.LineBasicMaterial({ color: rim, transparent: true, opacity: 0.85, fog: true }));
      o.add(edge);
      let button = null;
      if (b.kind === "plate") {
        const colour = new THREE.Color(gated.has(b.group) ? "#ffc14d" : "#c58bff");
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.16, 28), new THREE.MeshStandardMaterial({ color: "#7d1220", emissive: colour, emissiveIntensity: 0.7, roughness: 0.4 }));
        cap.position.y = y + 0.05;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 8, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#23292a", roughness: 0.4, metalness: 0.7 }));
        ring.position.y = y + 0.02;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.66, 3.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        beam.position.y = y + 1.9;
        beam.renderOrder = 4;
        o.add(cap, ring, beam);
        button = { cap, beam, y: y + 0.05, colour };
      }
      if (b.stone) {
        const rock = new THREE.Mesh(this.rock, this.rockMat);
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.29, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff8fbd", transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
        rock.position.set(0.45, y + 0.12, 0.35);
        halo.position.set(0.45, y + 0.015, 0.35);
        o.add(rock, halo);
        this.finds.set(b.i, { rock, halo, y: y + 0.12 });
      }
      o.userData = { depth, edge, button, base: b.top - depth / 2 };
      g.add(o);
      return o;
    });

    // the way out
    const door = (this.door = new THREE.Group());
    const glow = new THREE.MeshBasicMaterial({ color: level.chase ? "#FFD9A6" : "#DFFFF4", fog: false });
    const light = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.4), glow);
    light.position.set(0, 2.1, 0.04);
    const frame = new THREE.MeshStandardMaterial({ color: "#27302e", roughness: 0.6 });
    for (const [w, h, x, yy] of [[0.35, 4, -1.4, 2.1], [0.35, 4, 1.4, 2.1], [3.15, 0.4, 0, 4]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), frame);
      p.position.set(x, yy, 0.1);
      door.add(p);
    }
    this.exitLight = new THREE.PointLight(glow.color, 14, 14, 1.6);
    this.exitLight.position.set(0, 2.2, 1.4);
    door.add(light, this.exitLight);
    door.position.set(0, 0, level.end - 2.95);
    g.add(door);
    this.scene.add(g);
  }

  /** Iron bars from wall to wall, down to just above the water. */
  buildGate(g, b) {
    const gate = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({ color: "#3d3a38", roughness: 0.45, metalness: 0.75, emissive: "#1a0d08", emissiveIntensity: 0.6 });
    const count = Math.floor(b.w / 0.42);
    const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, CEIL - 0.1, 8), iron, count);
    const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.075, 0.24, 6).rotateX(Math.PI), iron, count);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.42;
      bars.setMatrixAt(i, m4.makeTranslation(x, CEIL / 2 + 0.1, 0));
      tips.setMatrixAt(i, m4.makeTranslation(x, 0.05, 0));
    }
    gate.add(bars, tips);
    for (const y of [0.75, 2.3, 3.9]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.12, 0.12), iron);
      rail.position.y = y;
      gate.add(rail);
    }
    // one light for each of you, green once its button is held
    const lights = [-0.45, 0.45].map((x) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), new THREE.MeshBasicMaterial({ color: "#ff3b30" }));
      o.position.set(x, 3.1, 0.12);
      gate.add(o);
      return o;
    });
    gate.traverse((o) => (o.frustumCulled = false));
    gate.userData = { gate: true, lights };
    gate.position.z = b.z;
    g.add(gate);
    return gate;
  }

  /** Posts, chains, pipes, cages and stains. More of everything, the deeper you go. */
  dress(g, level, W, len, mid) {
    const rust = new THREE.MeshStandardMaterial({ color: "#6b4a38", roughness: 0.75, metalness: 0.45, emissive: "#1b0f0a", emissiveIntensity: 0.7 });
    const steel = new THREE.MeshStandardMaterial({ color: "#59605f", roughness: 0.4, metalness: 0.8, emissive: "#0e1212", emissiveIntensity: 0.8 });
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const { poles } = level;
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.1, CEIL + 2, 12), rust, poles.length || 1);
    const collars = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.35, 8, 18).rotateX(Math.PI / 2), steel, (poles.length || 1) * 3);
    poles.forEach((p, i) => {
      posts.setMatrixAt(i, m4.makeTranslation(p.x, CEIL / 2 - 1, p.z).scale(new THREE.Vector3(p.r, 1, p.r)));
      [0.12, 1.9, 3.9].forEach((y, k) => collars.setMatrixAt(i * 3 + k, m4.makeTranslation(p.x, y, p.z).scale(new THREE.Vector3(p.r * 1.05, p.r * 0.8, p.r * 1.05))));
    });
    g.add(posts, collars);

    // chains: slung between posts that stand near each other, and hanging loose
    const links = [];
    const chain = (a, b, sag) => {
      const n = Math.max(6, Math.round((a.distanceTo(b) + sag) / 0.12));
      let last = null;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const p = a.clone().lerp(b, k);
        p.y -= Math.sin(k * Math.PI) * sag;
        if (last) links.push([last, p, i]);
        last = p;
      }
    };
    const sorted = [...poles].sort((a, b) => b.z - a.z);
    sorted.forEach((p, i) => {
      const o = sorted[i + 1];
      if (o && Math.hypot(o.x - p.x, o.z - p.z) < 9 && i % 2 === 0) chain(new THREE.Vector3(p.x, 4.3, p.z), new THREE.Vector3(o.x, 4.5, o.z), 0.9);
    });
    this.hung = [];
    const loose = Math.round((5 + level.dread * 9) * (len / 80));
    for (let i = 0; i < loose; i++) {
      const x = (R() * 2 - 1) * (level.hall - 1.5);
      const z = -3 - ((i + R()) / loose) * (len - 26);
      const drop = 1 + R() * 1.6;
      chain(new THREE.Vector3(x, CEIL, z), new THREE.Vector3(x + 0.02, CEIL - drop, z), 0);
      if (i % 3 === 0) {
        // a cage. Best not to wonder.
        const cage = new THREE.Group();
        const r = 0.42;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.05, 5), steel);
          bar.position.set(Math.cos(a) * r, -0.62, Math.sin(a) * r);
          cage.add(bar);
        }
        for (const y of [-0.1, -0.62, -1.14]) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 6, 22).rotateX(Math.PI / 2), rust);
          hoop.position.y = y;
          cage.add(hoop);
        }
        cage.add(new THREE.Mesh(new THREE.ConeGeometry(r, 0.22, 10, 1, true), rust));
        cage.position.set(x, Math.max(3.55, CEIL - drop), z);
        g.add(cage);
        this.hung.push({ o: cage, seed: R() * 9 });
      }
    }
    const link = new THREE.InstancedMesh(new THREE.TorusGeometry(0.052, 0.016, 5, 9).scale(0.75, 1.45, 1), steel, links.length || 1);
    const up = new THREE.Vector3(0, 1, 0);
    links.forEach(([a, b, i], k) => {
      q.setFromUnitVectors(up, b.clone().sub(a).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(up, i % 2 ? 0 : Math.PI / 2));
      link.setMatrixAt(k, m4.compose(a.clone().lerp(b, 0.5), q, one));
    });
    link.frustumCulled = posts.frustumCulled = collars.frustumCulled = false;
    g.add(link);

    // pipes along both walls, with joints and a wheel here and there
    const joints = [];
    for (const s of [-1, 1]) for (const [y, r] of [[4.55, 0.13], [4.15, 0.08], [0.75, 0.1]]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10).rotateX(Math.PI / 2), y > 4.3 ? rust : steel);
      pipe.position.set(s * (W / 2 - 0.16 - r), y, mid);
      g.add(pipe);
      for (let z = 6 - R() * 3; z > 9 - len; z -= 4.6) joints.push([s * (W / 2 - 0.16 - r), y, z, r * 1.45]);
    }
    const joint = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.22, 12).rotateX(Math.PI / 2), rust, joints.length);
    joints.forEach(([x, y, z, r], i) => joint.setMatrixAt(i, m4.makeTranslation(x, y, z).scale(new THREE.Vector3(r, r, 1))));
    joint.frustumCulled = false;
    g.add(joint);

    // blood on the walls and pillars
    const stain = new THREE.MeshStandardMaterial({ map: this.tex.blood, transparent: true, depthWrite: false, roughness: 0.3, color: "#c9b8b8", polygonOffset: true, polygonOffsetFactor: -2 });
    const stains = Math.round(2 + level.dread * 13);
    for (let i = 0; i < stains; i++) {
      const s = R() < 0.5 ? -1 : 1;
      const o = new THREE.Mesh(new THREE.PlaneGeometry(2.4 + R() * 1.6, 2 + R() * 1.4), stain);
      o.position.set(s * (W / 2 - 0.03), 1.5 + R() * 1.3, -2 - ((i + R()) / stains) * (len - 22));
      o.rotation.y = -s * Math.PI / 2;
      o.renderOrder = 1;
      g.add(o);
    }
  }

  unload() {
    if (!this.group) return;
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry !== this.rock) o.geometry?.dispose();
      if (o.material !== this.rockMat) for (const m of [o.material].flat()) if (m) {
        if (m.map && m.map !== this.tex.stone && m.map !== this.tex.blood) m.map.dispose();
        m.dispose();
      }
      if (o.isInstancedMesh) o.dispose();
    });
    this.group = null;
  }

  /** dark: 0..1 how blacked out the hall is right now. */
  update(dt, t, cam, blocks, { dark, tension, torch, finds, now, pressed }) {
    this.wu.t.value = this.su.t.value = t;
    this.su.cam.value = cam.position.z;
    this.wu.blood.value = this.level.chase ? 0.75 : 0;
    for (const d of this.drops) d.z += dt;
    const lit = 1 - dark;
    this.sky.intensity = this.skyBase * (0.12 + lit * 0.88);
    for (const l of this.lampAt) {
      const wob = Math.sin(t * 11 + l.seed) * Math.sin(t * 7.3 + l.seed * 2);
      l.on = l.broken ? (wob > 0.15 ? 1 : 0.08) : 0.94 + wob * 0.06;
      if (tension > 0.55 && Math.sin(t * 31 + l.seed) > 1.35 - tension) l.on *= 0.25; // it upsets the lights when it's close
      l.on *= lit;
    }
    const near = [...this.lampAt].sort((a, b) => Math.abs(a.z - cam.position.z + 5) - Math.abs(b.z - cam.position.z + 5)).slice(0, 3);
    this.lamps.forEach((p, i) => {
      const l = near[i];
      if (!l) return void (p.intensity = this.wu.lamp.value[i].w = 0);
      p.position.set(l.x, l.y - 0.2, l.z);
      p.color.set(this.level.chase ? "#ff6a4a" : "#ffd9a0");
      p.intensity = l.on * (7 + this.level.light * 19);
      this.wu.lamp.value[i].set(l.x, l.y, l.z, l.on * (0.35 + this.level.light * 0.6));
    });
    this.bulbs.forEach((b, i) => b.material.color.set(this.level.chase ? "#ff8a5c" : "#ffe2b0").multiplyScalar(0.08 + this.lampAt[i].on));
    this.wu.torch.value.set(torch.x, torch.y, torch.z, torch.on);
    this.wu.torchDir.value.copy(torch.dir);
    blocks.forEach((b, i) => {
      const o = this.blockMeshes[i];
      if (b.kind === "gate") {
        o.position.y = b.lift * 4.6 + (b.open && b.lift < 1 ? Math.sin(t * 50) * 0.015 : 0);
        const held = blocks.filter((k) => k.kind === "plate" && k.group === b.group && pressed?.has(k.i)).length;
        o.userData.lights.forEach((l, k) => l.material.color.set(b.open || k < held ? "#5dff9b" : "#ff3b30"));
        return;
      }
      const { button } = o.userData;
      if (button) {
        const on = pressed?.has(b.i);
        button.cap.position.y += (button.y - (on ? 0.09 : 0) - button.cap.position.y) * Math.min(1, dt * 14);
        button.cap.material.emissiveIntensity = on ? 1.6 : 0.65 + Math.sin(t * 3) * 0.25;
        button.beam.material.opacity = on ? 0.05 : 0.12 + Math.sin(t * 3) * 0.03;
      }
      const j = b.shake ? Math.sin(t * 60 + i) * 0.035 * b.shake : 0;
      o.position.set(b.cx + j, o.userData.base + b.y + (b.kind === "move" ? Math.sin(t * 1.4 + i) * 0.02 : 0), b.cz - j);
      o.rotation.z = b.gone ? (1 - Math.min(1, (b.y + 3) / 3)) * 0.5 : 0;
      o.visible = b.y > -2.6;
      o.userData.edge.material.opacity = 0.35 + 0.5 * lit + (b.shake ? Math.sin(t * 30) * 0.3 : 0);
    });
    for (const f of finds) {
      const m = this.finds.get(f.i);
      if (!m) continue;
      m.rock.visible = m.halo.visible = f.back <= now;
      m.rock.position.y = m.y + 0.05 + Math.sin(t * 2.4 + f.i) * 0.04;
      m.rock.rotation.y = t * 0.9;
    }
    for (const h of this.hung) h.o.rotation.set(Math.sin(t * 0.7 + h.seed) * 0.07, Math.sin(t * 0.23 + h.seed) * 0.6, Math.cos(t * 0.6 + h.seed) * 0.06);
    this.exitLight.intensity = 12 + Math.sin(t * 2) * 2;
  }

  dispose() {
    this.unload();
    Object.values(this.tex).forEach((t) => t.dispose());
    for (const o of [this.water, this.smoke]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

export function heartShape(s) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.5 * s);
  h.bezierCurveTo(-0.95 * s, 0.1 * s, -0.55 * s, 0.75 * s, 0, 0.32 * s);
  h.bezierCurveTo(0.55 * s, 0.75 * s, 0.95 * s, 0.1 * s, 0, -0.5 * s);
  return h;
}
