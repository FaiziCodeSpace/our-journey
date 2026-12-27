import { CELL, distances, neighbours } from "./maze";

/** Walking and hunting, with no graphics, so the tests can play it too. */
export const T = { WALK: 2.7, RUN: 4.8, RADIUS: 0.3, STAMINA: 5.5, REACH: 1.05, WALL: 0.1, RUN_NOISE: 15, WALK_NOISE: 2.6, FOV: 0.6 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const makePlayer = (m, side) => {
  const c = m.centre(m.start);
  return { x: c.x + side * 0.5, z: c.z + 0.2, vx: 0, vz: 0, yaw: Math.PI, speed: 0, stamina: T.STAMINA, tired: false, running: false, stride: 0 };
};

/** Keeps a circle out of the walls. Only the walls around its own cell can matter. */
export function collide(m, o, r) {
  const cx = Math.floor(o.x / CELL);
  const cy = Math.floor(o.z / CELL);
  const pad = T.WALL + r;
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      if (!m.wall(x, y, dx, dy)) continue;
      // the wall as a line, then push away from the nearest point on it
      const ax = (x + (dx > 0 ? 1 : 0)) * CELL;
      const az = (y + (dy > 0 ? 1 : 0)) * CELL;
      const px = clamp(o.x, ax, dx ? ax : ax + CELL);
      const pz = clamp(o.z, az, dx ? az + CELL : az);
      const ex = o.x - px;
      const ez = o.z - pz;
      const d = Math.hypot(ex, ez);
      if (d >= pad || d < 1e-6) continue;
      o.x = px + (ex / d) * pad;
      o.z = pz + (ez / d) * pad;
    }
  }
  for (const p of m.props) {
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d < p.r + r && d > 1e-6) {
      o.x = p.x + ((o.x - p.x) / d) * (p.r + r);
      o.z = p.z + ((o.z - p.z) / d) * (p.r + r);
    }
  }
}

/** input: { x, z } in the world, no longer than 1, and run. */
export function stepPlayer(p, input, m, dt, noise) {
  const mag = Math.min(1, Math.hypot(input.x, input.z));
  if (p.stamina <= 0) p.tired = true;
  if (p.stamina > 1.6) p.tired = false;
  p.running = !!input.run && mag > 0.5 && !p.tired;
  if (m.goal !== "run") p.stamina = clamp(p.stamina + (p.running ? -dt : dt * (mag > 0.1 ? 0.7 : 1.2)), 0, T.STAMINA);
  const v = p.running ? T.RUN : T.WALK;
  p.vx = damp(p.vx, input.x * v, 12, dt);
  p.vz = damp(p.vz, input.z * v, 12, dt);
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  collide(m, p, T.RADIUS);
  p.speed = Math.hypot(p.vx, p.vz);
  p.stride += p.speed * dt;
  if (p.stride > (p.running ? 1.9 : 1.45)) {
    p.stride = 0;
    noise(p.running ? T.RUN_NOISE : T.WALK_NOISE, p.running ? "run" : "step");
  }
}

/** Can you draw a straight line between two points without touching a wall? */
export function sees(m, a, b, max = 40) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d > max) return false;
  let x = Math.floor(a.x / CELL);
  let y = Math.floor(a.z / CELL);
  const ex = Math.floor(b.x / CELL);
  const ey = Math.floor(b.z / CELL);
  const sx = dx > 0 ? 1 : -1;
  const sy = dz > 0 ? 1 : -1;
  let tx = dx ? ((x + (sx > 0 ? 1 : 0)) * CELL - a.x) / dx : Infinity;
  let ty = dz ? ((y + (sy > 0 ? 1 : 0)) * CELL - a.z) / dz : Infinity;
  for (let k = 0; k < 60 && (x !== ex || y !== ey); k++) {
    if (tx < ty) {
      if (m.wall(x, y, sx, 0)) return false;
      x += sx;
      tx += Math.abs(CELL / dx);
    } else {
      if (m.wall(x, y, 0, sy)) return false;
      y += sy;
      ty += Math.abs(CELL / dz);
    }
  }
  return true;
}

/** Is `o` on this player's screen? `half` is the cosine of half their view. */
export function watching(m, p, o, half = T.FOV) {
  const dx = o.x - p.x;
  const dz = o.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  if ((-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < half) return false;
  // any edge of it showing counts
  return [0, 0.3, -0.3].some((s) => sees(m, p, { x: o.x + (dz / d) * s, z: o.z - (dx / d) * s }, 26));
}

export function makeFoes(m) {
  const from = distances(m, m.start);
  const far = [...from.keys()].filter((c) => c !== m.exit).sort((a, b) => from[b] - from[a]);
  return m.foes.map((f, i) => {
    const c = m.centre(f.kind === "chase" ? m.start : far[Math.floor(far.length * (0.12 + i * 0.2))]);
    return { ...f, i, x: c.x, z: f.kind === "chase" ? -6 : c.z, yaw: 0, speed: 0, top: f.speed, rest: { stare: 14 + i * 12, grin: 6 + i * 8 }[f.kind] || 0, state: f.kind === "chase" ? "wait" : "roam", t: 0, goal: -1, lit: 0, seen: false };
  });
}

function walk(m, f, goal, speed, dt) {
  const c = m.cellAt(f.x, f.z);
  const g = m.cellAt(goal.x, goal.z);
  let to = goal;
  if (c !== g && !(near(f, goal) < 9 && sees(m, f, goal) && clearWay(m, f, goal))) {
    if (f.mapFor !== g) {
      f.map = distances(m, g);
      f.mapFor = g;
    }
    const n = neighbours(m, c).sort((a, b) => f.map[a] - f.map[b])[0];
    to = n == null ? goal : m.centre(n);
    // don't stop in the middle of every room on the way
    const nn = n == null ? null : neighbours(m, n).sort((a, b) => f.map[a] - f.map[b])[0];
    if (nn != null && f.map[nn] < f.map[n] && clearWay(m, f, m.centre(nn))) to = m.centre(nn);
  }
  const d = near(f, to);
  f.speed = damp(f.speed, speed, 6, dt);
  if (d > 0.02) {
    const s = Math.min(d, f.speed * dt);
    f.x += ((to.x - f.x) / d) * s;
    f.z += ((to.z - f.z) / d) * s;
    const want = Math.atan2(to.x - f.x, to.z - f.z);
    if (d > 0.15) f.yaw += Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)) * (1 - Math.exp(-9 * dt));
  }
  if (f.kind !== "grin") collide(m, f, 0.34);
}
/** Wide enough to walk, not just to see. */
function clearWay(m, a, b) {
  const d = near(a, b) || 1;
  const nx = ((b.z - a.z) / d) * 0.5;
  const nz = (-(b.x - a.x) / d) * 0.5;
  return sees(m, { x: a.x + nx, z: a.z + nz }, { x: b.x + nx, z: b.z + nz }) && sees(m, { x: a.x - nx, z: a.z - nz }, { x: b.x - nx, z: b.z - nz });
}

/** Somewhere well away from everyone. */
export function vanish(m, f, players, rnd = Math.random) {
  const maps = players.map((p) => distances(m, m.cellAt(p.x, p.z)));
  const cells = [...Array(m.n).keys()].sort((a, b) => Math.min(...maps.map((q) => q[b])) - Math.min(...maps.map((q) => q[a])));
  const c = m.centre(cells[Math.floor(rnd() * cells.length * 0.25)]);
  Object.assign(f, { x: c.x, z: c.z, state: "roam", t: 0, goal: -1, lit: 0, speed: 0, mapFor: -1 });
}

/** Something loud happened here. Only the blind one cares. */
export function hear(m, foes, x, z, loud) {
  for (const f of foes) {
    if (f.kind !== "ears" || f.state === "feed") continue;
    // sound goes round corners, so measure along the corridors
    const d = Math.min(distances(m, m.cellAt(x, z))[m.cellAt(f.x, f.z)] * CELL * 0.72, Math.hypot(x - f.x, z - f.z) * 1.7);
    if (d > loud) continue;
    if (f.state !== "hunt") f.t = 0;
    f.state = "hunt";
    f.to = { x, z };
  }
}

/** players: [{ x, z, yaw, alive, torch }]. Runs on one phone, the other is told. */
export function stepFoes(foes, players, m, dt, rnd = Math.random) {
  const alive = players.filter((p) => p.alive);
  for (const f of foes) {
    f.t += dt;
    if (f.state === "feed") {
      f.speed = 0;
      if (f.t > 2.2) {
        if (f.kind === "chase") f.state = "hunt";
        else vanish(m, f, players, rnd);
      }
      continue;
    }
    if (!alive.length) {
      f.speed = 0;
      continue;
    }
    const prey = [...alive].sort((a, b) => near(a, f) - near(b, f))[0];
    const roam = (speed) => {
      if (f.goal < 0 || near(f, m.centre(f.goal)) < 0.8) {
        // drifts towards you more often than away
        const d = distances(m, m.cellAt(prey.x, prey.z));
        const options = [...d.keys()].filter((c) => d[c] > 1 && d[c] < 8);
        f.goal = options[Math.floor(rnd() * options.length)] ?? m.start;
      }
      walk(m, f, m.centre(f.goal), speed, dt);
    };

    if (f.kind === "stare") {
      f.rest = Math.max(0, (f.rest ?? 12) - dt); // it lets you settle in first
      if (f.rest > 0) {
        f.speed = 0;
        f.state = "gone";
        f.seen = false;
        continue;
      }
      f.seen = alive.some((p) => watching(m, p, f));
      f.stared = f.seen ? (f.stared || 0) + dt : Math.max(0, (f.stared || 0) - dt * 0.5);
      if (f.stared > 7) {
        // hold its gaze long enough and it's gone when the lights come back
        vanish(m, f, players, rnd);
        Object.assign(f, { state: "gone", rest: 5 + rnd() * 5, stared: 0, seen: false });
        continue;
      }
      if (f.seen) {
        f.speed = 0;
        f.state = "still";
        continue;
      }
      // Quick when it's far, slower for the last few steps, so you get to turn round.
      f.state = "stalk";
      const d = near(f, prey);
      walk(m, f, prey, d > 12 ? f.top * 1.15 : d > 4 ? f.top : f.top * 0.72, dt);
    } else if (f.kind === "ears") {
      if (f.state === "hunt") {
        walk(m, f, f.to, f.top, dt);
        if (near(f, f.to) < 0.9 || f.t > 9) {
          f.state = "sniff";
          f.t = 0;
        }
      } else if (f.state === "sniff") {
        f.speed = damp(f.speed, 0, 6, dt);
        f.yaw += Math.sin(f.t * 2.3) * 1.6 * dt;
        if (f.t > 3) {
          f.state = "roam";
          f.goal = -1;
        }
      } else roam(1.5);
    } else if (f.kind === "grin") {
      const lit = alive.some((p) => p.torch && near(p, f) < 11 && watching(m, p, f, 0.9));
      f.lit = clamp(f.lit + (lit ? dt : -dt * 0.6), 0, 1);
      if (f.lit >= 0.95) {
        f.state = "gone";
        vanish(m, f, players, rnd);
        f.rest = 5 + rnd() * 5;
      }
      f.rest = Math.max(0, (f.rest || 0) - dt);
      if (f.rest > 0) f.speed = 0;
      else walk(m, f, prey, lit ? 0.25 : f.top, dt);
      f.state = f.rest > 0 ? "gone" : lit ? "still" : "stalk";
    } else if (f.kind === "chase") {
      if (f.state === "wait") {
        f.z = -6;
        if (Math.max(...alive.map((p) => p.z)) > CELL * 2.6) {
          f.state = "hunt";
          f.t = 0;
          const c = m.centre(m.start);
          f.x = c.x;
          f.z = c.z;
        }
        continue;
      }
      const last = [...alive].sort((a, b) => m.toExit[m.cellAt(b.x, b.z)] - m.toExit[m.cellAt(a.x, a.z)])[0];
      const d = near(f, last);
      walk(m, f, last, f.t < 1.2 ? 0.5 : d > 13 ? f.top * 1.5 : d > 6 ? f.top : f.top * 0.86, dt);
    }
  }
}

/** Each phone decides for its own player. */
export function caughtBy(foes, p) {
  return foes.find((f) => {
    if (["feed", "wait", "gone"].includes(f.state) || (f.kind === "stare" && f.seen) || (f.rest || 0) > 0) return false;
    if (f.kind === "ears" && f.state === "roam") return near(f, p) < 0.6; // bumping into it is enough
    return near(f, p) < (f.kind === "chase" ? 1.25 : T.REACH);
  });
}
