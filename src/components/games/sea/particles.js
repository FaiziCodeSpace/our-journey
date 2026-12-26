import * as THREE from "three";

const MAX = 420;
const R = Math.random;
const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/**
 * Chunky cartoon puffs: fire, smoke, foam and debris are all little round
 * lumps that swell and shrink away. Two draw calls however many there are.
 */
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = { glow: [], solid: [] };
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const make = (mat) => {
      const m = new THREE.InstancedMesh(geo, mat, MAX);
      m.setColorAt(0, tint.set("#fff"));
      m.count = 0;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    this.mesh = {
      glow: make(new THREE.MeshBasicMaterial({ toneMapped: false })),
      solid: make(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, emissive: "#ffffff", emissiveIntensity: 0.12 })),
    };
    this.rings = [];
    this.columns = [];
    this.ringGeo = new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
    // a crown of water: wide lip, narrow waist
    this.columnGeo = new THREE.LatheGeometry([[0.5, 0], [0.3, 0.25], [0.24, 0.6], [0.34, 0.9], [0.2, 0.96], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  }

  puff(kind, o) {
    const list = this.items[kind];
    if (list.length >= MAX) list.shift();
    list.push({ age: 0, life: 1, vx: 0, vy: 0, vz: 0, g: 0, drag: 1, r: 0.2, spin: R() * 6, sea: false, ...o, c0: new THREE.Color(o.c0), c1: new THREE.Color(o.c1 || o.c0) });
  }

  ring(p, { size = 2, life = 0.9, color = "#ffffff", alpha = 0.9, delay = 0 } = {}) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(p.x, 0.24, p.z);
    this.scene.add(m);
    this.rings.push({ m, age: -delay, life, size, alpha });
  }

  splash(p, k = 1) {
    const m = new THREE.Mesh(this.columnGeo, new THREE.MeshStandardMaterial({ color: "#E9FAFF", transparent: true, opacity: 0.92, flatShading: true, roughness: 0.4, emissive: "#9fdcf0", emissiveIntensity: 0.35, side: THREE.DoubleSide }));
    m.position.set(p.x, 0.05, p.z);
    m.scale.setScalar(0.001);
    this.scene.add(m);
    this.columns.push({ m, age: 0, life: 0.85, h: 2.5 * k });
    for (let i = 0; i < 3; i++) this.ring(p, { size: 1.1 + i * 0.75, life: 1 + i * 0.35, delay: i * 0.13, alpha: 0.85 - i * 0.2 });
    for (let i = 0; i < 46 * k; i++) {
      const a = R() * 6.283;
      const s = 0.4 + R() * 1.9;
      this.puff("solid", { x: p.x + Math.cos(a) * 0.15, y: 0.25, z: p.z + Math.sin(a) * 0.15, vx: Math.cos(a) * s, vy: 2.4 + R() * 4 * (1.3 - s / 2.6), vz: Math.sin(a) * s, g: 9.5, drag: 0.3, life: 0.75 + R() * 0.55, r: 0.05 + R() * 0.1, c0: "#FFFFFF", c1: "#BDEBF7", sea: true });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      this.puff("solid", { x: p.x + Math.cos(a) * 0.35, y: 0.22, z: p.z + Math.sin(a) * 0.35, vx: Math.cos(a) * 0.55, vz: Math.sin(a) * 0.55, life: 1.1 + R() * 0.5, r: 0.17, c0: "#FFFFFF" });
    }
  }

  explosion(p, k = 1) {
    this.puff("glow", { x: p.x, y: 0.6, z: p.z, life: 0.16, r: 1.25 * k, c0: "#FFFFFF", c1: "#FFF3B8" });
    this.ring(p, { size: 2.6 * k, life: 0.45, color: "#FFE9A8" });
    this.ring(p, { size: 3.4 * k, life: 1.1, delay: 0.08, alpha: 0.5 });
    for (let i = 0; i < 20 * k; i++) {
      const a = R() * 6.283;
      const s = R() * 2.3;
      this.puff("glow", { x: p.x, y: 0.4, z: p.z, vx: Math.cos(a) * s, vy: 0.8 + R() * 3, vz: Math.sin(a) * s, drag: 3, life: 0.35 + R() * 0.45, r: (0.2 + R() * 0.32) * k, c0: R() < 0.5 ? "#FFE45C" : "#FFA82E", c1: "#E8391D" });
    }
    for (let i = 0; i < 13 * k; i++) {
      const a = R() * 6.283;
      const s = R();
      this.puff("solid", { x: p.x + Math.cos(a) * s * 0.4, y: 0.6, z: p.z + Math.sin(a) * s * 0.4, vx: Math.cos(a) * s * 0.8, vy: 1.3 + R() * 1.5, vz: Math.sin(a) * s * 0.8 - 0.2, drag: 1.1, life: 1.2 + R() * 1.1, r: (0.22 + R() * 0.24) * k, c0: "#5B5560", c1: "#A39DA6" });
    }
    for (let i = 0; i < 14 * k; i++) {
      const a = R() * 6.283;
      const s = 1.5 + R() * 2.8;
      this.puff("solid", { x: p.x, y: 0.4, z: p.z, vx: Math.cos(a) * s, vy: 3 + R() * 3.5, vz: Math.sin(a) * s, g: 10, drag: 0.2, life: 1.1, r: 0.05 + R() * 0.06, c0: "#FF9A3C", c1: "#3b2c2a", sea: true });
    }
  }

  flame(x, y, z, dt) {
    if (R() < dt * 13) this.puff("glow", { x: x + (R() - 0.5) * 0.24, y, z: z + (R() - 0.5) * 0.24, vy: 0.9 + R() * 0.7, life: 0.45, r: 0.13 + R() * 0.07, c0: "#FFE45C", c1: "#F0541E" });
    if (R() < dt * 3) this.puff("solid", { x, y: y + 0.35, z, vx: 0.18, vy: 0.85, life: 1.5, r: 0.13, c0: "#5B5560", c1: "#A39DA6" });
  }

  trail(p, k = 1) {
    this.puff("glow", { x: p.x, y: p.y, z: p.z, life: 0.16, r: 0.12 * k, c0: "#FFE45C", c1: "#FF7A2E" });
    this.puff("solid", { x: p.x, y: p.y, z: p.z, vx: R() * 0.3 - 0.15, vy: 0.1, vz: R() * 0.3 - 0.15, life: 0.75, r: 0.13 * k, c0: "#FFFFFF", c1: "#D3D9E0" });
  }

  update(dt) {
    for (const kind of ["glow", "solid"]) {
      const mesh = this.mesh[kind];
      const list = (this.items[kind] = this.items[kind].filter((p) => (p.age += dt) < p.life && !(p.sea && p.vy < 0 && p.y < 0.15)));
      list.forEach((p, i) => {
        const k = p.age / p.life;
        const d = Math.exp(-p.drag * dt);
        p.vx *= d;
        p.vz *= d;
        p.vy = p.vy * d - p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.spin, p.spin + p.age * 2, 0);
        dummy.scale.setScalar(Math.max(0.001, p.r * Math.min(1, 0.35 + k * 7) * (1 - k * k * k)));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, tint.copy(p.c0).lerp(p.c1, k));
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      const k = Math.max(0, r.age / r.life);
      r.m.scale.setScalar(0.05 + r.size * (1 - (1 - Math.min(1, k)) ** 3));
      r.m.material.opacity = r.age < 0 ? 0 : r.alpha * (1 - k) ** 1.5 || 0;
      if (k < 1) return true;
      this.scene.remove(r.m);
      r.m.material.dispose();
      return false;
    });
    this.columns = this.columns.filter((c) => {
      const k = (c.age += dt) / c.life;
      const up = k < 0.28 ? 1 - (1 - k / 0.28) ** 3 : 1 - ((k - 0.28) / 0.72) ** 2; // shoots up, then falls back
      c.m.scale.set(0.75 + k * 0.7, Math.max(0.001, c.h * up), 0.75 + k * 0.7);
      c.m.material.opacity = 0.92 * (1 - Math.max(0, k - 0.6) / 0.4);
      if (k < 1) return true;
      this.scene.remove(c.m);
      c.m.material.dispose();
      return false;
    });
  }
}
