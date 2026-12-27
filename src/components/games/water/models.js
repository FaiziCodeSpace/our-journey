import * as THREE from "three";
import * as Listener from "./listenerMesh";

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
};
const joint = (parent, x, y, z) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
/** A limb: a tapered capsule hanging down from its joint. */
const limb = (len, r1, r2, m) => {
  const pts = Array.from({ length: 9 }, (_, i) => {
    const k = i / 8;
    const bulge = 1 + Math.sin(k * Math.PI) * 0.12;
    return new THREE.Vector2(Math.max(0.001, i === 0 || i === 8 ? 0.001 : (r1 + (r2 - r1) * k) * bulge), -k * len);
  });
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 9), m);
};

/* ------------------------------------------------------------- the two of you */
export function makePerson(who) {
  const root = new THREE.Group();
  const body = joint(root, 0, 0, 0);
  const cloth = mat(who === "her" ? "#F582AE" : "#5B9BF3", { emissive: who === "her" ? "#5a1c35" : "#16325c", emissiveIntensity: 0.55 });
  const skin = mat("#FFDCC2", { emissive: "#5b3a28", emissiveIntensity: 0.4 });
  const hair = mat(who === "her" ? "#5A3438" : "#453232", { emissive: "#1c0f10", emissiveIntensity: 0.6 });
  const dark = mat("#2b1a1e", { roughness: 0.25 });

  body.add(mesh(who === "her" ? new THREE.CylinderGeometry(0.11, 0.24, 0.42, 14) : new THREE.CapsuleGeometry(0.16, 0.2, 6, 14), cloth, 0, 0.42));
  const legs = [-1, 1].map((s) => {
    const j = joint(body, s * 0.085, 0.26, 0);
    j.add(mesh(new THREE.CapsuleGeometry(0.055, 0.14, 4, 8), dark, 0, -0.12));
    return j;
  });
  const arms = [-1, 1].map((s) => {
    const j = joint(body, s * 0.17, 0.56, 0);
    j.add(mesh(new THREE.CapsuleGeometry(0.048, 0.17, 4, 8), cloth, 0, -0.11), mesh(new THREE.SphereGeometry(0.052, 8, 6), skin, 0, -0.23));
    j.rotation.z = s * 0.22;
    return j;
  });
  const head = joint(body, 0, 0.62, 0);
  head.add(mesh(new THREE.SphereGeometry(0.27, 22, 18), skin, 0, 0.22));
  const cap = mesh(new THREE.SphereGeometry(0.292, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.235, -0.02);
  cap.rotation.x = -0.42;
  head.add(cap);
  if (who === "her") {
    const back = mesh(new THREE.SphereGeometry(0.27, 16, 14), hair, 0, 0.1, -0.09);
    back.scale.set(1.04, 1.25, 0.72);
    head.add(back);
    for (const s of [-1, 1]) {
      const lock = mesh(new THREE.CapsuleGeometry(0.06, 0.26, 4, 8), hair, s * 0.235, 0.03, 0.05);
      const bow = mesh(new THREE.ConeGeometry(0.075, 0.12, 8), mat("#FF6F9C", { emissive: "#7a2242", emissiveIntensity: 0.6 }), 0.16 + s * 0.055, 0.47, 0.06);
      bow.rotation.z = s * 1.57;
      head.add(lock, bow);
    }
  } else {
    for (const [x, y, z, a] of [[0, 0.52, 0.02, 0.1], [-0.12, 0.49, 0.06, 0.5], [0.12, 0.49, 0.06, -0.5], [0.04, 0.5, -0.1, -0.1]]) {
      const tuft = mesh(new THREE.ConeGeometry(0.085, 0.17, 7), hair, x, y, z);
      tuft.rotation.set(0.5, 0, a);
      head.add(tuft);
    }
  }
  for (const s of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.04, 10, 8), dark, s * 0.1, 0.2, 0.245);
    eye.scale.set(0.85, 1.2, 0.5);
    const cheek = mesh(new THREE.SphereGeometry(0.035, 8, 6), mat("#FF9DA9"), s * 0.165, 0.135, 0.208);
    cheek.scale.set(1.2, 0.7, 0.4);
    head.add(eye, cheek);
  }
  root.traverse((o) => (o.frustumCulled = false));

  let phase = 0;
  return {
    root,
    /** s: { speed, air, wet, vy } */
    pose(dt, s) {
      phase += dt * (4 + s.speed * 2.4);
      const k = Math.min(1, s.speed / 3);
      const swing = Math.sin(phase) * 0.95 * k;
      const air = s.air ? 1 : 0;
      const to = (o, key, v) => (o.rotation[key] += (v - o.rotation[key]) * (1 - Math.exp(-14 * dt)));
      to(legs[0], "x", air ? 0.7 : swing);
      to(legs[1], "x", air ? -0.5 : -swing);
      to(arms[0], "x", air ? -2.4 : s.wet ? -1.2 : -swing);
      to(arms[1], "x", air ? -2.4 : s.wet ? -1.2 : swing);
      to(body, "x", k * 0.16);
      body.position.y = Math.abs(Math.sin(phase)) * 0.05 * k + Math.sin(phase * 0.25) * 0.008;
      head.rotation.z = Math.sin(phase * 0.5) * 0.05;
    },
  };
}

/* ------------------------------------------------------------- the Listener */
/** Unpacks a sculpted body once; every copy of that monster shares it. */
const unpacked = new WeakMap();
export function sculpt(mesh) {
  if (unpacked.has(mesh)) return unpacked.get(mesh);
  const { DATA, POINTS: n, SCALE, TRIANGLES } = mesh;
  const raw = Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)).buffer;
  const g = new THREE.BufferGeometry();
  const pos = Float32Array.from(new Int16Array(raw, 0, n * 3), (v) => v / SCALE);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(raw, n * 6, n * 3), 3, true));
  const colour = new THREE.Color();
  const col = new Float32Array(n * 3);
  new Uint8Array(raw, n * 9, n * 3).forEach((v, i) => (col[i] = v / 255));
  for (let i = 0; i < n; i++) colour.setRGB(col[i * 3], col[i * 3 + 1], col[i * 3 + 2], THREE.SRGBColorSpace).toArray(col, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(raw, n * 12, n * 4), 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(raw, n * 16, n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw, n * 20, TRIANGLES * 3), 1));
  unpacked.set(mesh, g);
  return g;
}

/** A sculpted body on its skeleton. Returns its bones by name. */
export function rig(mesh, geometry, material) {
  const root = new THREE.Group();
  const bone = {};
  const bones = mesh.RIG.map(([name, parent, x, y, z, rz]) => {
    const b = (bone[name] = new THREE.Bone());
    b.position.set(x, y, z);
    b.rotation.z = rz;
    if (parent) bone[parent].add(b);
    return b;
  });
  const skin = new THREE.SkinnedMesh(geometry, material);
  skin.add(bones[0]);
  root.add(skin);
  root.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(bones));
  skin.frustumCulled = false;
  const both = (n) => [bone[`${n}L`], bone[`${n}R`]];
  return { root, bone, arms: both("arm"), fores: both("fore"), hands: both("hand"), claws: both("claw"), legs: both("leg"), shins: both("shin"), feet: both("foot") };
}

/** Dead skin, but wherever it's red it's wet. */
function skinMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float gore = smoothstep(.45, .85, (vColor.r - vColor.g) / max(vColor.r, .002)) * smoothstep(.002, .02, vColor.r);
        roughnessFactor = mix(.52, .2, gore);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * .34;`);
  };
  return m;
}

/**
 * Starved and far too tall, soaked in blood that isn't its own. Where eyes
 * should be there are two weeping holes; its ears have grown into torn fins.
 */
export function makeListener() {
  const { root, bone, arms, fores, hands, claws, legs, shins, feet } = rig(Listener, sculpt(Listener), skinMaterial());
  const { hips, spine, chest, neck, head, jaw } = bone;

  let phase = 0;
  let open = 0;
  let reach = 0;
  return {
    root,
    head,
    jaw,
    pose(dt, t, { state, speed }) {
      const angry = ["hunt", "chase", "rouse", "feed"].includes(state);
      phase += dt * (1.2 + speed * 1.75);
      open += ((angry ? 1 : state === "search" ? 0.35 : 0.1) - open) * (1 - Math.exp(-9 * dt));
      reach += ((state === "hunt" || state === "chase" ? 1 : 0) - reach) * (1 - Math.exp(-5 * dt));
      const run = Math.min(1, speed / 3);
      const s = Math.sin(phase);
      const breath = Math.sin(t * 1.9);
      for (const i of [0, 1]) {
        const w = i ? -s : s;
        const side = i ? 1 : -1;
        legs[i].rotation.set(w * 0.75 * run - 0.12, 0, side * 0.05);
        shins[i].rotation.x = Math.max(0, -Math.cos(phase + (i ? Math.PI : 0))) * 1.2 * run + 0.16;
        feet[i].rotation.x = -0.05 - w * 0.25 * run;
        // one arm always lags a little, as if it had been broken
        arms[i].rotation.set(-reach * (1.4 - w * 0.5) - (1 - reach) * (0.16 + Math.sin(t * 0.8 + i * 2) * 0.05), 0, side * (0.1 + reach * 0.2 + (1 - reach) * i * 0.05));
        fores[i].rotation.x = -(0.24 + i * 0.12 + reach * (0.4 + Math.max(0, -w) * 0.7));
        hands[i].rotation.x = -reach * 0.35 + Math.sin(t * 2.3 + i * 2) * 0.1;
        claws[i].rotation.x = -0.5 + reach * 0.75 + Math.sin(t * 3.1 + i) * 0.12;
      }
      spine.rotation.x = 0.17 + reach * 0.42 + breath * 0.012;
      chest.rotation.x = 0.16 + breath * 0.02;
      chest.rotation.z = Math.sin(phase * 0.5) * 0.08 * run + 0.04;
      neck.rotation.x = 0.22 - reach * 0.1;
      hips.position.y = 1.18 + Math.abs(Math.cos(phase)) * 0.06 * run;
      // the head moves wrongly: still, then a sudden snap
      const snap = Math.floor(t * (state === "search" ? 2.4 : 0.9));
      const r = (n) => Math.sin(snap * 91.7 + n * 13.1);
      const ease = 1 - Math.exp(-24 * dt);
      head.rotation.z += (r(1) * (state === "search" ? 0.7 : 0.32) - head.rotation.z) * ease;
      head.rotation.y += (r(2) * (state === "search" ? 0.8 : 0.2) * (1 - reach) - head.rotation.y) * ease;
      head.rotation.x += (-0.5 - reach * 0.32 + (angry ? Math.sin(t * 47) * 0.03 : 0) - head.rotation.x) * ease;
      jaw.rotation.x = -0.3 + open * 0.62 + (angry ? Math.sin(t * 39) * 0.035 : 0);
    },
  };
}
