import * as THREE from "three";
import * as Stiff from "./stiffMesh";
import { rig, sculpt } from "../water/models";

const TEETH = 42 * 36; // the last points in the mesh
let oily = null;
/** The same body, dipped in something black. Only the teeth stay clean. */
function oil() {
  if (oily) return oily;
  const g = sculpt(Stiff).clone();
  const c = g.attributes.color;
  for (let i = 0; i < c.count - TEETH; i++) c.setXYZ(i, c.getX(i) * 0.09, c.getY(i) * 0.075, c.getZ(i) * 0.08);
  return (oily = g);
}

/** Ways to be standing when you turn round. [arms x, arms z, elbows, legs, spine, head tilt] */
const POSES = [
  { a: [0, 0], z: [0.08, 0.08], e: [0, 0], l: [0, 0], s: 0, h: 0 },
  { a: [-1.45, -1.3], z: [0.1, 0.2], e: [-0.2, -0.5], l: [-0.4, 0.35], s: 0.12, h: 0.35 },
  { a: [-0.3, -2.6], z: [0.2, 0.25], e: [-1.2, -0.3], l: [0.3, -0.35], s: 0.05, h: -0.45 },
  { a: [-1.2, -1.2], z: [0.75, 0.75], e: [-1.7, -1.7], l: [-0.3, 0.2], s: 0.3, h: 0.2 },
  { a: [0.5, -1.7], z: [0.25, 0.05], e: [-0.6, 0], l: [-0.7, 0.5], s: 0.35, h: 0.75 },
  { a: [-2.9, -2.8], z: [0.35, 0.3], e: [-0.4, -0.2], l: [0.1, -0.1], s: -0.1, h: -0.2 },
  { a: [-0.9, -0.2], z: [0.05, 0.12], e: [-1.9, -0.1], l: [0, 0.1], s: 0.1, h: 1.1 },
];

/** Stands perfectly still while you look. Never stands the same way twice. */
export function makeStiff(patch) {
  const material = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
  const r = rig(Stiff, sculpt(Stiff), material);
  const { hips, spine, chest, neck, head } = r.bone;
  let last = 0;
  const strike = (n) => {
    const p = POSES[n];
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      r.arms[i].rotation.set(p.a[i], 0, s * p.z[i]);
      r.fores[i].rotation.x = p.e[i];
      r.hands[i].rotation.x = -0.15;
      r.claws[i].rotation.x = -0.2 + i * 0.25;
      r.legs[i].rotation.set(p.l[i], 0, s * 0.03);
      r.shins[i].rotation.x = Math.max(0, p.l[i]) * 1.1 + 0.03;
      r.feet[i].rotation.x = -p.l[i] * 0.35;
    }
    spine.rotation.x = p.s;
    chest.rotation.x = p.s * 0.5;
    neck.rotation.x = -p.s * 0.6;
    head.rotation.set(-p.s * 0.8 + 0.08, 0, p.h);
    hips.position.y = 1.18 - Math.abs(p.l[0] - p.l[1]) * 0.07;
  };
  strike(0);
  return {
    root: r.root,
    head,
    strike,
    /** Pick any stance but the one it had. */
    shift() {
      let n;
      do n = Math.floor(Math.random() * POSES.length);
      while (n === last);
      strike((last = n));
    },
  };
}

/** Down on all fours, joints the wrong way round. */
export function makeCrawler(patch) {
  const material = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, side: THREE.DoubleSide }));
  const r = rig(Stiff, oil(), material);
  const { hips, spine, chest, neck, head } = r.bone;
  let phase = 0;
  return {
    root: r.root,
    head,
    pose(dt, t, { speed, state }) {
      phase += dt * (1.5 + speed * 2.6);
      const k = Math.min(1, speed / 2.5);
      hips.position.y = 0.72 + Math.abs(Math.sin(phase)) * 0.05 * k;
      hips.rotation.x = 1.15;
      spine.rotation.x = 0.2 + Math.sin(phase * 2) * 0.05 * k;
      spine.rotation.z = Math.sin(phase) * 0.14 * k;
      chest.rotation.x = 0.1;
      neck.rotation.x = -0.75;
      const snap = Math.floor(t * (state === "sniff" ? 3 : 1.1));
      const n = (q) => Math.sin(snap * 91.7 + q * 13.1);
      const e = 1 - Math.exp(-22 * dt);
      head.rotation.x += (-0.75 - head.rotation.x) * e;
      head.rotation.z += (n(1) * (state === "sniff" ? 1.3 : 0.5) - head.rotation.z) * e;
      head.rotation.y += (n(2) * (state === "sniff" ? 0.7 : 0.15) - head.rotation.y) * e;
      for (const i of [0, 1]) {
        const s = i ? 1 : -1;
        const w = Math.sin(phase + (i ? Math.PI : 0));
        r.arms[i].rotation.set(-1.75 + w * 0.5 * k, 0, s * (0.95 + Math.max(0, w) * 0.2));
        r.fores[i].rotation.set(0.15 - Math.max(0, w) * 0.35 * k, 0, -s * 1.15);
        r.hands[i].rotation.x = -0.6;
        r.claws[i].rotation.x = -0.4;
        r.legs[i].rotation.set(-2.05 - w * 0.45 * k, 0, s * 0.75);
        r.shins[i].rotation.x = 2.1 + Math.max(0, w) * 0.3 * k;
        r.feet[i].rotation.x = 0.3;
      }
    },
  };
}

/** Two eyes and far too much smile, hanging in the dark. */
export function makeGrin() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.shadowColor = "#fff";
  g.shadowBlur = 16;
  g.fillStyle = "#fff";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(128 + s * 50, 78, 17, 23, s * 0.12, 0, 7);
    g.fill();
  }
  g.beginPath();
  g.moveTo(22, 118);
  g.quadraticCurveTo(128, 268, 234, 118);
  g.quadraticCurveTo(128, 196, 22, 118);
  g.fill();
  g.shadowBlur = 0;
  g.globalCompositeOperation = "destination-out";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(128 + s * 49, 82, 6, 0, 7);
    g.fill();
  }
  g.lineWidth = 3;
  for (let i = -7; i <= 7; i++) {
    g.beginPath();
    g.moveTo(128 + i * 13, 100);
    g.lineTo(128 + i * 12, 250);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(30, 122);
  g.quadraticCurveTo(128, 232, 226, 122);
  g.stroke();
  const map = new THREE.CanvasTexture(c);
  const face = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, transparent: true, depthWrite: false }));
  face.scale.setScalar(0.85);
  const root = new THREE.Group();
  face.position.y = 1.75;
  // a darker dark, where a body might be
  const b = document.createElement("canvas");
  b.width = b.height = 128;
  const q = b.getContext("2d");
  const grad = q.createRadialGradient(64, 64, 5, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,.95)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  q.fillStyle = grad;
  q.fillRect(0, 0, 128, 128);
  const smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(b), transparent: true, depthWrite: false, fog: false }));
  smoke.scale.set(2, 3, 1);
  smoke.position.y = 1.3;
  smoke.renderOrder = 1;
  face.renderOrder = 2;
  root.add(smoke, face);
  return {
    root,
    face,
    pose(dt, t, { lit = 0, speed }) {
      const j = 0.012 + lit * 0.1;
      face.position.set((Math.random() - 0.5) * j, 1.75 + Math.sin(t * 1.3) * 0.05 + (Math.random() - 0.5) * j, 0);
      face.material.opacity = (0.75 + Math.sin(t * 9) * 0.1) * (1 - lit * 0.8);
      face.scale.setScalar(0.8 + Math.min(0.15, speed * 0.05) + lit * 0.25);
      smoke.material.opacity = 1 - lit * 0.8;
    },
  };
}
