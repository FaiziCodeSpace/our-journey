// Sculpts the monsters: water/listenerMesh.js (Still Water) and back/stiffMesh.js (Backrooms).
// Only needed if you want to change how it looks:   node scripts/build-monster.mjs
import { writeFileSync } from "node:fs";

/* ---------------------------------------------------------------- maths */
const { sin, cos, abs, max, min, sqrt, hypot, exp, PI, floor, round } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const step = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(x, y, z) {
  const X = floor(x), Y = floor(y), Z = floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z);
  const c = (a, b, d) => hash(X + a, Y + b, Z + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------------------------------------------------------------- skeleton */
const ARM = 0.8; // arms held away from the body while sculpting
const BONES = [];
const bone = (name, parent, x, y, z, rz = 0) => {
  const p = BONES.find((b) => b.name === parent);
  const a = p ? p.wz : 0;
  const b = { name, parent, pos: [x, y, z], rz, wz: a + rz, w: p ? [p.w[0] + x * cos(a) - y * sin(a), p.w[1] + x * sin(a) + y * cos(a), p.w[2] + z] : [x, y, z] };
  BONES.push(b);
};
bone("hips", null, 0, 1.18, 0);
bone("spine", "hips", 0, 0.02, 0);
bone("chest", "spine", 0, 0.54, 0);
bone("neck", "chest", 0, 0.42, -0.02);
bone("head", "neck", 0, 0.26, 0.03);
bone("jaw", "head", 0, 0.075, 0.005);
for (const [s, n] of [[-1, "L"], [1, "R"]]) {
  bone(`arm${n}`, "chest", s * 0.23, 0.34, -0.01, s * ARM);
  bone(`fore${n}`, `arm${n}`, 0, -0.7, 0);
  bone(`hand${n}`, `fore${n}`, 0, -0.74, 0);
  bone(`claw${n}`, `hand${n}`, 0, -0.12, 0.005);
  bone(`leg${n}`, "hips", s * 0.1, -0.02, 0);
  bone(`shin${n}`, `leg${n}`, 0, -0.58, 0);
  bone(`foot${n}`, `shin${n}`, 0, -0.53, 0);
}
const ID = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
/** A point given in a bone's own space, in sculpting space. */
const at = (name, x, y, z) => {
  const b = BONES[ID[name]];
  return [b.w[0] + x * cos(b.wz) - y * sin(b.wz), b.w[1] + x * sin(b.wz) + y * cos(b.wz), b.w[2] + z];
};

/* ---------------------------------------------------------------- shapes */
const segT = (p, a, b) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; return clamp(((p[0] - a[0]) * bx + (p[1] - a[1]) * by + (p[2] - a[2]) * bz) / (bx * bx + by * by + bz * bz || 1)); };
const cap = (a, b, r1, r2 = r1, bulge = 0) => (p) => { const t = segT(p, a, b); return hypot(p[0] - mix(a[0], b[0], t), p[1] - mix(a[1], b[1], t), p[2] - mix(a[2], b[2], t)) - mix(r1, r2, t) - bulge * sin(t * PI); };
const ell = (c, r) => (p) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; const k = hypot(x, y, z); const g = hypot(x / r[0], y / r[1], z / r[2]); return g < 1e-6 ? -min(...r) : (k * (k - 1)) / g; };

function sculpture() {
  const list = [];
  /** op: + joins, - carves. `bones` says which bones carry it. */
  const o = { add: (bones, k, f) => list.push({ bones: [bones].flat().map((n) => ID[n]), k, f, s: 1 }), cut: (k, f) => list.push({ k, f, s: -1 }) };
  o.path = (bones, k, pts, r1, r2 = r1) => pts.slice(1).forEach((q, i) => o.add(bones, k, cap(pts[i], q, mix(r1, r2, i / (pts.length - 1)), mix(r1, r2, (i + 1) / (pts.length - 1)))));
  o.list = list;
  return o;
}

function body() {
  const S = sculpture();
  const hip = (x, y, z) => at("hips", x, y, z), ch = (x, y, z) => at("chest", x, y, z);
  // pelvis: skin over bone
  S.add("hips", 0.05, ell(hip(0, 0, -0.005), [0.13, 0.09, 0.085]));
  for (const s of [-1, 1]) S.path("hips", 0.035, [hip(s * 0.03, -0.05, 0.065), hip(s * 0.115, 0.045, 0.07), hip(s * 0.15, 0.085, 0.0), hip(s * 0.1, 0.09, -0.07)], 0.024, 0.02);
  // a belly sucked in to the spine
  S.add(["spine"], 0.07, cap(hip(0, 0.05, -0.02), ch(0, -0.08, -0.03), 0.078, 0.085));
  S.add("spine", 0.05, ell(at("spine", 0, 0.22, 0.03), [0.1, 0.16, 0.06]));
  // ribcage
  S.add("chest", 0.06, ell(ch(0, 0.14, -0.01), [0.172, 0.25, 0.122]));
  S.add("chest", 0.05, ell(ch(0, 0.3, -0.02), [0.19, 0.1, 0.1]));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const y0 = 0.31 - i * 0.052, w = 0.185 - max(0, i - 5) * 0.012 - (i < 1 ? 0.03 : 0), open = i > 5 ? (i - 5) * 0.17 : 0;
    const pts = [];
    for (let j = 0; j <= 9; j++) { const a = mix(-1.45, 1.42 - open, j / 9); pts.push(ch(s * cos(a) * w, y0 - (j / 9) * 0.1 + (j > 6 ? (j - 6) * 0.012 : 0), sin(a) * (0.135 - max(0, i - 5) * 0.006) - 0.01)); }
    S.path("chest", 0.018, pts, 0.0125, 0.0105);
  }
  S.path("chest", 0.03, [ch(0, 0.33, 0.1), ch(0, 0.2, 0.13), ch(0, 0.07, 0.135)], 0.018, 0.012);
  // spine, standing out like knuckles
  for (let i = 0; i < 17; i++) { const y = 1.2 + i * 0.062; S.add(y < 1.7 ? "spine" : "chest", 0.022, ell([0, y, -0.1 - sin(clamp((y - 1.55) / 0.6) * PI) * 0.035], [0.021, 0.02, 0.032])); }
  for (const s of [-1, 1]) {
    S.path("chest", 0.022, [ch(s * 0.02, 0.35, 0.085), ch(s * 0.11, 0.375, 0.075), ch(s * 0.215, 0.37, 0.005)], 0.014, 0.019); // collarbone
    S.add("chest", 0.04, cap(ch(s * 0.07, 0.3, -0.115), ch(s * 0.17, 0.13, -0.11), 0.03, 0.017)); // shoulder blade
    S.add("chest", 0.05, cap(ch(s * 0.03, 0.44, -0.04), ch(s * 0.2, 0.36, -0.03), 0.03, 0.035));
    S.add(["neck"], 0.02, cap(ch(s * 0.03, 0.36, 0.085), at("head", s * 0.07, 0.05, -0.03), 0.013, 0.012)); // neck cords
    S.add(["neck"], 0.022, cap(ch(s * 0.09, 0.4, -0.03), at("head", s * 0.055, 0.06, -0.07), 0.016, 0.014));
  }
  S.add("neck", 0.05, cap(ch(0, 0.36, -0.03), at("head", 0, 0.04, -0.03), 0.05, 0.047));
  for (let i = 0; i < 5; i++) S.add("neck", 0.012, ell(at("neck", 0, 0.03 + i * 0.04, 0.052 - i * 0.002), [0.027, 0.011, 0.014])); // windpipe

  for (const [s, n] of [[-1, "L"], [1, "R"]]) {
    const a = (x, y, z) => at(`arm${n}`, x, y, z), f = (x, y, z) => at(`fore${n}`, x, y, z), h = (x, y, z) => at(`hand${n}`, x, y, z);
    S.add(`arm${n}`, 0.045, ell(a(s * 0.012, -0.03, 0), [0.05, 0.075, 0.052]));
    S.add(`arm${n}`, 0.03, cap(a(0, -0.04, 0), a(0, -0.68, 0), 0.029, 0.023));
    S.add(`arm${n}`, 0.03, cap(a(0, -0.14, 0.018), a(0, -0.5, 0.012), 0.014, 0.01, 0.016));
    S.add(`arm${n}`, 0.03, cap(a(0, -0.12, -0.02), a(0, -0.6, -0.014), 0.014, 0.01, 0.012));
    S.add([`fore${n}`], 0.022, ell(f(0, 0.005, -0.012), [0.034, 0.042, 0.036]));
    S.add(`fore${n}`, 0.014, cap(f(s * 0.013, -0.02, 0), f(s * 0.017, -0.7, 0), 0.02, 0.011, 0.008));
    S.add(`fore${n}`, 0.014, cap(f(-s * 0.013, -0.02, 0), f(-s * 0.015, -0.7, 0.002), 0.018, 0.011, 0.006));
    S.add(`fore${n}`, 0.02, cap(f(0, -0.05, 0.014), f(0, -0.36, 0.006), 0.018, 0.006));
    S.add([`fore${n}`, `hand${n}`], 0.025, cap(f(0, -0.64, 0), h(0, -0.05, 0), 0.02, 0.022));
    S.add([`hand${n}`], 0.02, ell(h(0, -0.01, 0), [0.032, 0.022, 0.021]));
    S.add(`hand${n}`, 0.02, ell(h(0, -0.065, 0), [0.043, 0.06, 0.017]));
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 0.023, l = [0.93, 1.06, 1, 0.82][i], sp = (i - 1.5) * 0.17;
      const j = [h(u, -0.11, 0.002), h(u + sp * 0.12, -0.11 - 0.125 * l, 0.022), h(u + sp * 0.19, -0.11 - 0.225 * l, 0.012), h(u + sp * 0.235, -0.11 - 0.3 * l, -0.018)];
      S.add(`hand${n}`, 0.01, cap(h(u * 0.8, -0.04, 0.012), j[0], 0.007, 0.011));
      S.path(`claw${n}`, 0.007, j, 0.0145, 0.0115);
      for (const q of j.slice(0, 3)) S.add(`claw${n}`, 0.006, ell(q, [0.0175, 0.016, 0.0175]));
      S.add(`claw${n}`, 0.003, cap(j[3], h(u + sp * 0.28, -0.11 - 0.385 * l, -0.062), 0.0115, 0.004)); // claw
    }
    const th = [h(-s * 0.036, -0.045, 0.004), h(-s * 0.078, -0.105, 0.028), h(-s * 0.088, -0.175, 0.034)];
    S.path(`hand${n}`, 0.012, th, 0.014, 0.009);
    S.add(`hand${n}`, 0.003, cap(th[2], h(-s * 0.086, -0.245, 0.012), 0.0115, 0.004));

    const l = (x, y, z) => at(`leg${n}`, x, y, z), k = (x, y, z) => at(`shin${n}`, x, y, z), t = (x, y, z) => at(`foot${n}`, x, y, z);
    S.add(`leg${n}`, 0.05, cap(l(0, 0.01, 0), l(0, -0.56, 0), 0.058, 0.031, 0.006));
    S.add(`leg${n}`, 0.03, cap(l(s * 0.015, -0.08, 0.026), l(0, -0.48, 0.016), 0.022, 0.013, 0.009));
    S.add([`shin${n}`], 0.025, ell(k(0, 0.01, 0.016), [0.041, 0.05, 0.038]));
    S.add(`shin${n}`, 0.02, cap(k(0, -0.03, 0.012), k(0, -0.5, 0.004), 0.023, 0.017));
    S.add(`shin${n}`, 0.025, cap(k(0, -0.05, -0.022), k(0, -0.33, -0.014), 0.021, 0.008, 0.012));
    S.add(`foot${n}`, 0.02, ell(t(0, 0, -0.008), [0.028, 0.03, 0.034]));
    S.add(`foot${n}`, 0.02, cap(t(0, -0.02, 0), t(0, -0.04, 0.17), 0.024, 0.018));
    for (let i = 0; i < 4; i++) S.add(`foot${n}`, 0.008, cap(t((i - 1.5) * 0.017, -0.04, 0.15), t((i - 1.5) * 0.031, -0.05, 0.25 - abs(i - 1.2) * 0.015), 0.011, 0.004));
  }
  // an old wound, left open
  S.cut(0.012, ell(at("spine", 0.075, 0.27, 0.095), [0.042, 0.1, 0.052]));
  S.cut(0.01, ell(ch(-0.1, 0.13, 0.12), [0.016, 0.085, 0.03]));
  S.cut(0.01, ell(ch(-0.065, 0.12, 0.135), [0.012, 0.075, 0.03]));
  return S;
}

function headShape() {
  const S = sculpture();
  const h = (x, y, z) => at("head", x, y, z);
  S.add("head", 0.04, ell(h(0, 0.255, -0.025), [0.113, 0.15, 0.142]));
  S.add("head", 0.045, ell(h(0, 0.17, 0.04), [0.088, 0.11, 0.094]));
  S.add("head", 0.04, cap(h(0, 0.08, -0.05), h(0, 0.02, -0.035), 0.06, 0.047)); // into the neck
  for (const s of [-1, 1]) {
    S.path("head", 0.022, [h(s * 0.012, 0.218, 0.128), h(s * 0.055, 0.237, 0.118), h(s * 0.096, 0.215, 0.07)], 0.015, 0.012); // brow
    S.path("head", 0.02, [h(s * 0.04, 0.118, 0.115), h(s * 0.082, 0.14, 0.09), h(s * 0.107, 0.16, 0.025)], 0.0145, 0.012); // cheekbone
    S.cut(0.022, ell(h(s * 0.05, 0.178, 0.137), [0.034, 0.029, 0.045])); // where the eyes are not
    S.cut(0.03, ell(h(s * 0.112, 0.27, 0.05), [0.022, 0.045, 0.05])); // temples
    S.cut(0.024, ell(h(s * 0.1, 0.095, 0.065), [0.03, 0.03, 0.045])); // sunken cheeks
  }
  S.path("head", 0.014, [h(0, 0.21, 0.125), h(0.002, 0.165, 0.142)], 0.012, 0.009);
  for (const s of [-1, 1]) S.cut(0.007, ell(h(s * 0.0105, 0.138, 0.143), [0.0075, 0.02, 0.022])); // nose, rotted away
  // the mouth, open far too wide
  S.cut(0.012, ell(h(0, 0.02, 0.095), [0.061, 0.072, 0.09]));
  const arc = (y, w, z0, d, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(-1.45, 1.45, i / n); return [sin(a) * w, y, z0 + cos(a) * d]; });
  S.path("head", 0.012, arc(0.089, 0.066, 0.052, 0.079).map((q) => h(...q)), 0.0115); // upper gum
  const J = "jaw";
  for (const s of [-1, 1]) S.path(J, 0.022, [h(s * 0.086, 0.085, -0.002), h(s * 0.084, 0.0, 0.012), h(s * 0.066, -0.062, 0.07), h(s * 0.03, -0.088, 0.118), h(0, -0.092, 0.127)], 0.018, 0.02);
  S.path(J, 0.012, arc(-0.063, 0.058, 0.05, 0.075).map((q) => h(...q)), 0.0115); // lower gum
  S.add(J, 0.03, cap(h(0, -0.07, 0.07), h(0, -0.045, 0.0), 0.026, 0.036)); // floor of the mouth
  // skin and sinew, stretched and half torn, from cheek to jaw
  for (const s of [-1, 1]) for (const [z, r, x] of [[0.02, 0.012, 0.086], [0.043, 0.0065, 0.084], [0.062, 0.0045, 0.078], [0.086, 0.003, 0.068]])
    S.path(["head", "jaw"], 0.016, [h(s * x, 0.1, z), h(s * (x - 0.004), 0.018, z - 0.004), h(s * (x - 0.008), -0.055, z + 0.006)], r, r);
  // tongue
  S.path(J, 0.012, [h(0, -0.035, 0.03), h(0.004, -0.024, 0.09), h(0.014, -0.045, 0.142), h(0.024, -0.098, 0.163), h(0.021, -0.15, 0.158)], 0.022, 0.007);
  return S;
}

function evaluate(S, p) {
  let d = 9;
  for (const q of S.list) d = q.s > 0 ? smin(d, q.f(p), q.k) : smax(d, -q.f(p), q.k);
  return d;
}

/* ---------------------------------------------------------------- surface nets */
function polygonise(f, lo, hi, h) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 1);
  const id = (x, y, z) => (z * n[1] + y) * n[0] + x;
  const v = new Float32Array(n[0] * n[1] * n[2]).fill(9);
  const B = 5; // skip whole boxes that are nowhere near the skin
  for (let z = 0; z < n[2]; z += B) for (let y = 0; y < n[1]; y += B) for (let x = 0; x < n[0]; x += B) {
    const c = f([lo[0] + (x + B / 2) * h, lo[1] + (y + B / 2) * h, lo[2] + (z + B / 2) * h]);
    if (abs(c) > h * B * 1.7) { if (c < 0) for (let k = z; k < min(z + B, n[2]); k++) for (let j = y; j < min(y + B, n[1]); j++) for (let i = x; i < min(x + B, n[0]); i++) v[id(i, j, k)] = c; continue; }
    for (let k = z; k < min(z + B, n[2]); k++) for (let j = y; j < min(y + B, n[1]); j++) for (let i = x; i < min(x + B, n[0]); i++) v[id(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  }
  const vert = new Int32Array(v.length).fill(-1);
  const pos = [], tri = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const g = (i, j, k) => v[id(x + i, y + j, z + k)];
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, u = e & 1, w = (e >> 1) & 1;
      const a = [0, 0, 0], b = [0, 0, 0];
      a[(ax + 1) % 3] = b[(ax + 1) % 3] = u; a[(ax + 2) % 3] = b[(ax + 2) % 3] = w; b[ax] = 1;
      const p = g(...a), q = g(...b);
      if (p < 0 === q < 0) continue;
      const t = p / (p - q);
      sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++;
    }
    if (c) { vert[id(x, y, z)] = pos.length; pos.push([lo[0] + (x + sx / c) * h, lo[1] + (y + sy / c) * h, lo[2] + (z + sz / c) * h]); }
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const s = v[id(x, y, z)] < 0;
    if (s !== v[id(x + 1, y, z)] < 0) quad(vert[id(x, y - 1, z - 1)], vert[id(x, y, z - 1)], vert[id(x, y, z)], vert[id(x, y - 1, z)], !s);
    if (s !== v[id(x, y + 1, z)] < 0) quad(vert[id(x - 1, y, z - 1)], vert[id(x - 1, y, z)], vert[id(x, y, z)], vert[id(x, y, z - 1)], !s);
    if (s !== v[id(x, y, z + 1)] < 0) quad(vert[id(x - 1, y - 1, z)], vert[id(x, y - 1, z)], vert[id(x, y, z)], vert[id(x - 1, y, z)], !s);
  }
  return { pos, tri };
}

/* ---------------------------------------------------------------- one mesh out of everything */
let P = [], N = [], C = [], BI = [], BW = [], TRI = [];
const push = (p, n, c, bi, bw) => { P.push(p); N.push(n); C.push(c); BI.push(bi); BW.push(bw); return P.length - 1; };

const FLESH = [0.5, 0.54, 0.49], PALE = [0.68, 0.69, 0.62], BRUISE = [0.36, 0.29, 0.38], ROT = [0.35, 0.4, 0.31], MEAT = [0.27, 0.025, 0.025], CLOT = [0.13, 0.008, 0.01], BLOOD = [0.44, 0.012, 0.012];
const inv = (name, p) => { const b = BONES[ID[name]]; const x = p[0] - b.w[0], y = p[1] - b.w[1]; return [x * cos(b.wz) + y * sin(b.wz), -x * sin(b.wz) + y * cos(b.wz), p[2] - b.w[2]]; };

function paint(p, ao, part) {
  const q = inv("head", p);
  let c = mix3(FLESH, PALE, step(0.4, 0.68, fbm(p[0] * 9, p[1] * 9, p[2] * 9)));
  c = mix3(c, BRUISE, 0.75 * step(0.5, 0.72, fbm(p[0] * 6 + 9, p[1] * 5, p[2] * 6 + 4)));
  c = mix3(c, ROT, 0.6 * step(0.54, 0.75, fbm(p[0] * 13 - 5, p[1] * 11, p[2] * 13)));
  // veins
  const vein = 1 - abs(noise(p[0] * 26 + fbm(p[0] * 30, p[1] * 30, p[2] * 30) * 2, p[1] * 17, p[2] * 26) * 2 - 1);
  c = mix3(c, [0.2, 0.12, 0.2], 0.62 * step(0.93, 0.995, vein));
  const ang = Math.atan2(p[0], p[2] + 0.06);
  const run = noise(ang * 13 + 3, p[1] * 1.6, 2) * 0.62 + noise(ang * 31, p[1] * 3, 8) * 0.38; // blood runs downwards in lines
  const spat = fbm(p[0] * 38, p[1] * 38, p[2] * 38);
  let b = 0;
  let deep = 0;
  if (part === "head") {
    const m = hypot(q[0] * 0.95, (q[1] - 0.005) * 0.8, (q[2] - 0.12) * 0.75);
    b = max(b, step(0.125, 0.062, m + (spat - 0.5) * 0.09));
    if (q[1] < 0.02 && q[2] > 0) b = max(b, step(0.3, 0.55, run + (0.03 - q[1]) * 0.8));
    for (const s of [-1, 1]) {
      const e = hypot(q[0] - s * 0.05, (q[1] - 0.178) * 1.1, (q[2] - 0.11) * 0.6);
      deep = max(deep, step(0.036, 0.018, e));
      b = max(b, 0.95 * step(0.05, 0.03, e + (spat - 0.5) * 0.03));
      const drip = abs(q[0] - s * (0.05 + sin(q[1] * 60) * 0.004)); // tears
      if (q[1] < 0.18 && q[1] > 0.02 && q[2] > 0.04) b = max(b, step(0.017, 0.007, drip + noise(q[1] * 50, s, 3) * 0.008));
    }
    if (q[1] > -0.1 && q[1] < 0.092 && abs(q[0]) < 0.074 && q[2] > -0.03) { const inside = step(0.118, 0.085, q[2]); deep = max(deep, inside); b = max(b, inside * 0.25); }
    b = max(b, 0.8 * step(0.66, 0.74, spat) * step(0.32, 0.05, q[1]));
  } else {
    const front = step(-0.02, 0.07, p[2]);
    const drop = (2.5 - p[1]) / 1.15; // thins out on the way down
    if (abs(p[0]) < 0.24) b = max(b, front * step(drop * 0.6 + 0.16, drop * 0.6 + 0.3, run + (p[1] > 2.02 ? 0.22 : 0)));
    const w = inv("spine", p);
    const wd = hypot((w[0] - 0.075) / 0.05, (w[1] - 0.27) / 0.11, (w[2] - 0.09) / 0.07);
    deep = max(deep, step(1.15, 0.8, wd)); b = max(b, step(1.7, 1.05, wd + (spat - 0.5)));
    if (w[1] < 0.2 && abs(w[0] - 0.08) < 0.07 && w[2] > 0) b = max(b, step(0.42, 0.52, run));
    const k = inv("chest", p); if (p[2] > 0.07) for (const x of [-0.1, -0.065]) b = max(b, step(0.032, 0.012, hypot(k[0] - x, max(0, abs(k[1] - 0.125) - 0.075))));
    for (const n of ["L", "R"]) { const g = inv(`fore${n}`, p); if (abs(g[0]) < 0.2 && g[1] < 0.02) { const up = -g[1] / 0.74; b = max(b, step(0.62, 0.95, up + (noise(Math.atan2(g[0], g[2]) * 3 + 7, g[1] * 5, 1) - 0.5) * 0.75 + (spat - 0.5) * 0.25)); } }
    b = max(b, 0.7 * step(0.69, 0.75, spat));
    if (q[1] > -0.16 && q[1] < 0.1 && abs(q[0]) < 0.08 && q[2] > -0.05) { deep = 1; b *= 0.3; } // the throat
  }
  c = mix3(c, MEAT, deep);
  c = mix3(c, [0.05, 0.004, 0.006], step(0.55, 0.1, ao) * deep);
  c = mix3(c, mix3(CLOT, BLOOD, step(0.35, 0.65, spat)), b * 0.96);
  const shade = mix(0.3, 1, ao);
  return [c[0] * shade, c[1] * shade * mix(0.93, 1, ao), c[2] * shade];
}

function carve(parts, paint, rough) { for (const [part, S, lo, hi, h] of parts) {
  const skin = (p) => evaluate(S, p) + rough * (part === "body" ? (fbm(p[0] * 34, p[1] * 20, p[2] * 34) - 0.5) * 0.007 : (fbm(p[0] * 55, p[1] * 70, p[2] * 55) - 0.5) * 0.0055);
  const m = polygonise(skin, lo, hi, h);
  const base = P.length;
  const adds = S.list.filter((q) => q.s > 0);
  for (const p of m.pos) {
    const e = h * 0.45;
    const g = [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return skin(a) - skin(b); });
    const l = hypot(...g) || 1;
    const n = g.map((x) => x / l);
    const r = part === "head" ? 0.02 : 0.035;
    const ao = clamp(evaluate(S, [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r]) / r) * 0.7 + clamp(evaluate(S, [p[0] + n[0] * r * 3, p[1] + n[1] * r * 3, p[2] + n[2] * r * 3]) / (r * 3)) * 0.3;
    // which bones move this bit of skin
    const w = new Float64Array(BONES.length);
    const soft = part === "head" ? 0.009 : 0.022;
    let best = 9;
    const ds = adds.map((q) => { const d = q.f(p); best = min(best, d); return d; });
    adds.forEach((q, i) => { const k = exp(-(ds[i] - best) / soft); for (const b of q.bones) w[b] = max(w[b], k / q.bones.length); });
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4);
    const sum = top.reduce((s, b) => s + w[b], 0);
    push(p, n, paint(p, ao, part), top, top.map((b) => w[b] / sum));
  }
  for (const t of m.tri) TRI.push(base + t);
  console.log(part, m.pos.length, "points");
} }
carve([
  ["body", body(), [-1.75, -0.02, -0.24], [1.75, 2.62, 0.32], 0.0185],
  ["head", headShape(), [-0.16, 2.3, -0.2], [0.16, 2.92, 0.24], 0.0083],
], paint, 1);

function save(file) {
// every face must look outwards
for (let i = 0; i < TRI.length; i += 3) {
  const [a, b, c] = [P[TRI[i]], P[TRI[i + 1]], P[TRI[i + 2]]], n = N[TRI[i]];
  const u = [0, 1, 2].map((j) => b[j] - a[j]), v = [0, 1, 2].map((j) => c[j] - a[j]);
  if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0) [TRI[i + 1], TRI[i + 2]] = [TRI[i + 2], TRI[i + 1]];
}

/* ---------------------------------------------------------------- pack */
const n = P.length;
console.log("total", n, "points,", TRI.length / 3, "triangles");
if (n > 65535) throw new Error("too many points");
const SCALE = 9000;
const buf = Buffer.alloc(n * 20 + 2 + TRI.length * 2);
let o = 0;
for (const p of P) for (const x of p) o = buf.writeInt16LE(round(x * SCALE), o);
for (const q of N) for (const x of q) o = buf.writeInt8(round(clamp(x, -1, 1) * 127), o);
for (const c of C) for (const x of c) o = buf.writeUInt8(round(clamp(x) * 255), o);
for (const b of BI) for (const x of b) o = buf.writeUInt8(x, o);
for (const w of BW) { const q = w.map((x) => round(x * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); for (const x of q) o = buf.writeUInt8(x, o); }
if (o % 2) o++;
for (const t of TRI) o = buf.writeUInt16LE(t, o);
const rig = BONES.map(({ name, parent, pos, rz }) => [name, parent, ...pos.map((x) => +x.toFixed(4)), +rz.toFixed(4)]);
writeFileSync(new URL(`../src/components/games/${file}`, import.meta.url), `// Made by scripts/build-monster.mjs. Don't edit by hand.\nexport const POINTS = ${n};\nexport const TRIANGLES = ${TRI.length / 3};\nexport const SCALE = ${SCALE};\nexport const RIG = ${JSON.stringify(rig)};\nexport const DATA =\n  "${buf.subarray(0, o).toString("base64")}";\n`);
}

/* teeth: long, crooked, two rows, and none of them clean */
function tooth(b, root, dir, len, r, bend) {
  const l = hypot(...dir), d = dir.map((x) => x / l);
  const u = [d[1], -d[0], 0], ul = hypot(...u) || 1; u.forEach((_, i) => (u[i] /= ul));
  const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const R = 6, K = 5, start = P.length, tint = 0.75 + rnd() * 0.3, stain = rnd();
  for (let k = 0; k <= K; k++) for (let i = 0; i < R; i++) {
    const t = k / K, a = (i / R) * PI * 2, rr = r * (1 - t ** 1.5) * (k ? 1 : 0.8) + 0.0002;
    const c = [0, 1, 2].map((j) => root[j] + d[j] * len * t + bend[j] * t * t * len);
    const nn = [0, 1, 2].map((j) => u[j] * cos(a) + w[j] * sin(a));
    const streak = noise(i * 1.7 + stain * 50, t * 3, 4);
    let col = mix3([0.7, 0.56, 0.34], [0.9, 0.84, 0.62], t).map((x) => x * tint);
    col = mix3(col, [0.38, 0.012, 0.012], clamp(step(0.66, 0.22, t + (streak - 0.5) * 0.9) + step(0.56, 0.68, streak) * 0.9 + 0.06));
    if (stain > 0.8) col = mix3(col, [0.3, 0.01, 0.012], 0.8);
    push([0, 1, 2].map((j) => c[j] + nn[j] * rr), nn, col, [ID[b], 0, 0, 0], [1, 0, 0, 0]);
    if (k < K) { const A = start + k * R + i, B = start + k * R + ((i + 1) % R); TRI.push(A, A + R, B, B, A + R, B + R); }
  }
}
const H = (x, y, z) => at("head", x, y, z);
for (const row of [0, 1]) {
  const n = row ? 9 : 13;
  for (let i = 0; i < n; i++) {
    const a = mix(-1.32, 1.32, (i + 0.5) / n) + (rnd() - 0.5) * 0.07, w = row ? 0.052 : 0.066, fang = !row && (i === 3 || i === 9) ? 1.75 : 1;
    const len = (row ? 0.028 : 0.043) * (0.72 + rnd() * 0.7) * fang;
    tooth("head", H(sin(a) * w, 0.083, 0.052 + cos(a) * (row ? 0.06 : 0.08)), [sin(a) * (0.1 - row * 0.5) + (rnd() - 0.5) * 0.3, -1, cos(a) * (0.12 - row * 0.5)], len, 0.0082 + rnd() * 0.002, [-sin(a) * 0.2, 0, -cos(a) * 0.3]);
    tooth("jaw", H(sin(a) * (w - 0.007), -0.058, 0.05 + cos(a) * (row ? 0.056 : 0.076)), [sin(a) * (0.12 - row * 0.5) + (rnd() - 0.5) * 0.35, 1, cos(a) * (0.15 - row * 0.5)], len * (fang > 1 ? 0.8 : 0.95), 0.0076 + rnd() * 0.002, [-sin(a) * 0.2, 0, -cos(a) * 0.25]);
  }
}
/** A thin round strand through some points. */
function strand(b, pts, r1, r2, colour, sides = 5) {
  const start = P.length;
  pts.forEach((p, k) => {
    const q = pts[min(k + 1, pts.length - 1)], o = pts[max(0, k - 1)];
    const d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = hypot(...d) || 1;
    const t = d.map((x) => x / l);
    let u = abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; const wl = hypot(...w); w = w.map((x) => x / wl);
    u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]];
    const s = k / (pts.length - 1), r = typeof r2 === "function" ? r2(s) : mix(r1, r2, s);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * PI * 2, n = [0, 1, 2].map((j) => u[j] * cos(a) + w[j] * sin(a));
      push([0, 1, 2].map((j) => p[j] + n[j] * r), n, colour(s), [ID[b], 0, 0, 0], [1, 0, 0, 0]);
      if (k < pts.length - 1) { const A = start + k * sides + i, B = start + k * sides + ((i + 1) % sides); TRI.push(A, B, A + sides, B, B + sides, A + sides); }
    }
  });
}
// blood hanging from the jaw and the teeth
for (let i = 0; i < 9; i++) {
  const a = mix(-1, 1, i / 8) + (rnd() - 0.5) * 0.2, up = i % 3 === 1, len = (up ? 0.05 : 0.07) + rnd() * 0.09;
  const o = up ? H(sin(a) * 0.064, 0.055, 0.052 + cos(a) * 0.078) : H(sin(a) * 0.05, -0.098, 0.055 + cos(a) * 0.074);
  strand(up ? "head" : "jaw", Array.from({ length: 7 }, (_, k) => [o[0] + sin(k + i) * 0.0015, o[1] - (k / 6) * len, o[2] - k * 0.0008]), 0, (s) => 0.0026 - s * 0.0016 + step(0.72, 0.93, s) * step(1.02, 0.95, s) * 0.0042 + 0.0003, () => [0.36, 0.006, 0.008]);
}
// ears grown into torn fins
for (const s of [-1, 1]) {
  const RIB = 6, K = 9, tips = [0.17, 0.27, 0.235, 0.255, 0.16, 0.1], o = [s * 0.1, 0.19, -0.015];
  const rib = (r, t) => { const a = mix(1.22, -0.85, r / (RIB - 1)), l = tips[r] * t; return H(o[0] + s * cos(a) * l * 0.92, o[1] + sin(a) * l + t * t * 0.02, o[2] - l * 0.42 + sin(t * 2.6) * 0.035); };
  for (let r = 0; r < RIB; r++) strand("head", Array.from({ length: K + 1 }, (_, k) => rib(r, k / K)), 0.0085, 0.0012, (t) => mix3([0.55, 0.5, 0.45], [0.2, 0.08, 0.08], t));
  for (let r = 0; r < RIB - 1; r++) {
    const start = P.length, U = 7, V = 9;
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
      const k = u / U, sag = 1 - sin(k * PI) * (0.3 + hash(r, 3, s + 2) * 0.4) - (noise(k * 7 + r * 9, s * 3, 1) - 0.5) * 0.45 * (v / V), t = (v / V) * sag;
      const a = rib(r, t), b = rib(r + 1, t), p = [0, 1, 2].map((j) => mix(a[j], b[j], k)); p[2] -= sin(k * PI) * 0.022 * t;
      const vein = step(0.86, 0.97, 1 - abs(noise(k * 4 + r * 5, t * 6 + k * 2, s) * 2 - 1));
      let c = mix3([0.42, 0.25, 0.23], [0.2, 0.06, 0.06], t); c = mix3(c, [0.17, 0.01, 0.02], vein * 0.8); c = mix3(c, BLOOD, step(0.52, 0.64, fbm(p[0] * 25, p[1] * 25, p[2] * 25 + s)));
      push(p, [0, 0, 1], c, [ID.head, 0, 0, 0], [1, 0, 0, 0]);
      if (v < V && u < U) { const A = start + v * (U + 1) + u; const T = [A, A + 1, A + U + 1, A + 1, A + U + 2, A + U + 1]; TRI.push(...T); }
    }
    // smooth normals for the skin between the bones
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
      const g = (a, b) => P[start + clamp(b, 0, V) * (U + 1) + clamp(a, 0, U)], x = g(u - 1, v), y = g(u + 1, v), z = g(u, v - 1), w = g(u, v + 1);
      const a = [0, 1, 2].map((j) => y[j] - x[j]), b = [0, 1, 2].map((j) => w[j] - z[j]);
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = (hypot(...n) || 1) * (n[2] < 0 ? -1 : 1);
      N[start + v * (U + 1) + u] = n.map((q) => q / l);
    }
  }
}
// what is left of its hair, soaked and stuck down
for (let i = 0; i < 88; i++) {
  const a = mix(0.62, 2 * PI - 0.62, i / 87) + (rnd() - 0.5) * 0.12, lift = 0.4 + rnd() * 0.58, len = 0.3 + rnd() * 0.42;
  const r = [0.116 * sqrt(1 - lift * lift), 0.153 * lift, 0.146 * sqrt(1 - lift * lift)];
  const pts = [];
  for (let k = 0; k <= 9; k++) {
    const t = k / 9, fall = t * len, out = 0.97 + min(1, fall / 0.16) * 0.15, sink = clamp(fall / 0.15), rx = mix(r[0], 0.118, sink), rz = mix(r[2], 0.128, sink);
    pts.push(H(sin(a) * rx * out + sin(k * 0.8 + i) * 0.006 * t, 0.255 + r[1] - fall - 0.004, -0.025 + cos(a) * rz * out - t * 0.03 + cos(k * 0.7 + i * 2) * 0.006 * t));
  }
  strand("head", pts, 0, (t) => 0.0007 + 0.006 * step(0, 0.12, t) * (1 - t) ** 0.7, (t) => mix3([0.035, 0.03, 0.03], [0.07, 0.03, 0.03], t), 4);
}

save("water/listenerMesh.js");

/* ================================================================ the Stiff */
// A shop dummy that has been standing somewhere damp for a very long time.
[P, N, C, BI, BW, TRI] = [[], [], [], [], [], []];
function dummy() {
  const S = sculpture();
  const hip = (x, y, z) => at("hips", x, y, z), ch = (x, y, z) => at("chest", x, y, z);
  S.add("hips", 0.05, ell(hip(0, 0, 0), [0.15, 0.1, 0.1]));
  S.add("spine", 0.08, cap(hip(0, 0.08, 0), ch(0, -0.06, 0), 0.098, 0.105));
  S.add("chest", 0.08, ell(ch(0, 0.16, 0), [0.178, 0.23, 0.115]));
  S.add("chest", 0.07, cap(ch(-0.17, 0.33, -0.005), ch(0.17, 0.33, -0.005), 0.058));
  S.add("neck", 0.03, cap(ch(0, 0.36, -0.01), at("head", 0, 0.03, -0.01), 0.041, 0.037));
  for (const [s, n] of [[-1, "L"], [1, "R"]]) {
    const a = (x, y, z) => at(`arm${n}`, x, y, z), f = (x, y, z) => at(`fore${n}`, x, y, z), h = (x, y, z) => at(`hand${n}`, x, y, z);
    S.add(`arm${n}`, 0.012, ell(a(0, -0.015, 0), [0.056, 0.062, 0.056])); // ball joints, like a doll
    S.add(`arm${n}`, 0.01, cap(a(0, -0.09, 0), a(0, -0.62, 0), 0.041, 0.03, 0.006));
    S.add([`fore${n}`], 0.01, ell(f(0, 0, 0), [0.036, 0.036, 0.036]));
    S.add(`fore${n}`, 0.01, cap(f(0, -0.06, 0), f(0, -0.67, 0), 0.034, 0.021, 0.004));
    S.add([`hand${n}`], 0.01, ell(h(0, 0.005, 0), [0.024, 0.026, 0.024]));
    S.add(`hand${n}`, 0.02, ell(h(0, -0.07, 0), [0.04, 0.065, 0.019]));
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 0.022, l = [0.93, 1.06, 1, 0.82][i], sp = (i - 1.5) * 0.12;
      const j = [h(u, -0.11, 0), h(u + sp * 0.12, -0.11 - 0.12 * l, 0.018), h(u + sp * 0.19, -0.11 - 0.22 * l, 0.008), h(u + sp * 0.23, -0.11 - 0.3 * l, -0.02)];
      S.path(`claw${n}`, 0.006, j, 0.0135, 0.0105);
    }
    S.path(`hand${n}`, 0.012, [h(-s * 0.034, -0.045, 0.004), h(-s * 0.07, -0.1, 0.022), h(-s * 0.08, -0.165, 0.026)], 0.015, 0.011);
    const l = (x, y, z) => at(`leg${n}`, x, y, z), k = (x, y, z) => at(`shin${n}`, x, y, z), t = (x, y, z) => at(`foot${n}`, x, y, z);
    S.add(`leg${n}`, 0.012, ell(l(0, -0.01, 0), [0.071, 0.071, 0.075]));
    S.add(`leg${n}`, 0.012, cap(l(0, -0.09, 0), l(0, -0.5, 0), 0.066, 0.043, 0.006));
    S.add([`shin${n}`], 0.01, ell(k(0, 0, 0), [0.045, 0.045, 0.045]));
    S.add(`shin${n}`, 0.012, cap(k(0, -0.07, -0.004), k(0, -0.47, 0), 0.043, 0.026, 0.008));
    S.add(`foot${n}`, 0.012, ell(t(0, 0.005, 0), [0.031, 0.031, 0.031]));
    S.add(`foot${n}`, 0.03, cap(t(0, -0.03, -0.01), t(0, -0.045, 0.15), 0.03, 0.021));
  }
  // where plaster has fallen away
  S.cut(0.006, ell(ch(0.09, 0.2, 0.115), [0.06, 0.075, 0.035]));
  S.cut(0.006, ell(at("spine", -0.08, 0.2, 0.07), [0.045, 0.06, 0.04]));
  S.cut(0.005, ell(at("legR", 0.02, -0.3, 0.06), [0.035, 0.09, 0.03]));
  return S;
}
function dummyHead() {
  const S = sculpture();
  const h = (x, y, z) => at("head", x, y, z);
  S.add("head", 0.04, ell(h(0, 0.225, -0.01), [0.108, 0.148, 0.13]));
  S.add("head", 0.05, ell(h(0, 0.12, 0.03), [0.076, 0.1, 0.082]));
  S.add("head", 0.03, cap(h(0, 0.08, -0.03), h(0, 0.0, -0.01), 0.045, 0.037));
  S.path("head", 0.02, [h(0, 0.215, 0.112), h(0, 0.165, 0.13)], 0.011, 0.015); // just the hint of a nose
  for (const s of [-1, 1]) S.cut(0.035, ell(h(s * 0.047, 0.2, 0.135), [0.032, 0.022, 0.032])); // and of eyes
  // a smile that goes on too long
  const grin = Array.from({ length: 13 }, (_, i) => { const a = mix(-1.18, 1.18, i / 12); return h(sin(a) * 0.089, 0.088 + a * a * 0.034, 0.034 + cos(a) * 0.083); });
  grin.slice(1).forEach((q, i) => S.cut(0.004, cap(grin[i], q, 0.0135 + 0.006 * cos((i / 11 - 0.5) * PI), 0.0135 + 0.006 * cos(((i + 1) / 11 - 0.5) * PI))));
  S.cut(0.004, ell(h(0.066, 0.3, 0.07), [0.035, 0.05, 0.045]));
  return S;
}
function plaster(p, ao, part) {
  const q = inv("head", p);
  const n1 = fbm(p[0] * 7, p[1] * 7, p[2] * 7), n2 = fbm(p[0] * 40, p[1] * 40, p[2] * 40);
  let c = mix3([0.8, 0.77, 0.69], [0.68, 0.63, 0.53], step(0.35, 0.65, n1));
  c = mix3(c, [0.36, 0.33, 0.22], 0.75 * step(0.55, 0.72, fbm(p[0] * 5 + 3, p[1] * 3, p[2] * 5))); // damp
  const crack = 1 - abs(noise(p[0] * 15 + n2 * 1.6, p[1] * 15, p[2] * 15 + n1) * 2 - 1);
  c = mix3(c, [0.1, 0.08, 0.07], 0.9 * step(0.955, 0.99, crack) * step(0.42, 0.55, n1));
  let hole = 0;
  const near = (b, x, y, z, rx, ry, rz) => { const k = inv(b, p); hole = max(hole, step(1.08, 0.9, hypot((k[0] - x) / rx, (k[1] - y) / ry, (k[2] - z) / rz))); };
  if (part === "body") { near("chest", 0.09, 0.2, 0.115, 0.062, 0.077, 0.037); near("spine", -0.08, 0.2, 0.07, 0.047, 0.062, 0.042); near("legR", 0.02, -0.3, 0.06, 0.037, 0.092, 0.032); }
  else {
    near("head", 0.066, 0.3, 0.07, 0.037, 0.052, 0.047);
    const a = Math.atan2(q[0], q[2] - 0.034), y = 0.088 + a * a * 0.034;
    if (abs(a) < 1.3 && q[2] > 0.0) {
      const inside = hypot(q[0], q[2] - 0.034) < 0.0795;
      if (inside && abs(q[1] - y) < 0.022) c = [0.07, 0.006, 0.008];
      const drip = abs(q[1] - y) < 0.026 || (q[1] < y && noise(a * 14, 1, 5) > 0.55 + (y - q[1]) * 3.2);
      if (!inside && drip) c = mix3(c, [0.34, 0.015, 0.015], 0.9);
    }
    for (const s of [-1, 1]) c = mix3(c, [0.3, 0.25, 0.2], 0.6 * step(0.035, 0.01, hypot(q[0] - s * 0.047, (q[1] - 0.2) * 1.3)));
  }
  c = mix3(c, mix3([0.3, 0.03, 0.03], [0.12, 0.02, 0.02], n2 * 1.3), hole);
  for (const n of ["L", "R"]) { const g = inv(`hand${n}`, p); if (g[1] < 0.03 && abs(g[0]) < 0.16) c = mix3(c, [0.2, 0.02, 0.02], step(-0.06, -0.3, g[1] + (n2 - 0.5) * 0.2)); }
  const s = mix(0.32, 1, ao);
  return c.map((x) => x * s);
}
carve([
  ["body", dummy(), [-1.75, -0.02, -0.24], [1.75, 2.62, 0.32], 0.0205],
  ["head", dummyHead(), [-0.16, 2.3, -0.2], [0.16, 2.92, 0.24], 0.0092],
], plaster, 0.35);
// too many teeth, all the same size
for (const up of [1, 0]) for (let i = 0; i < 21; i++) {
  const a = mix(-1.1, 1.1, i / 20), y = 0.088 + a * a * 0.034;
  tooth("head", H(sin(a) * 0.0805, y + (up ? 0.017 : -0.017), 0.034 + cos(a) * 0.0745), [0, up ? -1 : 1, 0], 0.021, 0.0066, [0, 0, 0]);
}
save("back/stiffMesh.js");
