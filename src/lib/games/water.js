import { GameError } from "./util";

/**
 * Still Water, server side. The action itself runs live between the two
 * phones; the server only remembers how far you got, so closing the app
 * never loses your progress.
 */
export const VERSION = 1;
export const LEVEL_COUNT = 7;

export const create = () => ({ level: 0, falls: { me: 0, her: 0 }, saves: { me: 0, her: 0 } });

export function act(state, who, a) {
  if (a.kind === "caught") {
    state.falls[who] += 1;
    return {};
  }
  if (a.kind === "saved") {
    state.saves[who] += 1;
    return {};
  }
  if (a.kind === "level") {
    if (a.to !== state.level + 1) return {}; // both phones report it: count it once
    if (a.to >= LEVEL_COUNT) return { winner: "draw" }; // you escape together or not at all
    state.level = a.to;
    return {};
  }
  if (a.kind === "restart") {
    Object.assign(state, create());
    return {};
  }
  throw new GameError("Unknown move.");
}

export const view = (state) => ({ level: state.level, falls: state.falls, saves: state.saves });
export const nextCarry = () => null;
