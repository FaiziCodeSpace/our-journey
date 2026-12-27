/**
 * The seven halls of Still Water, drawn as maps. You start at the top of each
 * map and travel down it (towards -z in the game). Five columns, one line per
 * row of stones, so there's nearly always more than one way to go.
 *
 *   .  water          o  solid, safe        O  solid, with a stone to pick up
 *   s  sinks while you stand on it          c  crumbles soon after you land
 *   m  slides from side to side
 *   A  a button for group "a"               a  a bridge, only up while an A is held
 *   =a a gate across the whole hall. Opens for good when ALL its buttons are
 *      held at the same moment, so it always takes both of you.
 */
const TOP = 0.42; // how far a block's top sits above the water
const COL = 3.3; // metres between columns

const wobble = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};
/** Empty water between two blocks, edge to edge. */
export const gapBetween = (a, b) => Math.hypot(Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2), Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2));

function build(map, { gap = 1.5, hall }) {
  const blocks = [{ kind: "solid", x: 0, z: 0, w: 10, d: 5, top: TOP, start: true }];
  let edge = -2.5; // the far side of the last row
  let n = 0;
  for (const line of map.trim().split(/\s+/)) {
    if (line[0] === "=") {
      blocks.push({ kind: "gate", group: line[1], x: 0, z: edge - gap / 2, w: hall * 2 + 1, d: 0.2, top: 0 });
      continue;
    }
    [...line].forEach((c, col) => {
      n++;
      if (c === ".") return;
      const size = /[A-Z]/.test(c) ? 2.1 : 2 + wobble(n) * 0.12;
      const b = { kind: "solid", x: (col - 2) * COL + wobble(n + 50) * 0.12, z: edge - gap - 1.05, w: size, d: 2.1, top: TOP };
      if (c === "s") b.kind = "sink";
      else if (c === "c") b.kind = "crumble";
      else if (c === "m") Object.assign(b, { kind: "move", ax: "x", amp: 1.35, per: 5.6, ph: blocks.length % 2 ? 0 : 0.5, w: 2.3 });
      else if (c === "O") b.stone = true;
      else if (c !== "o" && c === c.toLowerCase()) Object.assign(b, { kind: "bridge", group: c });
      else if (c !== "o") Object.assign(b, { kind: "plate", group: c.toLowerCase(), top: TOP + 0.06 });
      b.row = edge;
      blocks.push(b);
    });
    // everything sliding in one row slides together, so it never bumps
    const row = blocks.filter((b) => b.row === edge && b.kind === "move");
    row.forEach((b) => (b.ph = row[0].ph));
    edge -= gap + 2.1;
  }
  blocks.push({ kind: "solid", x: 0, z: edge - gap - 3, w: 10, d: 6, top: TOP, exit: true });
  return blocks;
}

/** Iron posts standing in the water, never where you would want to jump. */
function plant(blocks, hall, end, every) {
  const poles = [];
  const lines = [];
  const stand = blocks.filter((b) => b.kind !== "gate");
  for (const a of stand) for (const b of stand) if (a !== b && gapBetween(a, b) < 2.4) {
    const mid = (p, q, r) => Math.max(q - r / 2, Math.min(q + r / 2, p));
    lines.push([mid(b.x, a.x, a.w), mid(b.z, a.z, a.d), mid(a.x, b.x, b.w), mid(a.z, b.z, b.d)]);
  }
  for (let i = 0; i < 90; i++) {
    const q = { x: wobble(i * 3 + every) * (hall - 1.7), z: -4 + ((wobble(i * 5 + 2) + 1) / 2) * (end + 4), r: 0.13 + (wobble(i) + 1) * 0.03 };
    const away = (b) => Math.max(Math.abs(b.x - q.x) - b.w / 2 - (b.amp || 0), Math.abs(b.z - q.z) - b.d / 2);
    if (stand.some((b) => away(b) < 0.55) || blocks.some((b) => b.kind === "gate" && Math.abs(b.z - q.z) < 0.8)) continue;
    if (lines.some(([ax, az, bx, bz]) => {
      const k = Math.max(0, Math.min(1, ((q.x - ax) * (bx - ax) + (q.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      return Math.hypot(ax + (bx - ax) * k - q.x, az + (bz - az) * k - q.z) < 0.75;
    })) continue;
    if (poles.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < every)) continue;
    poles.push(q);
  }
  return poles;
}

const HALL = 10;
const LEVELS = [
  {
    name: "The Shallow End",
    line: "It has no eyes. Stay dry, and it will never know you're here.",
    fog: 0.046, tint: "#7FA7A0", light: 1.25, lamps: 7, flicker: 0.02, gap: 1.35,
    hunter: { speed: 5.2, ears: 1, drift: 0.8 }, dread: 0.15,
    map: `
      .o.o.
      .O.oo
      ..oo.
      .o.o.
      oo.O.
      AoooA
      =a
      o.o.o
      .oo.o
      .o.O.
      o..oo
      oo.o.
      .ooo.
      Boo.B
      =b
      .oOo.`,
  },
  {
    name: "Soft Ground",
    line: "Some of these stones don't like being stood on.",
    fog: 0.058, tint: "#6E93A0", light: 1.05, lamps: 8, flicker: 0.05, gap: 1.4,
    hunter: { speed: 5.7, ears: 1.05, drift: 1 }, dread: 0.3,
    map: `
      .s.o.
      .s.s.
      .oOs.
      s.s.o
      s.s.s
      Aoooo
      .d.a.
      .d.a.
      ooooD
      .ss.s
      .O.s.
      s.so.
      .s.s.
      BosoB
      =b
      s.s.s
      .soO.
      .s.s.`,
  },
  {
    name: "The Drift",
    line: "The current moves things. Not all of them are stone.",
    fog: 0.068, tint: "#5F7F92", light: 0.9, lamps: 9, flicker: 0.08, gap: 1.4,
    hunter: { speed: 6.1, ears: 1.1, drift: 1.3 }, dread: 0.45,
    map: `
      .o.o.
      .m.m.
      .oOo.
      ..m..
      o.o.o
      .s.s.
      AoooA
      =a
      .m.m.
      .o.O.
      .m.m.
      o.o.s
      .sso.
      ..m..
      .Ooo.
      Boo.B
      =b
      .m.m.`,
  },
  {
    name: "Lights Out",
    line: "Stay close. Your light is all there is.",
    fog: 0.1, tint: "#2E4148", light: 0.22, lamps: 15, flicker: 0.4, torch: true, gap: 1.45,
    hunter: { speed: 6.4, ears: 1.15, drift: 1.4 }, dread: 0.65,
    map: `
      .o.o.
      o..s.
      oo.c.
      .O.so
      Aoooo
      .d.a.
      .d.a.
      .d.a.
      ooooD
      s.c.o
      .c.c.
      .oOs.
      c.o.s
      BoccB
      =b
      .m.m.
      .o.O.
      s.c.s
      .o.c.`,
  },
  {
    name: "Hold This For Me",
    line: "One of you stays. One of you goes. Keep your promise.",
    fog: 0.08, tint: "#5B5470", light: 0.62, lamps: 10, flicker: 0.12, torch: true, gap: 1.45,
    hunter: { speed: 6.6, ears: 1.2, drift: 1.5 }, dread: 0.7,
    map: `
      .o.o.
      Aoooo
      .d.a.
      .d.a.
      ooooD
      .c.s.
      BoOoB
      =b
      .s.c.
      .c.c.
      Eoooo
      .f.e.
      .f.e.
      .f.e.
      ooOoF
      c.s.c
      .m.m.
      GoooG
      =g
      .c.c.`,
  },
  {
    name: "Nothing Lasts",
    line: "Don't stop. Don't look at it. Don't stop.",
    fog: 0.09, tint: "#4A3B45", light: 0.5, lamps: 11, flicker: 0.25, torch: true, gap: 1.5,
    hunter: { speed: 7, ears: 1.3, drift: 1.9 }, dread: 0.85,
    map: `
      .c.c.
      c.c.c
      .c.c.
      .oOo.
      c.s.c
      .m.m.
      c.c.c
      AoccA
      =a
      .c.s.
      .cc.c
      o.O.o
      .c.c.
      .m.m.
      c.c.s
      Boooo
      .d.b.
      .d.b.
      ooooD
      .cc..
      c.cc.
      .c.c.`,
  },
  {
    name: "It Knows Your Name",
    line: "It isn't listening any more. RUN.",
    fog: 0.078, tint: "#5A1F22", light: 0.7, lamps: 7, flicker: 0.5, torch: true, chase: true, gap: 1.35,
    hunter: { speed: 4.1, ears: 2, drift: 2 }, dread: 1,
    map: `
      .c.c.
      c.c.c
      .c.c.
      .cocc
      c..c.
      cc.oc
      .c.c.
      .cc.c
      o.c.c
      .c.c.
      c.cc.
      .oc.c
      .c.o.
      c.cc.
      cc..c
      .c.c.
      .co.c
      c.c.c
      .c.c.
      .cc.o
      c.c.c
      .c.c.
      .occ.
      .c.c.
      c.c.c
      .c.c.`,
  },
];

export default LEVELS.map(({ map, ...l }) => {
  const blocks = build(map, { gap: l.gap, hall: HALL });
  const end = blocks.at(-1).z;
  return { ...l, hall: HALL, blocks, end, exit: blocks.length - 1, poles: plant(blocks, HALL, end, 3.4) };
});
