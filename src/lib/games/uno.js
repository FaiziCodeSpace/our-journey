import { GameError, other, pushEvent, shuffle } from "./util";

export const VERSION = 2;
export const COLORS = ["red", "yellow", "green", "blue"];
const CATCH_GRACE_MS = 4000; // time to say Uno before you can be caught

export function buildDeck() {
  const cards = [];
  for (const c of COLORS) {
    cards.push({ c, v: "0" });
    for (const v of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "+2"]) cards.push({ c, v }, { c, v });
  }
  for (let i = 0; i < 4; i++) cards.push({ c: "wild", v: "wild" }, { c: "wild", v: "+4" });
  return cards.map((card, id) => ({ ...card, id }));
}

export function create(carry) {
  const deck = shuffle(buildDeck());
  const hands = { me: deck.splice(0, 7), her: deck.splice(0, 7) };
  const i = deck.findIndex((c) => /^\d$/.test(c.v)); // always open on a number
  const [first] = deck.splice(i, 1);
  return {
    deck, hands, pile: [first], color: first.c,
    turn: carry?.first || (Math.random() < 0.5 ? "me" : "her"),
    drawn: null, // id of the card just drawn, if it can be played
    canEnd: false, // played or drew: nothing left but to hand over the turn
    played: false,
    catchable: null, // who is on one card without having called it
    catchFrom: 0,
    events: [], eventId: 0,
  };
}

export function canPlay(card, state, hand) {
  const top = state.pile[state.pile.length - 1];
  if (card.v === "wild") return true;
  if (card.v === "+4") return !hand.some((c) => c.c === state.color); // official rule
  return card.c === state.color || card.v === top.v;
}

function draw(state, who, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!state.deck.length) {
      const top = state.pile.pop();
      state.deck = shuffle(state.pile);
      state.pile = [top];
    }
    const card = state.deck.pop();
    if (!card) break;
    state.hands[who].push(card);
    got.push(card);
  }
  return got;
}

export function act(state, who, a, now = Date.now()) {
  const foe = other(who);
  const hand = state.hands[who];

  if (a.kind === "uno") {
    if (state.catchable !== who) throw new GameError("Nothing to call right now.");
    state.catchable = null;
    pushEvent(state, { by: who, kind: "uno" });
    return {};
  }
  if (a.kind === "catch") {
    if (state.catchable !== foe) throw new GameError("Nothing to catch right now.");
    if (state.turn !== who && now < state.catchFrom) throw new GameError("Give them a second to say it!");
    state.catchable = null;
    draw(state, foe, 2);
    pushEvent(state, { by: who, kind: "catch", n: 2 });
    return {};
  }

  if (state.turn !== who) throw new GameError("It's not your turn yet.");

  // The turn never moves by itself. You hand it over, like at a real table.
  if (a.kind === "end") {
    if (!state.canEnd) throw new GameError("Play or draw a card first.");
    state.turn = foe;
    state.canEnd = state.played = false;
    state.drawn = null;
    pushEvent(state, { by: who, kind: "end" });
    return {};
  }
  if (state.played) throw new GameError("You've played. Now give the turn.");

  if (a.kind === "draw") {
    if (state.canEnd) throw new GameError("You already drew a card.");
    if (state.catchable === foe) state.catchable = null;
    const [card] = draw(state, who, 1);
    pushEvent(state, { by: who, kind: "draw", n: card ? 1 : 0 });
    state.canEnd = true;
    if (card && canPlay(card, state, hand)) state.drawn = card.id;
    return {};
  }
  if (a.kind !== "play") throw new GameError("Unknown move.");

  const idx = hand.findIndex((c) => c.id === a.card);
  if (idx < 0) throw new GameError("You don't have that card.");
  const card = hand[idx];
  if (state.canEnd && card.id !== state.drawn) throw new GameError("You can only play the card you just drew.");
  if (!canPlay(card, state, hand)) {
    throw new GameError(card.v === "+4" ? "+4 only works when you have no card of the current colour." : "That card doesn't match.");
  }
  if (card.c === "wild" && !COLORS.includes(a.color)) throw new GameError("Pick a colour.");

  if (state.catchable === foe) state.catchable = null; // chance to catch is gone
  hand.splice(idx, 1);
  state.pile.push(card);
  state.color = card.c === "wild" ? a.color : card.c;
  state.drawn = null;

  const penalty = card.v === "+2" ? 2 : card.v === "+4" ? 4 : 0;
  if (penalty) draw(state, foe, penalty);
  pushEvent(state, { by: who, kind: "play", card, color: state.color, penalty });
  if (hand.length === 0) return { winner: who };

  if (hand.length === 1) {
    if (a.uno) pushEvent(state, { by: who, kind: "uno" });
    else {
      state.catchable = who;
      state.catchFrom = now + CATCH_GRACE_MS;
    }
  }
  // With two players skip, reverse, +2 and +4 all mean "go again".
  const again = penalty || card.v === "skip" || card.v === "reverse";
  state.canEnd = state.played = !again;
  return {};
}

export function view(state, who, over) {
  const foe = other(who);
  const hand = state.hands[who];
  return {
    hand: hand.map((c) => ({
      ...c,
      ok: state.turn === who && !state.played && canPlay(c, state, hand) && (!state.canEnd || state.drawn === c.id),
    })),
    foeCount: state.hands[foe].length,
    foeHand: over ? state.hands[foe] : null,
    top: state.pile[state.pile.length - 1],
    under: state.pile.slice(-4, -1),
    color: state.color,
    turn: state.turn,
    drawn: state.turn === who ? state.drawn : null,
    canEnd: state.turn === who && state.canEnd,
    canDraw: state.turn === who && !state.canEnd,
    deckCount: state.deck.length,
    catchable: state.catchable,
    catchFrom: state.catchFrom,
    events: state.events,
  };
}

export const nextCarry = (state, winner) => ({ first: winner === "draw" ? null : winner });
