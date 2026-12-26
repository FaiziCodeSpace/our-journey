import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Ships are modelled in code: boxes, cylinders and a shaped hull, merged
 *  into one mesh each so ten of them stay cheap on a phone. */
const C = { hull: "#97A6B4", dark: "#5E6C7A", deck: "#A9835B", white: "#E9EDF0", red: "#A63A3A", strip: "#55616E", glass: "#22303C", yellow: "#F2C94C" };

function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute("uv");
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);

function hullShape(L, W, bow = 0.24) {
  const s = new THREE.Shape();
  s.moveTo(-L / 2, -W * 0.38);
  s.quadraticCurveTo(-L / 2 + 0.05, -W / 2, -L / 2 + 0.25, -W / 2);
  s.lineTo(L / 2 - L * bow, -W / 2);
  s.quadraticCurveTo(L / 2 - L * bow * 0.3, -W * 0.36, L / 2, 0);
  s.quadraticCurveTo(L / 2 - L * bow * 0.3, W * 0.36, L / 2 - L * bow, W / 2);
  s.lineTo(-L / 2 + 0.25, W / 2);
  s.quadraticCurveTo(-L / 2 + 0.05, W / 2, -L / 2, W * 0.38);
  s.closePath();
  return s;
}
function slab(L, W, h, y, color, bow) {
  const g = new THREE.ExtrudeGeometry(hullShape(L, W, bow), { depth: h, bevelEnabled: false, curveSegments: 6 });
  return part(g, color, 0, y, 0, -Math.PI / 2);
}
function hull(L, W, h) {
  return [slab(L * 0.93, W * 0.8, 0.14, -0.12, C.red), slab(L, W, h, 0.02, C.hull), slab(L * 0.95, W * 0.88, 0.03, 0.02 + h, C.deck)];
}
function turret(x, y, dir = 1, s = 1) {
  return [
    part(cyl(0.15 * s, 0.17 * s, 0.08 * s), C.dark, x, y + 0.04 * s),
    part(box(0.24 * s, 0.11 * s, 0.22 * s), C.hull, x, y + 0.13 * s),
    ...[-0.05, 0.05].map((z) => part(cyl(0.018 * s, 0.022 * s, 0.36 * s, 8), C.strip, x + dir * 0.26 * s, y + 0.15 * s, z * s, 0, 0, Math.PI / 2 - dir * 0.1)),
  ];
}
function funnel(x, y, r = 0.09, h = 0.3) {
  return [part(cyl(r * 0.9, r, h), C.dark, x, y + h / 2), part(cyl(r * 0.94, r * 0.94, 0.06), C.red, x, y + h * 0.8)];
}
function mast(x, y, h) {
  return [part(cyl(0.012, 0.02, h, 6), C.strip, x, y + h / 2), part(box(0.02, 0.02, 0.26), C.strip, x, y + h * 0.75), part(new THREE.SphereGeometry(0.04, 8, 6), C.white, x, y + h)];
}
function bridge(x, y, w = 0.5, d = 0.36, floors = 2) {
  const out = [];
  for (let i = 0; i < floors; i++) {
    const k = 1 - i * 0.2;
    out.push(part(box(w * k, 0.15, d * k), C.white, x, y + 0.075 + i * 0.16));
    out.push(part(box(w * k + 0.012, 0.045, d * k + 0.012), C.glass, x, y + 0.1 + i * 0.16));
  }
  return out;
}
function plane(x, y, z, a) {
  const g = mergeGeometries([part(box(0.3, 0.035, 0.05), C.white), part(box(0.09, 0.015, 0.32), C.hull, 0.02), part(box(0.05, 0.09, 0.012), C.red, -0.13, 0.05)]);
  g.rotateY(a);
  g.translate(x, y, z);
  return g;
}

const BUILD = {
  carrier: () => {
    const L = 4.75;
    const y = 0.42;
    return [
      ...hull(L, 0.62, 0.3),
      part(box(L * 0.97, 0.07, 0.86), C.strip, -0.03, y),
      ...Array.from({ length: 9 }, (_, i) => part(box(0.24, 0.01, 0.025), C.white, -2 + i * 0.5, y + 0.041, -0.06)),
      part(box(1.5, 0.01, 0.02), C.yellow, 1.3, y + 0.042, -0.3), part(box(1.5, 0.01, 0.02), C.yellow, 1.3, y + 0.042, 0.18),
      ...bridge(0.35, y + 0.03, 0.62, 0.2, 3).map((g) => g.translate(0, 0, 0.32)),
      ...mast(0.35, y + 0.5, 0.35).map((g) => g.translate(0, 0, 0.32)),
      plane(-1.9, y + 0.07, 0.2, 0.5), plane(-1.45, y + 0.07, 0.24, 0.5), plane(-1.0, y + 0.07, 0.24, 0.5), plane(1.6, y + 0.07, -0.06, 0),
    ];
  },
  battleship: () => [
    ...hull(3.8, 0.7, 0.3), ...turret(1.15, 0.35, 1, 1.15), ...turret(0.72, 0.42, 1, 1.15), ...turret(-1.3, 0.35, -1, 1.15),
    ...bridge(0.15, 0.35, 0.62, 0.42, 3), ...mast(0.15, 0.8, 0.45), ...funnel(-0.35, 0.35, 0.12, 0.42), ...funnel(-0.7, 0.35, 0.1, 0.36),
  ],
  cruiser: () => [...hull(2.8, 0.6, 0.26), ...turret(0.82, 0.3), ...turret(-0.95, 0.3, -1), ...bridge(0.2, 0.3, 0.5, 0.36, 2), ...mast(0.2, 0.6, 0.42), ...funnel(-0.3, 0.3)],
  submarine: () => [
    part(new THREE.CapsuleGeometry(0.24, 2.2, 6, 16), C.dark, 0, 0.1, 0, 0, 0, Math.PI / 2),
    part(box(0.55, 0.32, 0.17), C.strip, 0.15, 0.42), part(cyl(0.085, 0.085, 0.32), C.strip, 0.42, 0.42),
    part(cyl(0.015, 0.015, 0.3, 6), C.white, 0.2, 0.7), part(box(0.06, 0.03, 0.06), C.glass, 0.23, 0.85),
    part(box(0.2, 0.02, 0.7), C.strip, 0.75, 0.14), part(box(0.18, 0.02, 0.6), C.strip, -1.15, 0.12), part(box(0.2, 0.42, 0.03), C.strip, -1.2, 0.2),
  ],
  destroyer: () => [...hull(1.8, 0.5, 0.24), ...turret(0.45, 0.28, 1, 0.9), ...bridge(0, 0.28, 0.34, 0.3, 2), ...mast(0, 0.55, 0.32), ...funnel(-0.35, 0.28, 0.08, 0.26)],
};

const cache = {};
export function makeShip(id) {
  cache[id] ||= mergeGeometries(BUILD[id]()); // safe to reuse after dispose(): three re-uploads it
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0.05 });
  return new THREE.Mesh(cache[id], mat);
}

export function makeMissile() {
  const g = mergeGeometries([
    part(cyl(0.07, 0.07, 0.5), C.white), part(new THREE.ConeGeometry(0.07, 0.18, 12), C.red, 0, 0.34),
    part(box(0.24, 0.12, 0.012), C.red, 0, -0.2), part(box(0.012, 0.12, 0.24), C.red, 0, -0.2),
  ]);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
}

export function makeJet() {
  const wing = new THREE.Shape();
  wing.moveTo(0.5, 0); wing.lineTo(-0.5, 1.1); wing.lineTo(-0.75, 1.1); wing.lineTo(-0.5, 0); wing.lineTo(-0.75, -1.1); wing.lineTo(-0.5, -1.1); wing.closePath();
  const g = mergeGeometries([
    part(cyl(0.13, 0.17, 1.6), C.hull, 0, 0, 0, 0, 0, -Math.PI / 2), part(new THREE.ConeGeometry(0.13, 0.6, 12), C.dark, 1.1, 0, 0, 0, 0, -Math.PI / 2),
    part(new THREE.ExtrudeGeometry(wing, { depth: 0.04, bevelEnabled: false }), C.dark, 0, 0, 0, -Math.PI / 2),
    part(box(0.35, 0.4, 0.04), C.red, -0.7, 0.25), part(new THREE.SphereGeometry(0.13, 10, 8), C.glass, 0.5, 0.12),
  ]);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 }));
}
