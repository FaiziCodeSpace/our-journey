/**
 * Builds a floor of the Backrooms from a number. The same number always gives
 * the same floor, so both phones build it themselves and nothing is sent.
 */
export const CELL = 3.4;
export const CEIL = 3;

export const FLOORS = [
  {
    name: "The Yellow Rooms", line: "It only moves when nobody is looking at it.", goal: "fuse", style: "yellow",
    w: 9, h: 9, open: 0.42, rooms: 3, need: 4, broken: 0.12, fog: 0.05, foes: [{ kind: "stare", speed: 3.1 }], dread: 0.3,
  },
  {
    name: "The Car Park", line: "It can't see you. It can hear you run.", goal: "code", style: "concrete",
    w: 11, h: 10, open: 0.5, rooms: 4, need: 4, broken: 0.35, fog: 0.065, foes: [{ kind: "ears", speed: 5 }], dread: 0.5,
  },
  {
    name: "Blackout", line: "They hate the light. Your batteries won't last.", goal: "lever", style: "office",
    w: 10, h: 10, open: 0.45, rooms: 3, need: 2, broken: 1, fog: 0.1, foes: [{ kind: "grin", speed: 1.9 }, { kind: "grin", speed: 2.2 }], torch: true, dread: 0.75,
  },
  {
    name: "The Pool Rooms", line: "One of you reads. One of you turns. Keep talking.", goal: "valve", style: "pool",
    w: 11, h: 11, open: 0.55, rooms: 5, need: 5, broken: 0.05, fog: 0.04, foes: [{ kind: "stare", speed: 3.3 }, { kind: "stare", speed: 2.7 }], dread: 0.6,
  },
  {
    name: "The Way Out", line: "Follow the green arrows. RUN.", goal: "run", style: "yellow",
    w: 5, h: 30, open: 0.3, rooms: 0, need: 0, broken: 0.45, fog: 0.07, foes: [{ kind: "chase", speed: 4.35 }], dread: 1,
  },
];

export const SYMBOLS = ["Star", "Moon", "Heart", "Diamond", "Bolt"];

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildFloor(index, seed) {
  const cfg = FLOORS[index];
  const { w, h } = cfg;
  const rnd = random(seed * 31 + index * 7919);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  // right[c]: is there a wall between cell c and the one to its right; down[c]: ... below it
  const right = new Uint8Array(w * h).fill(1);
  const down = new Uint8Array(w * h).fill(1);
  const m = { ...cfg, index, right, down, n: w * h };
  const id = (x, y) => y * w + x;
  m.id = id;
  m.xy = (c) => [c % w, Math.floor(c / w)];
  m.centre = (c) => ({ x: ((c % w) + 0.5) * CELL, z: (Math.floor(c / w) + 0.5) * CELL });
  m.cellAt = (x, z) => id(Math.max(0, Math.min(w - 1, Math.floor(x / CELL))), Math.max(0, Math.min(h - 1, Math.floor(z / CELL))));
  /** Is there a wall on this side of cell (x, y)? dx, dy: one step. */
  m.wall = (x, y, dx, dy) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) return true;
    return !!(dx ? right[id(Math.min(x, nx), y)] : down[id(x, Math.min(y, ny))]);
  };
  const knock = (x, y, dx, dy) => {
    if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) return;
    if (dx) right[id(Math.min(x, x + dx), y)] = 0;
    else down[id(x, Math.min(y, y + dy))] = 0;
  };
  // a maze with exactly one way everywhere...
  const seen = new Uint8Array(w * h);
  const stack = [id(Math.floor(w / 2), 0)];
  seen[stack[0]] = 1;
  while (stack.length) {
    const [x, y] = m.xy(stack.at(-1));
    const to = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < w && y + b < h && !seen[id(x + a, y + b)]);
    if (!to.length) {
      stack.pop();
      continue;
    }
    const [a, b] = pick(to);
    knock(x, y, a, b);
    seen[id(x + a, y + b)] = 1;
    stack.push(id(x + a, y + b));
  }
  // ...then lots of it knocked through, so you can always circle round
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rnd() < cfg.open) knock(x, y, 1, 0);
    if (rnd() < cfg.open) knock(x, y, 0, 1);
  }
  for (let r = 0; r < cfg.rooms; r++) {
    const rw = 2 + Math.floor(rnd() * 2);
    const rh = 2 + Math.floor(rnd() * 2);
    const rx = Math.floor(rnd() * (w - rw + 1));
    const ry = Math.floor(rnd() * (h - rh + 1));
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
      if (x < rx + rw - 1) knock(x, y, 1, 0);
      if (y < ry + rh - 1) knock(x, y, 0, 1);
    }
  }
  for (let c = 0; c < w * h; c++) {
    // no dead ends at all on the last floor: a wrong turn should cost time, not the game
    const [x, y] = m.xy(c);
    const shut = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.wall(x, y, a, b));
    if (shut.length === 3) {
      const inside = shut.filter(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < w && y + b < h);
      if (inside.length && (cfg.goal === "run" || rnd() < 0.7)) knock(x, y, ...pick(inside));
    }
  }

  m.start = id(Math.floor(w / 2), 0);
  const from = distances(m, m.start);
  const byFar = [...from.keys()].sort((a, b) => from[b] - from[a]);
  m.exit = cfg.goal === "run" ? id(Math.floor(w / 2), h - 1) : byFar[Math.floor(rnd() * 3)];
  const toExit = distances(m, m.exit);
  // spread things out: each one as far as it can be from everything placed before it
  const placed = [m.start, m.exit];
  const place = () => {
    const near = new Int32Array(m.n).fill(999);
    for (const p of placed) distances(m, p).forEach((d, i) => (near[i] = Math.min(near[i], d)));
    const best = [...near.keys()].filter((c) => !placed.includes(c)).sort((a, b) => near[b] - near[a]);
    const c = best[Math.floor(rnd() * Math.min(4, best.length))];
    placed.push(c);
    return c;
  };
  /** A wall of this cell to hang something on. */
  const hang = (c) => {
    const [x, y] = m.xy(c);
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.wall(x, y, a, b));
    let s = sides.length ? pick(sides) : null;
    if (!s) {
      s = pick([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < w && y + b < h));
      // nowhere to hang it, so put a wall up (these cells are wide open on every side)
      if (s[0]) right[id(Math.min(x, x + s[0]), y)] = 1;
      else down[id(x, Math.min(y, y + s[1]))] = 1;
    }
    const k = m.centre(c);
    return { side: s, x: k.x + s[0] * (CELL / 2 - 0.12), z: k.z + s[1] * (CELL / 2 - 0.12) };
  };
  m.items = [];
  const add = (kind, o = {}) => m.items.push({ i: m.items.length, kind, ...o });
  if (cfg.goal === "fuse") for (let i = 0; i < cfg.need; i++) add("fuse", { cell: place() });
  if (cfg.goal === "code") {
    m.code = Array.from({ length: 4 }, () => Math.floor(rnd() * 10));
    m.code.forEach((digit, i) => {
      const cell = place();
      add("digit", { cell, digit, pos: i, reader: i % 2 ? "her" : "me", ...hang(cell) });
    });
  }
  if (cfg.goal === "lever") for (let p = 0; p < cfg.need; p++) for (const s of [0, 1]) {
    const cell = place();
    add("lever", { cell, pair: p, twin: s, ...hang(cell) });
  }
  if (cfg.goal === "valve") {
    const cell = place();
    add("board", { cell, ...hang(cell) });
    SYMBOLS.slice(0, 5).forEach((_, i) => {
      const c = place();
      add("valve", { cell: c, symbol: i, ...hang(c) });
    });
    let last = -1;
    m.order = Array.from({ length: cfg.need }, () => {
      let s;
      do s = Math.floor(rnd() * 5);
      while (s === last);
      return (last = s);
    });
  }
  if (cfg.torch) for (let i = 0; i < 5; i++) add("battery", { cell: place() });
  m.door = cfg.goal === "run" ? { side: [0, 1], x: m.centre(m.exit).x, z: h * CELL - 0.12 } : hang(m.exit);

  // the way out, for the arrows on the last floor
  m.path = [];
  if (cfg.goal === "run") for (let c = m.start; c !== m.exit; ) {
    m.path.push(c);
    const next = neighbours(m, c).sort((a, b) => toExit[a] - toExit[b])[0];
    c = next;
  }

  // ceiling lights: most cells, a few dead, a few flickering
  m.lamps = [];
  for (let c = 0; c < m.n; c++) {
    const [x, y] = m.xy(c);
    if ((x + y) % 2 && rnd() < 0.72) continue;
    if (cfg.torch) continue;
    const dead = rnd() < cfg.broken;
    m.lamps.push({ ...m.centre(c), dead, flick: !dead && rnd() < 0.1 + cfg.dread * 0.18 });
  }
  // clutter, tucked against walls
  m.props = [];
  for (let c = 0; c < m.n; c++) {
    if (placed.includes(c) || m.path.includes(c) || rnd() > 0.3) continue;
    const [x, y] = m.xy(c);
    const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.wall(x, y, a, b));
    if (!walls.length) continue;
    const s = pick(walls);
    const along = (rnd() - 0.5) * 1.6;
    const k = m.centre(c);
    m.props.push({ type: Math.floor(rnd() * 4), side: s, r: 0.36, spin: rnd() * 0.6 - 0.3, x: k.x + s[0] * (CELL / 2 - 0.55) + (s[1] ? along : 0), z: k.z + s[1] * (CELL / 2 - 0.55) + (s[0] ? along : 0) });
  }
  m.toExit = toExit;
  return m;
}

export function neighbours(m, c) {
  const [x, y] = m.xy(c);
  const out = [];
  if (!m.wall(x, y, 1, 0)) out.push(c + 1);
  if (!m.wall(x, y, -1, 0)) out.push(c - 1);
  if (!m.wall(x, y, 0, 1)) out.push(c + m.w);
  if (!m.wall(x, y, 0, -1)) out.push(c - m.w);
  return out;
}

/** How many cells away everything is from here. */
export function distances(m, c) {
  const d = new Int32Array(m.w * m.h).fill(-1);
  d[c] = 0;
  const q = [c];
  for (let i = 0; i < q.length; i++) for (const n of neighbours(m, q[i])) if (d[n] < 0) {
    d[n] = d[q[i]] + 1;
    q.push(n);
  }
  return d;
}
