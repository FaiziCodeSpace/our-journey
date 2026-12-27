import { GameError } from "./util";

/** Backrooms, server side. The seed is what makes every run a new maze. */
export const VERSION = 1;
export const FLOORS = 5;

const newSeed = () => Math.floor(Math.random() * 1e9);
export const create = () => ({ floor: 0, seed: newSeed(), falls: { me: 0, her: 0 }, saves: { me: 0, her: 0 } });

export function act(state, who, a) {
  if (a.kind === "caught") state.falls[who] += 1;
  else if (a.kind === "saved") state.saves[who] += 1;
  else if (a.kind === "level") {
    if (a.to !== state.floor + 1) return {}; // both phones report it: count it once
    if (a.to >= FLOORS) return { winner: "draw" };
    state.floor = a.to;
  } else if (a.kind === "restart") Object.assign(state, create());
  else throw new GameError("Unknown move.");
  return {};
}

export const view = (s) => ({ level: s.floor, seed: s.seed, falls: s.falls, saves: s.saves });
export const nextCarry = () => null;
