import { GameError, other, pushEvent } from "./util";

export const VERSION = 1;
export const SIZE = 10;
export const FLEET = [
  { id: "carrier", len: 5, name: "Carrier" },
  { id: "battleship", len: 4, name: "Battleship" },
  { id: "cruiser", len: 3, name: "Cruiser" },
  { id: "submarine", len: 3, name: "Submarine" },
  { id: "destroyer", len: 2, name: "Destroyer" },
];

/** dir "h" runs along x, "v" runs along y. */
export function shipCells(ship) {
  const len = FLEET.find((f) => f.id === ship.id).len;
  return Array.from({ length: len }, (_, i) => ({
    x: ship.x + (ship.dir === "h" ? i : 0),
    y: ship.y + (ship.dir === "v" ? i : 0),
  }));
}

export function validFleet(ships) {
  if (!Array.isArray(ships) || ships.length !== FLEET.length) return false;
  const used = new Set();
  for (const f of FLEET) {
    const s = ships.find((q) => q?.id === f.id);
    if (!s || !Number.isInteger(s.x) || !Number.isInteger(s.y) || !["h", "v"].includes(s.dir)) return false;
    for (const c of shipCells(s)) {
      const k = `${c.x},${c.y}`;
      if (c.x < 0 || c.y < 0 || c.x >= SIZE || c.y >= SIZE || used.has(k)) return false;
      used.add(k);
    }
  }
  return true;
}

export function randomFleet() {
  for (;;) {
    const ships = FLEET.map((f) => {
      const dir = Math.random() < 0.5 ? "h" : "v";
      const along = Math.floor(Math.random() * (SIZE - f.len + 1));
      const across = Math.floor(Math.random() * SIZE);
      return { id: f.id, dir, x: dir === "h" ? along : across, y: dir === "h" ? across : along };
    });
    if (validFleet(ships)) return ships;
  }
}

const freshPowers = () => ({ sonar: 2, airstrike: 1 });

export function create(carry) {
  return {
    phase: "setup",
    mode: carry?.mode || "classic",
    fleets: { me: null, her: null },
    shots: { me: [], her: [] }, // shots FIRED BY that person
    powers: { me: freshPowers(), her: freshPowers() },
    turn: carry?.first || (Math.random() < 0.5 ? "me" : "her"),
    events: [],
    eventId: 0,
  };
}

const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < SIZE && y < SIZE;

function isSunk(ship, shots) {
  return shipCells(ship).every((c) => shots.some((s) => s.x === c.x && s.y === c.y));
}

function shoot(state, who, cells) {
  const fleet = state.fleets[other(who)];
  const shots = state.shots[who];
  const results = [];
  for (const { x, y } of cells) {
    if (shots.some((s) => s.x === x && s.y === y)) continue;
    const ship = fleet.find((s) => shipCells(s).some((c) => c.x === x && c.y === y));
    shots.push({ x, y, hit: !!ship });
    results.push({ x, y, hit: !!ship, sunk: ship && isSunk(ship, shots) ? ship : null });
  }
  return results;
}

/** Returns { winner } when the move ends the game. */
export function act(state, who, a) {
  const foe = other(who);

  if (state.phase === "setup") {
    if (a.kind === "mode") {
      if (!["classic", "power"].includes(a.mode)) throw new GameError("Unknown mode.");
      if (state.fleets.me || state.fleets.her) throw new GameError("Someone's already ready, so the mode is locked.");
      state.mode = a.mode;
      return {};
    }
    if (a.kind === "ready") {
      if (!validFleet(a.ships)) throw new GameError("Those ships don't fit.");
      state.fleets[who] = a.ships.map(({ id, x, y, dir }) => ({ id, x, y, dir }));
      if (state.fleets[foe]) state.phase = "battle";
      return {};
    }
    throw new GameError("Place your ships first.");
  }

  if (state.turn !== who) throw new GameError("It's not your turn yet.");
  if (!inside(a.x, a.y)) throw new GameError("That's outside the grid.");
  const powers = state.powers[who];

  if (a.kind === "sonar") {
    if (state.mode !== "power" || powers.sonar < 1) throw new GameError("No sonar left.");
    powers.sonar -= 1;
    let count = 0;
    for (const s of state.fleets[foe])
      for (const c of shipCells(s))
        if (
          Math.abs(c.x - a.x) <= 1 && Math.abs(c.y - a.y) <= 1 &&
          !state.shots[who].some((q) => q.x === c.x && q.y === c.y)
        ) count++;
    pushEvent(state, { by: who, kind: "sonar", x: a.x, y: a.y, count });
    state.turn = foe;
    return {};
  }

  let cells;
  if (a.kind === "airstrike") {
    if (state.mode !== "power" || powers.airstrike < 1) throw new GameError("No airstrike left.");
    cells = [-1, 0, 1].map((d) => ({ x: a.x + d, y: a.y })).filter((c) => inside(c.x, c.y));
  } else if (a.kind === "fire") {
    cells = [{ x: a.x, y: a.y }];
  } else throw new GameError("Unknown move.");

  const results = shoot(state, who, cells);
  if (!results.length) throw new GameError("You already fired there.");
  if (a.kind === "airstrike") powers.airstrike -= 1;
  pushEvent(state, { by: who, kind: a.kind, cells: results });

  if (state.fleets[foe].every((s) => isSunk(s, state.shots[who]))) return { winner: who };
  // Any hit earns another turn, in both modes.
  const again = results.some((r) => r.hit);
  if (!again) state.turn = foe;
  return {};
}

export function view(state, who, over) {
  const foe = other(who);
  const foeFleet = state.fleets[foe] || [];
  return {
    phase: state.phase,
    mode: state.mode,
    turn: state.turn,
    myFleet: state.fleets[who],
    foeReady: !!state.fleets[foe],
    foeFleet: over ? foeFleet : foeFleet.filter((s) => isSunk(s, state.shots[who])), // only what's sunk
    myShots: state.shots[who],
    foeShots: state.shots[foe],
    powers: state.powers[who],
    events: state.events.map((e) => (e.kind === "sonar" && e.by !== who ? { ...e, count: null } : e)),
  };
}

export const nextCarry = (state, winner) => ({ mode: state.mode, first: winner === "draw" ? null : other(winner) });
