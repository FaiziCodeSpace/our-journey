export class GameError extends Error {}

export const other = (who) => (who === "me" ? "her" : "me");

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Appends an event the clients animate. Ids only go up; keep the last few. */
export function pushEvent(state, event) {
  state.eventId = (state.eventId || 0) + 1;
  state.events = [...(state.events || []), { id: state.eventId, ...event }].slice(-12);
}
