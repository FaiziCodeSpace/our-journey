import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CEIL, CELL, SYMBOLS } from "./maze";
import { sees } from "./sim";
import { rippleTexture } from "../sea/SeaScene";

const R = Math.random;
const RES = 9; // light squares per cell

function paint(size, draw, repeat = true) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const speckle = (g, n, count, light, a) => {
  for (let i = 0; i < count; i++) {
    const v = R() < 0.5 ? 0 : light;
    g.fillStyle = `rgba(${v},${v},${v},${R() * a})`;
    g.fillRect(R() * n, R() * n, 1 + R() * 2.5, 1 + R() * 2.5);
  }
};
/** Water stains: lots of soft blots run together, so none of them is a circle. */
const damp = (g, n, count, colour) => {
  const [r0, g0, b0, a0] = colour.match(/[\d.]+/g).map(Number);
  for (let i = 0; i < count; i++) {
    const x = R() * n;
    const y = R() * n;
    const size = n * (0.05 + R() * 0.12);
    for (let j = 0; j < 14; j++) {
      const px = x + (R() - 0.5) * size * 2.4;
      const py = y + (R() - 0.5) * size * 2.4;
      const r = size * (0.35 + R() * 0.8);
      const k = g.createRadialGradient(px, py, 0, px, py, r);
      k.addColorStop(0, `rgba(${r0},${g0},${b0},${a0 * 0.42})`);
      k.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);
      g.fillStyle = k;
      g.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
};
const tiles = (g, n, k, a, b, grout) => {
  g.fillStyle = grout;
  g.fillRect(0, 0, n, n);
  const s = n / k;
  for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    const v = R();
    g.fillStyle = v < 0.5 ? a : b;
    g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
    g.fillStyle = `rgba(0,0,0,${R() * 0.07})`;
    g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
  }
};

const STYLES = {
  yellow: {
    fog: "#8f7f3c", glow: "#fff3c4", light: 1, base: "#6e5a26",
    wall: (g, n) => {
      g.fillStyle = "#c8b357";
      g.fillRect(0, 0, n, n);
      for (let x = 0; x < 8; x++) {
        g.fillStyle = x % 2 ? "rgba(150,126,44,.3)" : "rgba(238,220,140,.16)";
        g.fillRect((x * n) / 8, 0, n / 16, n);
        g.strokeStyle = "rgba(120,98,34,.4)";
        g.lineWidth = 2;
        for (let y = 0; y < 8; y++) {
          const cx = ((x + 0.75) * n) / 8;
          const cy = ((y + (x % 2) * 0.5) * n) / 8;
          g.beginPath();
          g.moveTo(cx - 9, cy + 11);
          g.lineTo(cx, cy);
          g.lineTo(cx + 9, cy + 11);
          g.stroke();
        }
      }
      damp(g, n, 6, "rgba(96,74,20,.17)");
      speckle(g, n, 2500, 255, 0.06);
    },
    floor: (g, n) => {
      g.fillStyle = "#97824a";
      g.fillRect(0, 0, n, n);
      speckle(g, n, 16000, 230, 0.16);
      damp(g, n, 7, "rgba(52,40,12,.2)");
    },
    roof: (g, n) => {
      tiles(g, n, 4, "#cfc59a", "#c8bd90", "#847848");
      speckle(g, n, 6000, 0, 0.14);
      damp(g, n, 2, "rgba(110,80,20,.22)");
    },
  },
  concrete: {
    fog: "#3a4140", glow: "#dff2ff", light: 0.9, base: "#2c3030",
    wall: (g, n) => {
      g.fillStyle = "#7d8280";
      g.fillRect(0, 0, n, n);
      speckle(g, n, 9000, 210, 0.13);
      damp(g, n, 7, "rgba(30,34,30,.2)");
      g.fillStyle = "rgba(196,158,42,.75)";
      g.fillRect(0, n * 0.6, n, n * 0.055);
      g.fillStyle = "rgba(34,38,38,.75)";
      g.fillRect(0, n * 0.655, n, n * 0.345);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(40,30,20,${R() * 0.4})`;
        g.fillRect(R() * n, 0, 2 + R() * 7, n * (0.2 + R() * 0.7));
      }
    },
    floor: (g, n) => {
      g.fillStyle = "#575c5a";
      g.fillRect(0, 0, n, n);
      speckle(g, n, 12000, 190, 0.15);
      damp(g, n, 6, "rgba(8,10,10,.33)");
      g.fillStyle = "rgba(210,205,180,.4)";
      g.fillRect(n * 0.02, 0, n * 0.03, n);
    },
    roof: (g, n) => {
      g.fillStyle = "#474c4b";
      g.fillRect(0, 0, n, n);
      speckle(g, n, 7000, 160, 0.13);
      g.fillStyle = "rgba(0,0,0,.3)";
      for (let i = 0; i < 4; i++) g.fillRect(0, (i * n) / 4, n, 5);
    },
  },
  office: {
    fog: "#0a0c10", glow: "#fff", light: 1, base: "#1c2026",
    wall: (g, n) => {
      g.fillStyle = "#8b939b";
      g.fillRect(0, 0, n, n);
      g.fillStyle = "rgba(48,64,84,.85)";
      g.fillRect(0, n * 0.62, n, n * 0.38);
      g.fillStyle = "#c5cad0";
      g.fillRect(0, n * 0.6, n, n * 0.025);
      speckle(g, n, 5000, 220, 0.1);
      damp(g, n, 5, "rgba(20,14,12,.25)");
    },
    floor: (g, n) => {
      tiles(g, n, 4, "#39424f", "#303845", "#272d37");
      speckle(g, n, 12000, 160, 0.14);
    },
    roof: (g, n) => {
      tiles(g, n, 4, "#9a9d9c", "#8d908f", "#4a4d4c");
      speckle(g, n, 5000, 0, 0.2);
    },
  },
  pool: {
    fog: "#9cc9c9", glow: "#f2ffff", light: 1.02, base: "#7fb4b6",
    wall: (g, n) => {
      tiles(g, n, 16, "#dcebe8", "#d2e6e4", "#a9c4c3");
      g.fillStyle = "rgba(60,150,165,.6)";
      g.fillRect(0, n * 0.75, n, n / 16);
    },
    floor: (g, n) => tiles(g, n, 16, "#a8dcdc", "#9ad2d4", "#75acb0"),
    roof: (g, n) => {
      g.fillStyle = "#d8e6e3";
      g.fillRect(0, 0, n, n);
      speckle(g, n, 3000, 0, 0.05);
    },
  },
};

const sign = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const wear = (g, colour) => {
  const c = new THREE.Color(colour);
  const n = g.attributes.position.count;
  g.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g.index ? g.toNonIndexed() : g;
};
const box = (w, h, d, x, y, z, colour, ry = 0) => wear(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), colour);
const rod = (r, h, x, y, z, colour, n = 10) => wear(new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z), colour);

/** Four kinds of leftover furniture. */
const CLUTTER = [
  () => [box(0.62, 0.46, 0.5, 0, 0.23, 0, "#a5814f"), box(0.09, 0.465, 0.505, 0, 0.23, 0, "#cdb27c"), box(0.42, 0.34, 0.4, 0.05, 0.63, 0.02, "#94713f", 0.4)],
  () => [box(0.46, 0.07, 0.46, 0, 0.47, 0, "#3b3f46"), box(0.42, 0.5, 0.06, 0, 0.8, -0.22, "#3b3f46"), rod(0.03, 0.42, 0, 0.24, 0, "#777"), ...[0, 1, 2, 3, 4].map((i) => box(0.28, 0.035, 0.045, Math.cos(i * 1.257) * 0.14, 0.05, Math.sin(i * 1.257) * 0.14, "#25272b", -i * 1.257))],
  () => [rod(0.27, 0.82, 0, 0.41, 0, "#6c5a46", 18), rod(0.285, 0.05, 0, 0.22, 0, "#48392b", 18), rod(0.285, 0.05, 0, 0.62, 0, "#48392b", 18), rod(0.24, 0.02, 0, 0.83, 0, "#362b21", 18)],
  () => [box(0.5, 1.25, 0.46, 0, 0.625, 0, "#8a9088"), ...[0, 1, 2].map((i) => box(0.44, 0.35, 0.02, 0, 0.24 + i * 0.4, 0.235, "#767c75")), ...[0, 1, 2].map((i) => box(0.14, 0.025, 0.03, 0, 0.32 + i * 0.4, 0.255, "#2f3330"))],
];

/** Everything you can see on one floor. */
export class Scene {
  constructor(scene, you) {
    this.scene = scene;
    this.you = you;
    const v = () => ({ value: new THREE.Vector3() });
    this.u = {
      lm: { value: null }, size: { value: new THREE.Vector2() }, flick: { value: 1 }, amb: { value: 0.1 }, tint: { value: new THREE.Color("#fff") }, mood: { value: new THREE.Color("#fff") },
      ta: v(), tad: v(), torchN: { value: new THREE.Vector2() }, tb: v(), tbd: v(), mateN: { value: new THREE.Vector2() },
    };
    this.patch = this.patch.bind(this);
    const hemi = new THREE.HemisphereLight("#ffffff", "#8d8d8d", Math.PI);
    scene.add(hemi);
    this.ripple = rippleTexture();
  }

  /** All light here is worked out once per floor and painted into a small map, so it costs phones nothing. */
  patch(m) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <project_vertex>", `#include <project_vertex>
        vec4 at4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
        #endif
        vAt = (modelMatrix * at4).xyz;`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vAt; uniform sampler2D lm; uniform vec2 size, torchN, mateN; uniform float flick, amb; uniform vec3 tint, mood, ta, tad, tb, tbd;
        vec3 beam(vec3 p, vec3 d, vec2 n, vec3 w) { vec3 L = p - vAt; float r = length(L); L /= r; float c = dot(-L, d);
          return vec3(1., .97, .86) * n.x * (smoothstep(.84, .97, c) + .35 * smoothstep(.965, .995, c)) * (.35 + .65 * max(dot(w, L), 0.)) * smoothstep(n.y + .8, n.y, r) * 2.1 / (1. + r * r * .035); }`)
        .replace("#include <opaque_fragment>", `
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        vec2 at = (vAt.xz + wn.xz * .3) / size;
        vec3 lamp = texture2D(lm, at).rgb;
        float lit = amb + (lamp.r + lamp.g * flick) * (.72 + .28 * smoothstep(0., .5, vAt.y));
        outgoingLight = outgoingLight * lit * tint * mood + diffuseColor.rgb * (beam(ta, tad, torchN, wn) + beam(tb, tbd, mateN, wn));
        #include <opaque_fragment>`);
    };
    return m;
  }

  bakeLight(m) {
    const w = m.w * RES;
    const h = m.h * RES;
    const d = new Uint8Array(w * h * 4);
    const reach = CELL * 2.3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = { x: ((x + 0.5) / RES) * CELL, z: ((y + 0.5) / RES) * CELL };
      let steady = 0;
      let flick = 0;
      for (const l of m.lamps) {
        if (l.dead) continue;
        const r = Math.hypot(l.x - p.x, l.z - p.z);
        if (r > reach || !sees(m, p, l)) continue;
        const v = 0.78 * Math.exp(-((r / 2.7) ** 2)) + 0.12 * (1 - r / reach);
        if (l.flick) flick += v;
        else steady += v;
      }
      // corners collect dark
      const fx = (x % RES) / RES;
      const fy = (y % RES) / RES;
      const [cx, cy] = [Math.floor(x / RES), Math.floor(y / RES)];
      let edge = 1;
      for (const [dx, dy, k] of [[1, 0, 1 - fx], [-1, 0, fx], [0, 1, 1 - fy], [0, -1, fy]]) if (m.wall(cx, cy, dx, dy)) edge *= 0.74 + 0.26 * Math.min(1, k / 0.28);
      const i = (y * w + x) * 4;
      d[i] = Math.min(255, steady * edge * 225);
      d[i + 1] = Math.min(255, flick * edge * 225);
      d[i + 3] = 255;
    }
    const t = new THREE.DataTexture(d, w, h);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.light = { d, w, h };
    this.u.lm.value?.dispose();
    this.u.lm.value = t;
    this.u.size.value.set(m.w * CELL, m.h * CELL);
  }

  load(m) {
    this.unload();
    this.m = m;
    const g = (this.group = new THREE.Group());
    const st = (this.style = STYLES[m.style]);
    this.bakeLight(m);
    this.u.amb.value = m.torch ? 0.03 : 0.1;
    this.u.tint.value.set(st.glow).multiplyScalar(st.light * 1.12);
    this.u.mood.value.set("#fff");
    this.fog = new THREE.Color(st.fog);
    this.scene.fog = new THREE.FogExp2(this.fog.clone(), m.fog);
    this.scene.background = this.fog.clone();
    const W = m.w * CELL;
    const H = m.h * CELL;
    const surf = (draw, rx, ry) => {
      const map = paint(512, draw);
      map.repeat.set(rx, ry);
      return this.patch(new THREE.MeshLambertMaterial({ map }));
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), surf(st.floor, W / 3.4, H / 3.4));
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(Math.PI / 2), surf(st.roof, W / 2.4, H / 2.4));
    floor.position.set(W / 2, 0, H / 2);
    roof.position.set(W / 2, CEIL, H / 2);
    g.add(floor, roof);

    // walls, as one mesh
    const pos = [];
    const nor = [];
    const uv = [];
    const rails = [];
    const quad = (a, b, n, u0, u1) => {
      const v = [[a[0], 0, a[1], u0, 0], [b[0], 0, b[1], u1, 0], [b[0], CEIL, b[1], u1, 1], [a[0], 0, a[1], u0, 0], [b[0], CEIL, b[1], u1, 1], [a[0], CEIL, a[1], u0, 1]];
      for (const p of v) {
        pos.push(p[0], p[1], p[2]);
        nor.push(...n);
        uv.push(p[3], p[4]);
      }
    };
    const T = 0.1;
    const E = 0.099;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      if ((dx < 0 && x > 0) || (dy < 0 && y > 0) || !m.wall(x, y, dx, dy)) continue;
      if (dx) {
        const wx = (x + (dx > 0 ? 1 : 0)) * CELL;
        const [a, b] = [y * CELL - E, (y + 1) * CELL + E];
        quad([wx - T, a], [wx - T, b], [-1, 0, 0], a / 2.4, b / 2.4);
        quad([wx + T, b], [wx + T, a], [1, 0, 0], b / 2.4, a / 2.4);
        quad([wx + T, a], [wx - T, a], [0, 0, -1], 0, 0.08);
        quad([wx - T, b], [wx + T, b], [0, 0, 1], 0, 0.08);
        rails.push([wx, (a + b) / 2, T * 2 + 0.05, b - a + 0.02]);
      } else {
        const wz = (y + (dy > 0 ? 1 : 0)) * CELL;
        const [a, b] = [x * CELL - E, (x + 1) * CELL + E];
        quad([b, wz - T], [a, wz - T], [0, 0, -1], b / 2.4, a / 2.4);
        quad([a, wz + T], [b, wz + T], [0, 0, 1], a / 2.4, b / 2.4);
        quad([a, wz - T], [a, wz + T], [-1, 0, 0], 0, 0.08);
        quad([b, wz + T], [b, wz - T], [1, 0, 0], 0, 0.08);
        rails.push([(a + b) / 2, wz, b - a + 0.02, T * 2 + 0.05]);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    wg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const wm = surf(st.wall, 1, 1);
    wm.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(wg, wm));
    const m4 = new THREE.Matrix4();
    const skirt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.13, 1), this.patch(new THREE.MeshLambertMaterial({ color: st.base })), rails.length);
    rails.forEach(([x, z, sx, sz], i) => skirt.setMatrixAt(i, m4.makeTranslation(x, 0.065, z).scale(new THREE.Vector3(sx, 1, sz))));
    g.add(skirt);

    // the lights themselves
    this.panels = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.05, 0.62), new THREE.MeshBasicMaterial({ fog: true }), Math.max(1, m.lamps.length));
    const off = new THREE.Color("#3b3a33");
    this.on = new THREE.Color(st.glow);
    m.lamps.forEach((l, i) => {
      this.panels.setMatrixAt(i, m4.makeTranslation(l.x, CEIL - 0.02, l.z));
      this.panels.setColorAt(i, l.dead ? off : this.on);
    });
    this.panels.visible = m.lamps.length > 0;
    this.off = off;
    g.add(this.panels);

    // clutter
    if (m.style !== "pool") CLUTTER.forEach((make, type) => {
      const these = m.props.filter((p) => p.type === type);
      if (!these.length) return;
      const o = new THREE.InstancedMesh(mergeGeometries(make()), this.patch(new THREE.MeshLambertMaterial({ vertexColors: true })), these.length);
      these.forEach((p, i) => o.setMatrixAt(i, m4.makeRotationY(Math.atan2(-p.side[0], -p.side[1]) + p.spin).setPosition(p.x, 0, p.z)));
      o.frustumCulled = false;
      g.add(o);
    });
    else {
      const o = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.33, 0.33, CEIL, 18), this.patch(new THREE.MeshLambertMaterial({ color: "#d8ebe9" })), Math.max(1, m.props.length));
      m.props.forEach((p, i) => o.setMatrixAt(i, m4.makeTranslation(p.x, CEIL / 2, p.z)));
      o.frustumCulled = false;
      g.add(o);
      const map = this.ripple.clone();
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(W / 5, H / 5);
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), this.patch(new THREE.MeshPhongMaterial({ color: "#4fb9c4", normalMap: map, normalScale: new THREE.Vector2(0.5, 0.5), shininess: 90, specular: "#cfffff", transparent: true, opacity: 0.55 })));
      this.water.position.set(W / 2, 0.16, H / 2);
      this.water.renderOrder = 1;
      g.add(this.water);
    }
    if (m.style === "concrete") for (let y = 0; y < m.h; y += 2) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, W, 10).rotateZ(Math.PI / 2), this.patch(new THREE.MeshLambertMaterial({ color: y % 4 ? "#7b3b2c" : "#6b7270" })));
      pipe.position.set(W / 2, CEIL - 0.18, (y + 0.3) * CELL);
      g.add(pipe);
    }

    this.items = m.items.map((it) => this.buildItem(g, m, it));
    this.buildDoor(g, m);
    if (m.path.length) {
      const map = sign(128, 128, (q) => {
        q.fillStyle = "#4dff88";
        q.beginPath();
        q.moveTo(64, 8);
        q.lineTo(116, 66);
        q.lineTo(82, 66);
        q.lineTo(82, 120);
        q.lineTo(46, 120);
        q.lineTo(46, 66);
        q.lineTo(12, 66);
        q.fill();
      });
      const arrows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), m.path.length);
      m.path.forEach((c, i) => {
        const a = m.centre(c);
        const b = m.centre(m.path[i + 1] ?? m.exit);
        arrows.setMatrixAt(i, m4.makeRotationY(Math.atan2(-(b.x - a.x), -(b.z - a.z))).setPosition(a.x, 0.02, a.z));
      });
      arrows.frustumCulled = false;
      g.add(arrows);
    }
    this.scene.add(g);
  }

  /** Faces out from the wall it hangs on. */
  mount(g, it, y) {
    const o = new THREE.Group();
    o.position.set(it.x, y, it.z);
    o.rotation.y = Math.atan2(-it.side[0], -it.side[1]);
    g.add(o);
    return o;
  }

  buildItem(g, m, it) {
    const c = m.centre(it.cell);
    if (it.kind === "fuse" || it.kind === "battery") {
      const o = new THREE.Group();
      const hue = it.kind === "fuse" ? "#ffb13d" : "#59ff9c";
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 14), new THREE.MeshBasicMaterial({ color: hue }));
      const ends = [-1, 1].map((s) => {
        const e = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.1, 14), this.patch(new THREE.MeshLambertMaterial({ color: "#c9c9c9", emissive: "#444" })));
        e.position.y = s * 0.2;
        return e;
      });
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: hue, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(1.3);
      core.rotation.z = 0;
      o.add(core, ...ends, halo);
      o.position.set(c.x, 0.85, c.z);
      g.add(o);
      return { o, spin: true, y: 0.85 };
    }
    if (it.kind === "digit") {
      const mine = it.reader === this.you;
      const map = sign(256, 256, (q) => {
        q.lineCap = "round";
        if (mine) {
          q.fillStyle = this.you === "me" ? "#1553c9" : "#c21460";
          q.font = "bold 190px 'Comic Sans MS',cursive,sans-serif";
          q.textAlign = "center";
          q.fillText(it.digit, 128, 178);
          q.font = "bold 44px sans-serif";
          q.fillText(["1st", "2nd", "3rd", "4th"][it.pos], 128, 236);
        } else {
          q.strokeStyle = "rgba(40,30,30,.8)";
          q.lineWidth = 9;
          q.beginPath();
          for (let i = 0; i < 46; i++) q.lineTo(60 + R() * 136, 40 + R() * 130);
          q.stroke();
          q.fillStyle = "rgba(40,30,30,.85)";
          q.font = "bold 25px sans-serif";
          q.textAlign = "center";
          q.fillText(this.you === "me" ? "only she can read it" : "only he can read it", 128, 222);
        }
      });
      const o = this.mount(g, it, 1.5);
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ color: "#efe9d6" }));
      const ink = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true }));
      ink.position.z = 0.01;
      o.add(paper, ink);
      return { o };
    }
    if (it.kind === "lever") {
      const hue = ["#ff8a3d", "#5aa9ff"][it.pair];
      const o = this.mount(g, it, 1.35);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.95, 0.14), this.patch(new THREE.MeshLambertMaterial({ color: "#5b6166" })));
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.12), new THREE.MeshBasicMaterial({ color: hue }));
      stripe.position.set(0, -0.36, 0.08);
      const arm = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 10).translate(0, 0.21, 0), this.patch(new THREE.MeshLambertMaterial({ color: "#c7ccd0" })));
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12).translate(0, 0.44, 0), new THREE.MeshBasicMaterial({ color: hue }));
      arm.add(stick, knob);
      arm.position.z = 0.1;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: "#ff3b30" }));
      bulb.position.set(0.2, 0.36, 0.09);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: hue, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(1.7);
      halo.position.z = 0.25;
      o.add(back, stripe, arm, bulb, halo);
      return { o, arm, bulb, halo };
    }
    if (it.kind === "valve") {
      const o = this.mount(g, it, 1.3);
      const wheel = new THREE.Group();
      const red = this.patch(new THREE.MeshLambertMaterial({ color: "#d23b36", emissive: "#48100e" }));
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 10, 26), red));
      for (let i = 0; i < 3; i++) wheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.04).rotateZ((i * Math.PI) / 3), red));
      wheel.position.z = 0.17;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, CEIL, 12), this.patch(new THREE.MeshLambertMaterial({ color: "#8fa9aa" })));
      pipe.position.y = 0.2;
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: symbolSign(it.symbol, "#fdfbf3", "#23414a") }));
      plate.position.set(0, 0.78, 0.12);
      o.add(pipe, wheel, plate);
      return { o, wheel, turn: 0 };
    }
    // the board
    const o = this.mount(g, it, 1.55);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 0.1), this.patch(new THREE.MeshLambertMaterial({ color: "#2b3a3f" })));
    const maps = [symbolSign(-1), ...SYMBOLS.slice(0, 5).map((_, i) => symbolSign(i, "#0b2a2c", "#7dffe6"))];
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), new THREE.MeshBasicMaterial({ map: maps[0] }));
    face.position.z = 0.06;
    o.add(frame, face);
    return { o, face, maps };
  }

  buildDoor(g, m) {
    const o = this.mount(g, m.door, 0);
    const steel = this.patch(new THREE.MeshLambertMaterial({ color: "#a8adb0" }));
    const dark = this.patch(new THREE.MeshLambertMaterial({ color: "#3a3e42" }));
    for (const [w, h, x, y] of [[0.18, 2.5, -0.98, 1.25], [0.18, 2.5, 0.98, 1.25], [2.14, 0.24, 0, 2.5]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), dark);
      p.position.set(x, y, 0.06);
      o.add(p);
    }
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.4), new THREE.MeshBasicMaterial({ color: "#fffbe9", fog: false }));
    inside.position.set(0, 1.2, 0.02);
    const leaves = [-1, 1].map((s) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 0.06), steel);
      p.position.set(s * 0.45, 1.2, 0.08);
      o.add(p);
      return { p, s };
    });
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.34), new THREE.MeshBasicMaterial({ map: sign(280, 100, (q, w, h) => {
      q.fillStyle = "#08351c";
      q.fillRect(0, 0, w, h);
      q.fillStyle = "#58ff9a";
      q.font = "bold 76px sans-serif";
      q.textAlign = "center";
      q.fillText("EXIT", w / 2, 77);
    }) }));
    exit.position.set(0, 2.78, 0.14);
    o.add(inside, exit);
    this.door = { o, leaves, open: 0 };
  }

  /** How bright it is where something stands, for sounds and moods. */
  update(dt, t, s) {
    const n = Math.sin(t * 23) * Math.sin(t * 7.1) + Math.sin(t * 61) * 0.3;
    const flick = n > 0.25 ? 1 : n > -0.2 ? 0.55 : 0.08;
    this.u.flick.value = flick * s.power;
    this.u.amb.value = (this.m.torch ? 0.03 : 0.1) * (0.4 + 0.6 * s.power);
    this.u.tint.value.set(this.style.glow).multiplyScalar(this.style.light * 1.12 * s.power);
    this.u.mood.value.set("#fff").lerp(new THREE.Color("#ff5a45"), s.red);
    this.scene.fog.color.copy(this.fog).multiplyScalar(0.25 + 0.75 * s.power).lerp(new THREE.Color("#2a0503"), s.red * 0.75);
    this.scene.background.copy(this.scene.fog.color);
    const c = new THREE.Color();
    this.m.lamps.forEach((l, i) => {
      if (l.dead) return;
      const k = (l.flick ? 0.15 + flick * 0.85 : 1) * s.power;
      this.panels.setColorAt(i, c.copy(this.off).lerp(this.on, k));
    });
    if (this.panels.instanceColor) this.panels.instanceColor.needsUpdate = true;
    if (this.water) {
      const map = this.water.material.normalMap;
      map.offset.set(t * 0.012, t * 0.017);
    }
    this.items.forEach((v, i) => {
      const it = this.m.items[i];
      const done = s.done & (1 << i);
      if (v.spin) {
        v.o.visible = !done;
        v.o.rotation.y = t * 1.6;
        v.o.position.y = v.y + Math.sin(t * 2 + i) * 0.06;
      } else if (v.arm) {
        const fixed = s.pairs & (1 << it.pair);
        const down = fixed || s.held.includes(i);
        v.arm.rotation.x += ((down ? 2.3 : 0.55) - v.arm.rotation.x) * Math.min(1, dt * 12);
        v.bulb.material.color.set(fixed ? "#4dff88" : down ? "#ffd84d" : "#ff3b30");
        v.halo.material.opacity = fixed ? 0.1 : 0.35 + Math.sin(t * 3) * 0.12;
      } else if (v.wheel) {
        v.turn = Math.max(0, v.turn - dt);
        v.wheel.rotation.z += v.turn > 0 ? dt * 7 : 0;
      } else if (v.maps) v.face.material.map = v.maps[s.board + 1];
    });
    this.door.open += ((s.open ? 1 : 0) - this.door.open) * Math.min(1, dt * 2.2);
    for (const { p, s: k } of this.door.leaves) {
      p.position.x = k * (0.45 + this.door.open * 0.42);
      p.scale.x = 1 - this.door.open * 0.85;
    }
  }

  unload() {
    if (!this.group) return;
    this.scene.remove(this.group);
    free(this.group);
    this.group = null;
    this.water = null;
  }
  dispose() {
    this.unload();
    this.u.lm.value?.dispose();
    this.ripple.dispose();
  }
}

export function free(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat()) if (m) {
      if (m.map && m.map !== glow) m.map.dispose();
      m.normalMap?.dispose();
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
}

let glow = null;
export function glowMap() {
  if (glow) return glow;
  glow = sign(128, 128, (g) => {
    const k = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    k.addColorStop(0, "rgba(255,255,255,.9)");
    k.addColorStop(0.3, "rgba(255,255,255,.28)");
    k.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = k;
    g.fillRect(0, 0, 128, 128);
  });
  return glow;
}

/** The symbols are drawn, not typed, so every phone shows the same shape. */
export function drawSymbol(q, n, x, y, r) {
  q.beginPath();
  if (n === 0) for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.42 : r;
    q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  else if (n === 1) {
    q.arc(x, y, r * 0.95, 0.55, 2 * Math.PI - 0.55);
    q.quadraticCurveTo(x - r * 0.35, y, x + r * 0.81, y + r * 0.5);
  } else if (n === 2) {
    q.moveTo(x, y + r * 0.9);
    q.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.7, y - r * 1.25, x, y - r * 0.4);
    q.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.7, y - r * 0.2, x, y + r * 0.9);
  } else if (n === 3) for (const [a, b] of [[0, -1], [0.75, 0], [0, 1], [-0.75, 0]]) q.lineTo(x + a * r, y + b * r);
  else if (n === 4) for (const [a, b] of [[0.15, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.25, 1], [0.6, -0.2], [0.05, -0.2], [0.45, -1]]) q.lineTo(x + a * r, y + b * r);
  q.closePath();
  q.fill();
}
const symbolSign = (n, paper = "#0b2a2c", ink = "#7dffe6") =>
  sign(256, 256, (q) => {
    q.fillStyle = paper;
    q.fillRect(0, 0, 256, 256);
    q.fillStyle = ink;
    if (n >= 0) drawSymbol(q, n, 128, 130, 88);
    else {
      q.globalAlpha = 0.5;
      for (let i = 0; i < 30; i++) q.fillRect(R() * 256, R() * 256, 30 + R() * 60, 3);
    }
  });
