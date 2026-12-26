import { GameError, other, shuffle } from "./util";
import { QUESTIONS } from "./questions";

export const VERSION = 2;
export const ROUNDS = 10;
const COUNTDOWN_MS = 4500; // long enough for both phones to have the answers

const kindOf = (i) => QUESTIONS[i].kind;

/** A nice mix every time: questions, quick picks and "who's more likely". */
export function create(carry) {
  let used = new Set(carry?.ver === VERSION ? carry.used : []);
  const pickFrom = (kind, n) => {
    const all = QUESTIONS.map((_, i) => i).filter((i) => kindOf(i) === kind);
    let pool = all.filter((i) => !used.has(i));
    if (pool.length < n) {
      used = new Set([...used].filter((i) => kindOf(i) !== kind));
      pool = all;
    }
    const picks = shuffle(pool).slice(0, n);
    picks.forEach((i) => used.add(i));
    return picks;
  };
  const ask = pickFrom("ask", 4);
  const pick = pickFrom("pick", 4);
  const who = pickFrom("who", 2);
  const order = [pick[0], ask[0], ask[1], pick[1], who[0], pick[2], ask[2], ask[3], pick[3], who[1]];
  const first = carry?.first || (Math.random() < 0.5 ? "me" : "her");
  let turn = first;
  const rounds = order.map((q) => {
    if (kindOf(q) === "who") return { q, about: "both", answers: { me: null, her: null } };
    const about = turn;
    turn = other(turn);
    return { q, about, answers: { me: null, her: null } };
  });
  return { used: [...used], first, rounds, i: 0, revealAt: null, score: { me: 0, her: 0 } };
}

const winners = (r) => (r.about === "both" ? ["me", "her"] : [other(r.about)]);

export function act(state, who, a, now = Date.now()) {
  const r = state.rounds[state.i];
  if (a.round !== state.i) return {}; // stale tap, e.g. both pressed Next
  if (a.kind === "answer") {
    if (!Number.isInteger(a.option) || a.option < 0 || a.option >= QUESTIONS[r.q].options.length) throw new GameError("Pick an answer.");
    if (r.answers[who] != null) throw new GameError("Locked in already!");
    r.answers[who] = a.option;
    if (r.answers[other(who)] != null) {
      state.revealAt = now + COUNTDOWN_MS;
      if (r.answers.me === r.answers.her) winners(r).forEach((w) => (state.score[w] += 1));
    }
    return {};
  }
  if (a.kind === "next") {
    if (!state.revealAt || now < state.revealAt + 1500) throw new GameError("Wait for the reveal!");
    if (state.i === state.rounds.length - 1) {
      const { me, her } = state.score;
      return { winner: me === her ? "draw" : me > her ? "me" : "her" };
    }
    state.i += 1;
    state.revealAt = null;
    return {};
  }
  throw new GameError("Unknown move.");
}

export function view(state, who, over) {
  const show = (r) => ({ ...QUESTIONS[r.q], about: r.about });
  const r = state.rounds[state.i];
  const foe = other(who);
  const both = r.answers.me != null && r.answers.her != null;
  const score = { ...state.score };
  // Don't let the score give the reveal away early.
  if (both && r.answers.me === r.answers.her && Date.now() < (state.revealAt || 0)) winners(r).forEach((w) => (score[w] -= 1));
  return {
    i: state.i,
    total: state.rounds.length,
    ...show(r),
    mine: r.answers[who],
    // Until both have answered, only "they've answered" is sent, never what.
    theirsIn: r.answers[foe] != null,
    theirs: both ? r.answers[foe] : null,
    revealAt: state.revealAt,
    score,
    recap: over
      ? state.rounds.map((q) => ({ ...show(q), answers: q.answers, match: q.answers.me != null && q.answers.me === q.answers.her }))
      : null,
  };
}

export const nextCarry = (state) => ({ ver: VERSION, used: state.used, first: other(state.first) });
