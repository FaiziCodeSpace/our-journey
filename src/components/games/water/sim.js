/**
 * Movement, blocks and the hunter, with no graphics in it, so the same code
 * runs in the game and in the tests. Distances are metres, times seconds.
 */
export const T = {
  RADIUS: 0.28, RUN: 5.2, SNEAK: 2.1, WADE: 2.4, GRAVITY: 22, JUMP: 7.6, CLIMB_JUMP: 8.6,
  BED: -0.95, // where your feet are when standing in the water
  COYOTE: 0.13, // still allowed to jump this long after walking off an edge
  BUFFER: 0.15, // a jump pressed this early still counts on landing
  REACH: 1.25,
  GRAB: 1.6, // last hall: long arms, up over the edge of a block
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/* ---------------------------------------------------------------- blocks */
export const makeBlocks = (level) =>
  level.blocks.map((b, i) => ({ ...b, i, cx: b.x, cz: b.z, dx: 0, dz: 0, y: b.kind === "bridge" ? -1.6 : 0, lift: 0, open: false, timer: 0, gone: false, shake: 0 }));

/** t is shared by both phones, so sliding blocks are in the same place on each. */
export function stepBlocks(blocks, t, dt, standing) {
  const held = new Set(blocks.filter((b) => b.kind === "plate" && standing.has(b.i)).map((b) => b.group));
  for (const b of blocks) {
    const used = standing.has(b.i);
    if (b.kind === "gate") {
      // opens for good once every button of its group is held at the same moment
      const all = blocks.every((k) => k.kind !== "plate" || k.group !== b.group || standing.has(k.i));
      b.timer = all ? b.timer + dt : 0;
      if (b.timer > 0.35) b.open = true;
      if (b.open) b.lift = Math.min(1, b.lift + dt * 0.55);
      continue;
    }
    if (b.kind === "move") {
      const s = Math.sin((t / b.per + (b.ph || 0)) * Math.PI * 2) * b.amp;
      const nx = b.x + (b.ax === "x" ? s : 0);
      const nz = b.z + (b.ax === "z" ? s : 0);
      b.dx = nx - b.cx;
      b.dz = nz - b.cz;
      b.cx = nx;
      b.cz = nz;
    } else if (b.kind === "sink") {
      b.timer = used ? b.timer + dt : 0;
      // a moment of grace, then down; slow to come back up
      b.y = used ? Math.max(-1, b.y - (b.timer > 0.35 ? 0.62 : 0.12) * dt) : Math.min(0, b.y + 0.5 * dt);
    } else if (b.kind === "crumble") {
      if (b.timer === 0 && used) b.timer = 0.0001;
      if (b.timer > 0) b.timer += dt;
      b.shake = b.timer > 0 && b.timer < 1.05 ? b.timer / 1.05 : 0;
      b.gone = b.timer >= 1.05;
      b.y = b.gone ? Math.max(-3, b.y - 7 * dt) : Math.min(0, b.y + 2.4 * dt);
      if (b.timer > 5) b.timer = 0;
    } else if (b.kind === "bridge") {
      b.timer = held.has(b.group) ? 1.3 : Math.max(0, b.timer - dt);
      b.y = b.timer > 0 ? Math.min(0, b.y + 3.2 * dt) : Math.max(-1.6, b.y - 1.6 * dt);
    } else if (b.kind === "plate") b.y = damp(b.y, used ? -0.1 : 0, 12, dt);
  }
}
const topOf = (b) => b.top + b.y;
const over = (b, x, z, pad = 0) => Math.abs(x - b.cx) <= b.w / 2 + pad && Math.abs(z - b.cz) <= b.d / 2 + pad;

/** Highest block under a point that isn't above `y`. */
export function blockUnder(blocks, x, z, y, pad = 0) {
  let best = null;
  for (const b of blocks) if (!b.gone && b.kind !== "gate" && over(b, x, z, pad) && topOf(b) <= y + 0.001 && topOf(b) > -0.35 && (!best || topOf(b) > topOf(best))) best = b;
  return best;
}

/** Moves a circle out of a box it has got into. Returns true if it was inside. */
function outOfBox(o, r, x, z, w, d) {
  const nx = clamp(o.x, x - w / 2, x + w / 2);
  const nz = clamp(o.z, z - d / 2, z + d / 2);
  const dx = o.x - nx;
  const dz = o.z - nz;
  const k = Math.hypot(dx, dz);
  if (k >= r) return false;
  if (k > 1e-5) {
    o.x = nx + (dx / k) * r;
    o.z = nz + (dz / k) * r;
  } else {
    // right inside: leave by the nearest side
    const ex = w / 2 + r - Math.abs(o.x - x);
    const ez = d / 2 + r - Math.abs(o.z - z);
    if (ex < ez) o.x += o.x < x ? -ex : ex;
    else o.z += o.z < z ? -ez : ez;
  }
  return true;
}
function pushOut(p, blocks, level) {
  for (const b of blocks) {
    if (b.kind === "gate") {
      if (b.lift < 0.55 && Math.abs(p.z - b.z) < 0.35) p.z = b.z + (p.z >= b.z ? 0.35 : -0.35);
    } else if (p.on < 0 && !b.gone && topOf(b) > 0.05 && p.y < topOf(b) - 0.45) outOfBox(p, T.RADIUS * 0.9, b.cx, b.cz, b.w, b.d); // in the water, blocks are walls
  }
  for (const q of level.poles) outOfBox(p, T.RADIUS * 0.8, q.x, q.z, q.r * 1.5, q.r * 1.5);
}

/* ---------------------------------------------------------------- player */
export const makePlayer = (side = 0) => ({ x: side, y: 0.42, z: 0.8, vx: 0, vy: 0, vz: 0, yaw: Math.PI, on: 0, wet: false, coyote: 0, buffer: 0, slosh: 0, step: 0, safe: 0, speed: 0 });

/** The only things it can hear. Your feet, your jumps and your landings on stone never count. */
export const HEARS = new Set(["splash", "wade", "clack"]);

/**
 * input: { x, z } a world direction no longer than 1, { jump } pressed this frame.
 * noise(loudness, kind): how many metres away it carries.
 */
export function stepPlayer(p, input, blocks, level, dt, noise) {
  const mag = Math.min(1, Math.hypot(input.x, input.z));
  const quiet = mag < 0.55 || input.sneak;
  const top = p.wet ? T.WADE : quiet ? T.SNEAK : T.RUN;
  const want = mag > 0.08 ? top * (quiet || p.wet ? 1 : 1) : 0;
  const ux = mag ? input.x / Math.hypot(input.x, input.z) : 0;
  const uz = mag ? input.z / Math.hypot(input.x, input.z) : 0;
  const grip = p.on >= 0 ? 16 : p.wet ? 7 : 6.5; // a little floaty in the air
  p.vx = damp(p.vx, ux * want, grip, dt);
  p.vz = damp(p.vz, uz * want, grip, dt);
  if (want) {
    const goal = Math.atan2(ux, uz);
    p.yaw += Math.atan2(Math.sin(goal - p.yaw), Math.cos(goal - p.yaw)) * (1 - Math.exp(-14 * dt));
  }

  // carried by a sliding block
  const riding = p.on >= 0 ? blocks[p.on] : null;
  if (riding) {
    p.x += riding.dx;
    p.z += riding.dz;
  }
  p.x = clamp(p.x + p.vx * dt, -level.hall + 0.5, level.hall - 0.5);
  p.z = clamp(p.z + p.vz * dt, level.end - 2.8, 2.3);

  pushOut(p, blocks, level);
  p.coyote = p.on >= 0 ? T.COYOTE : Math.max(0, p.coyote - dt);
  p.buffer = input.jump ? T.BUFFER : Math.max(0, p.buffer - dt);
  const standingInWater = p.wet && p.y <= T.BED + 0.02;
  if (p.buffer > 0 && (p.coyote > 0 || standingInWater)) {
    p.vy = standingInWater ? T.CLIMB_JUMP : T.JUMP;
    p.on = -1;
    p.coyote = p.buffer = 0;
    p.jumped = true;
    if (!standingInWater) noise(2.5, "jump");
  }

  const was = p.y;
  p.vy -= T.GRAVITY * dt;
  p.y += p.vy * dt;

  // landing, with a forgiving edge: a toe on the block counts
  let ground = null;
  if (p.vy <= 0) {
    const reach = p.on >= 0 ? 0.32 : 0.12;
    ground = blockUnder(blocks, p.x, p.z, Math.max(was, p.y) + reach, T.RADIUS * 0.85);
    if (ground && p.y > topOf(ground) + 0.001) ground = p.on >= 0 && p.y < topOf(ground) + 0.3 ? ground : null;
    if (!ground && !p.wet && p.y < 0.6) {
      // ledge help: nearly made it and still moving at it
      const near = blocks.find((b) => !b.gone && b.kind !== "gate" && topOf(b) > 0.05 && over(b, p.x, p.z, 0.5) && p.y > topOf(b) - 0.45 && p.y <= topOf(b) && (b.cx - p.x) * p.vx + (b.cz - p.z) * p.vz > 0);
      if (near) ground = near;
    }
  }
  if (ground) {
    const fell = -p.vy;
    if (p.on < 0 && fell > 2) noise(p.wet ? 6 : clamp(fell * 0.62, 2, 6), "land");
    p.y = topOf(ground);
    p.vy = 0;
    p.on = ground.i;
    p.x = clamp(p.x, ground.cx - ground.w / 2 - T.RADIUS * 0.6, ground.cx + ground.w / 2 + T.RADIUS * 0.6);
    p.z = clamp(p.z, ground.cz - ground.d / 2 - T.RADIUS * 0.6, ground.cz + ground.d / 2 + T.RADIUS * 0.6);
    if (ground.kind === "solid") p.safe = ground.i;
  } else p.on = -1;

  // the water
  const wasWet = p.wet;
  // a block has to be properly under, or you properly in, before it counts as touching the water
  p.wet = p.on >= 0 ? topOf(blocks[p.on]) < -0.2 : p.y < -0.24;
  if (p.wet && !wasWet) {
    p.vx *= 0.35;
    p.vz *= 0.35;
    noise(60, "splash");
  }
  if (p.y < T.BED) {
    p.y = T.BED;
    p.vy = 0;
  }
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.wet && p.speed > 0.5) {
    p.slosh -= dt;
    if (p.slosh <= 0) {
      p.slosh = 0.42;
      noise(26, "wade");
    }
  } else if (p.on >= 0 && p.speed > 1) {
    p.step -= dt * p.speed;
    if (p.step <= 0) {
      p.step = 1.7;
      noise(p.speed > 3 ? 3 : 0.8, "step");
    }
  }
}

/* ---------------------------------------------------------------- hunter */
/**
 * drift  -> wanders under the surface, always somewhere near you both
 * rouse  -> heard something: rises and screams (your warning)
 * hunt   -> straight at the sound, as fast as it can
 * search -> stands where the sound was, listening much harder
 * feed   -> has just caught someone
 * chase  -> last level: follows the slower of you, no listening needed
 */
export function makeHunter(level) {
  return { x: level.hall - 1.05, z: level.chase ? 9 : Math.min(-14, level.end * 0.55), y: -2.6, yaw: 0, state: level.chase ? "wait" : "drift", t: 0, tx: 0, tz: 0, goalT: 0, calm: 3, speed: 0 };
}

export function hear(m, level, x, z, loud) {
  if (!(loud > 0) || ["feed", "chase", "wait"].includes(m.state)) return false;
  const d = Math.hypot(x - m.x, z - m.z);
  // while searching it listens harder; just after a catch it is full and slow
  const ears = level.hunter.ears * (m.state === "search" ? 1.5 : 1);
  if (d > loud * ears) return false;
  m.tx = x;
  m.tz = z;
  if (m.state === "drift") {
    m.state = "rouse";
    m.t = 0;
  } else if (m.state === "search") {
    m.state = "hunt";
    m.t = 0;
  }
  return true;
}

/* ---- finding a way round ---- */
const BODY = 0.42; // how close its middle can get to a wall
const CELL = 0.4;
const solidNow = (b) => b.kind !== "gate" && !b.gone && topOf(b) > -0.5;

/** Is there a wall anywhere on the straight line between two points? */
function clearLine(walls, ax, az, bx, bz, pad) {
  const dx = bx - ax;
  const dz = bz - az;
  for (const w of walls) {
    let lo = 0;
    let hi = 1;
    for (const [o, d, c, half] of [[ax, dx, w.x, w.w / 2 + pad], [az, dz, w.z, w.d / 2 + pad]]) {
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(o - c) > half) lo = 2;
        continue;
      }
      const a = (c - half - o) / d;
      const b = (c + half - o) / d;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    }
    if (lo < hi) return false;
  }
  return true;
}
const wallsOf = (blocks, level) => [...blocks.filter(solidNow).map((b) => ({ x: b.cx, z: b.cz, w: b.w, d: b.d })), ...level.poles.map((q) => ({ x: q.x, z: q.z, w: q.r * 2, d: q.r * 2 }))];

/**
 * The next point to walk to on the way to (x, z), going around everything.
 * A flood outwards from the target; then it heads for the furthest point of
 * that route it could walk straight to.
 */
export function route(m, x, z, blocks, level) {
  const walls = wallsOf(blocks, level);
  if (clearLine(walls, m.x, m.z, x, z, BODY - 0.04)) return { x, z };
  const x0 = -level.hall;
  const z0 = Math.max(level.end - 3, Math.min(m.z, z) - 9);
  const nx = Math.ceil((level.hall * 2) / CELL) + 1;
  const nz = Math.ceil((Math.min(9, Math.max(m.z, z) + 9) - z0) / CELL) + 1;
  const dist = new Float32Array(nx * nz).fill(Infinity);
  const X = (i) => x0 + i * CELL;
  const Z = (j) => z0 + j * CELL;
  for (const w of walls) {
    const [a, b] = [Math.ceil((w.x - w.w / 2 - BODY - x0) / CELL), Math.floor((w.x + w.w / 2 + BODY - x0) / CELL)];
    const [c, d] = [Math.ceil((w.z - w.d / 2 - BODY - z0) / CELL), Math.floor((w.z + w.d / 2 + BODY - z0) / CELL)];
    for (let j = Math.max(0, c); j <= Math.min(nz - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(nx - 1, b); i++) dist[j * nx + i] = -1;
  }
  /** Nearest square that isn't inside a wall. */
  const free = (px, pz) => {
    let best = -1;
    let bd = Infinity;
    const ci = Math.round((px - x0) / CELL);
    const cj = Math.round((pz - z0) / CELL);
    for (let j = Math.max(0, cj - 6); j <= Math.min(nz - 1, cj + 6); j++) for (let i = Math.max(0, ci - 6); i <= Math.min(nx - 1, ci + 6); i++) {
      if (dist[j * nx + i] === -1) continue;
      const d = (X(i) - px) ** 2 + (Z(j) - pz) ** 2;
      if (d < bd) {
        bd = d;
        best = j * nx + i;
      }
    }
    return best;
  };
  const goal = free(x, z);
  const start = free(m.x, m.z);
  if (goal < 0 || start < 0) return null;
  dist[goal] = 0;
  let edge = [goal];
  while (edge.length && dist[start] === Infinity) {
    const next = [];
    for (const c of edge) {
      const i = c % nx;
      const j = (c - i) / nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (i + di < 0 || i + di >= nx || j + dj < 0 || j + dj >= nz) continue;
        const n = c + di + dj * nx;
        if (dist[n] !== Infinity || dist[c + di] === -1 || dist[c + dj * nx] === -1) continue;
        dist[n] = dist[c] + 1;
        next.push(n);
      }
    }
    edge = next;
  }
  if (dist[start] === Infinity) return null;
  let c = start;
  let to = { x: X(start % nx), z: Z(Math.floor(start / nx)) };
  for (let k = 0; k < 40 && dist[c] > 0; k++) {
    let best = c;
    let far = Infinity;
    const i = c % nx;
    const j = Math.floor(c / nx);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (i + di < 0 || i + di >= nx || j + dj < 0 || j + dj >= nz) continue;
      const n = c + di + dj * nx;
      if (dist[n] < 0 || dist[n] === Infinity || dist[n] >= dist[c]) continue;
      if (di && dj && (dist[c + di] === -1 || dist[c + dj * nx] === -1)) continue;
      const d = Math.hypot(X(i + di) - x, Z(j + dj) - z) + dist[n] * 9;
      if (d < far) {
        far = d;
        best = n;
      }
    }
    if (best === c) break;
    c = best;
    const p = { x: X(c % nx), z: Z(Math.floor(c / nx)) };
    if (k > 1 && !clearLine(walls, m.x, m.z, p.x, p.z, BODY - 0.05)) break;
    to = p;
  }
  return to;
}

/** Walks towards (x, z) round the blocks. Returns how far away it still is. */
function go(m, x, z, speed, dt, blocks, level) {
  m.think = (m.think || 0) - dt;
  if (m.think <= 0 || !m.way || Math.hypot(m.way.x - m.x, m.way.z - m.z) < 0.15) {
    m.think = 0.22;
    m.way = route(m, x, z, blocks, level) || { x: m.x, z: m.z };
  }
  const dx = m.way.x - m.x;
  const dz = m.way.z - m.z;
  const d = Math.hypot(dx, dz);
  m.speed = damp(m.speed, d < 0.05 ? 0 : speed, 5, dt);
  const s = Math.min(d, m.speed * dt);
  if (d > 1e-4) {
    m.x += (dx / d) * s;
    m.z += (dz / d) * s;
  }
  // it turns to face the way it's going, or its prey once it can't get closer
  const [fx, fz] = d > 0.12 ? [dx, dz] : [x - m.x, z - m.z];
  if (Math.hypot(fx, fz) > 0.1) m.yaw += Math.atan2(Math.sin(Math.atan2(fx, fz) - m.yaw), Math.cos(Math.atan2(fx, fz) - m.yaw)) * (1 - Math.exp(-7 * dt));
  return d < 0.15 ? 0 : Math.hypot(x - m.x, z - m.z);
}

/** players: [{ x, z, alive }]. Only runs on one phone; the other is told. */
export function stepHunter(m, players, blocks, level, dt, rnd = Math.random) {
  const h = level.hunter;
  const alive = players.filter((p) => p.alive);
  m.t += dt;
  m.calm = Math.max(0, m.calm - dt);
  let depth = -1; // feet, standing in the water
  if (m.state === "wait") {
    // last level: let them get a few blocks ahead, then come
    depth = -3;
    m.z = 9;
    if (alive.length && Math.min(...alive.map((p) => p.z)) < -6) {
      m.state = "chase";
      m.t = 0;
      m.z = 5;
      m.x = 0;
    }
  } else if (m.state === "chase") {
    const prey = [...alive].sort((a, b) => b.z - a.z)[0];
    if (prey) {
      const d = Math.hypot(prey.x - m.x, prey.z - m.z);
      // hangs just behind you: quicker when far, never quite as quick as a clean run
      const pace = m.t < 1.4 ? 0.6 : d > 11 ? h.speed * 1.7 : d > 5 ? h.speed : h.speed * 0.78;
      go(m, prey.x, prey.z, pace, dt, blocks, level);
    }
  } else if (m.state === "drift") {
    depth = -2.35;
    m.goalT -= dt;
    if (m.goalT <= 0 && alive.length) {
      const p = alive[Math.floor(rnd() * alive.length)];
      const a = rnd() * Math.PI * 2;
      const r = 8 + rnd() * 6; // near enough to feel, too far to be unfair
      m.gx = clamp(p.x + Math.cos(a) * r, -level.hall + 1, level.hall - 1);
      m.gz = clamp(p.z - Math.abs(Math.sin(a)) * r - 2, level.end - 1, -5);
      m.goalT = 4 + rnd() * 4;
    }
    if (m.gx != null) go(m, m.gx, m.gz, h.drift * 1.6, dt, blocks, level);
  } else if (m.state === "rouse") {
    m.speed = 0;
    depth = -2.35 + Math.min(1, m.t / 0.45) * 1.35;
    m.yaw += Math.atan2(Math.sin(Math.atan2(m.tx - m.x, m.tz - m.z) - m.yaw), Math.cos(Math.atan2(m.tx - m.x, m.tz - m.z) - m.yaw)) * (1 - Math.exp(-9 * dt));
    if (m.t > 0.75) {
      m.state = "hunt";
      m.t = 0;
    }
  } else if (m.state === "hunt") {
    const d = Math.hypot(m.tx - m.x, m.tz - m.z);
    if (go(m, m.tx, m.tz, h.speed * (d > 14 ? 1.45 : d < 4 ? 0.82 : 1), dt, blocks, level) < 0.7 || m.t > 9) {
      m.state = "search";
      m.t = 0;
      m.look = 2.6 + rnd() * 1.8;
    }
  } else if (m.state === "search") {
    m.speed = damp(m.speed, 0, 6, dt);
    m.yaw += Math.sin(m.t * 1.7) * 1.1 * dt;
    if (m.t > m.look) {
      m.state = "drift";
      m.goalT = 0;
      m.calm = 1.5;
    }
  } else if (m.state === "feed") {
    m.speed = 0;
    depth = m.t < 1.4 ? -1 : -3;
    if (m.t > 2.4) {
      if (level.chase) {
        m.state = "chase";
        m.t = 0;
        m.z = Math.min(9, m.z + 9);
      } else {
        m.state = "drift";
        m.calm = 6;
        m.goalT = 0;
      }
    }
  }
  // blocks that move or rise push it aside; it never passes through one
  if (m.state !== "wait") {
    for (let k = 0; k < 2; k++) for (const w of wallsOf(blocks, level)) if (Math.abs(w.z - m.z) < 6) outOfBox(m, BODY - 0.06, w.x, w.z, w.w, w.d);
    m.x = clamp(m.x, -level.hall + 0.3, level.hall - 0.3);
  }
  // it can only get past closed bars by ducking under them
  if (depth > -2 && blocks.some((b) => b.kind === "gate" && b.lift < 0.9 && Math.abs(b.z - m.z) < 0.9)) depth = -2.6;
  m.y = damp(m.y, depth, 7, dt);
}

/**
 * Each phone decides for its own player, against the hunter it sees, so
 * nobody is ever caught by lag. Dry on a block is always safe, except in the
 * last hall, where it reaches up for you.
 */
export function isCaught(m, p) {
  if (!["hunt", "search", "chase"].includes(m.state)) return false;
  const d = Math.hypot(p.x - m.x, p.z - m.z);
  return m.state === "chase" ? d < T.GRAB : p.wet && d < T.REACH;
}
