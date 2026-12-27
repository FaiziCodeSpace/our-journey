import Game from "@/lib/models/Game";
import { UserError } from "@/lib/api";
import { getOtherIdentity, names } from "@/lib/identity";
import { notify } from "@/lib/notify";
import { GameError } from "./util";
import { EMOTES } from "./emotes";
import * as battleship from "./battleship";
import * as uno from "./uno";
import * as know from "./know";
import * as water from "./water";
import * as back from "./back";

const ENGINES = { battleship, uno, know, water, back };
const LIVE = new Set(["water", "back"]);
const LIVE_MAX = 24000; // characters
export const GAME_NAMES = { battleship: "Battleship", uno: "Uno", know: "How Well Do You Know Me?", water: "Still Water", back: "Backrooms" };
const ONLINE_MS = 8000;
const INVITE_COOLDOWN_MS = 30000;

const isOnline = (doc, who) => !!doc.seen?.[who] && Date.now() - new Date(doc.seen[who]).getTime() < ONLINE_MS;

function assertType(type) {
  if (!Object.hasOwn(ENGINES, type)) throw new UserError("Unknown game.", 404);
}

async function load(type) {
  const found = await Game.findOne({ type }).lean();
  if (found) return found;
  try {
    return (await Game.create({ type })).toObject();
  } catch (err) {
    if (err?.code !== 11000) throw err; // both opened it in the same instant
    return Game.findOne({ type }).lean();
  }
}

/** Read, change, write only if nobody else changed it meanwhile; else retry. */
async function mutate(type, change) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const doc = await load(type);
    const next = { status: doc.status, state: structuredClone(doc.state), carry: doc.carry, winner: doc.winner, stats: { ...doc.stats } };
    if (change(next, doc) === false) return doc;
    const res = await Game.updateOne({ _id: doc._id, v: doc.v }, { $set: next, $inc: { v: 1 } });
    if (res.modifiedCount) return { ...doc, ...next, v: doc.v + 1 };
  }
  throw new UserError("That was close! Try again.", 409);
}

function begin(engine, next) {
  next.state = { ...engine.create(next.carry), ver: engine.VERSION };
  next.status = "playing";
  next.winner = null;
}

function finish(engine, next, winner) {
  next.status = "over";
  next.winner = winner;
  next.stats[winner] = (next.stats[winner] || 0) + 1;
  next.carry = engine.nextCarry(next.state, winner);
}

function present(type, doc, identity) {
  const foe = getOtherIdentity(identity);
  return {
    type,
    v: doc.v,
    now: Date.now(), // lets both phones line up timers despite different clocks
    you: identity,
    status: doc.status,
    winner: doc.winner,
    stats: { me: doc.stats?.me || 0, her: doc.stats?.her || 0, draw: doc.stats?.draw || 0 },
    foeOnline: isOnline(doc, foe),
    foeEmotes: (doc.emotes?.[foe] || []).filter((e) => Date.now() - e.at < 12000),
    ...(LIVE.has(type) ? { foeSignal: isOnline(doc, foe) ? doc.signals?.[foe] || null : null } : {}),
    view: doc.state && doc.status !== "lobby" ? ENGINES[type].view(doc.state, identity, doc.status === "over") : null,
  };
}

/** Called about once a second by each open game screen. */
export async function poll(type, identity) {
  assertType(type);
  await load(type);
  await Game.updateOne({ type }, { $set: { [`seen.${identity}`]: new Date() } }, { timestamps: false });
  let doc = await load(type);
  // A game saved under older rules can't continue under the new ones.
  if (doc.state && doc.state.ver !== ENGINES[type].VERSION) {
    doc = await mutate(type, (next) => {
      if (!next.state || next.state.ver === ENGINES[type].VERSION) return false;
      next.status = "lobby";
      next.state = null;
      return true;
    });
  }
  if (doc.status === "lobby" && isOnline(doc, getOtherIdentity(identity))) {
    doc = await mutate(type, (next) => {
      if (next.status !== "lobby") return false; // the other phone started it first
      begin(ENGINES[type], next);
      return true;
    });
  }
  return present(type, doc, identity);
}

export async function perform(type, identity, action) {
  assertType(type);
  const engine = ENGINES[type];
  const foe = getOtherIdentity(identity);

  if (action.kind === "leave") {
    await Game.updateOne({ type }, { $set: { [`seen.${identity}`]: null } }, { timestamps: false });
    return { ok: true };
  }
  if (action.kind === "signal" || action.kind === "net") {
    if (!LIVE.has(type)) throw new UserError("This game doesn't do that.");
    const field = action.kind === "signal" ? "signals" : "net";
    const data = action.data;
    if (!data || typeof data !== "object" || JSON.stringify(data).length > LIVE_MAX) throw new UserError("Bad request.");
    // One round trip: leave my message, take theirs.
    const doc = await Game.findOneAndUpdate(
      { type },
      { $set: { [`${field}.${identity}`]: data, [`seen.${identity}`]: new Date() } },
      { returnDocument: "after", timestamps: false }
    ).lean();
    return { data: doc && isOnline(doc, foe) ? doc[field]?.[foe] || null : null };
  }
  if (action.kind === "emote") {
    if (!Object.hasOwn(EMOTES, action.emote)) throw new UserError("Unknown emoji.");
    const mine = (await load(type)).emotes?.[identity] || [];
    const at = Date.now();
    await Game.updateOne(
      { type },
      { $set: { [`emotes.${identity}`]: [...mine, { id: `${at}-${mine.length}`, e: action.emote, at }].slice(-6) } },
      { timestamps: false }
    );
    return { ok: true };
  }
  if (action.kind === "invite") {
    await load(type);
    const cutoff = new Date(Date.now() - INVITE_COOLDOWN_MS);
    const claimed = await Game.updateOne(
      { type, $or: [{ [`invitedAt.${identity}`]: null }, { [`invitedAt.${identity}`]: { $lt: cutoff } }] },
      { $set: { [`invitedAt.${identity}`]: new Date() } }
    );
    if (!claimed.modifiedCount) throw new UserError("Already sent! Give it half a minute.", 429);
    await notify({
      to: foe,
      from: identity,
      type: "game_invite",
      title: `${names(identity).subj} is waiting for you 🎮`,
      message: `Come play ${GAME_NAMES[type]}`,
      url: `/?tab=games&game=${type}`,
    });
    return { ok: true };
  }

  try {
    const doc = await mutate(type, (next, doc) => {
      if (action.kind === "rematch") {
        if (next.status !== "over") return false;
        // Both still here: go again at once, so nobody drops out of full screen.
        if (isOnline(doc, foe)) begin(engine, next);
        else {
          next.status = "lobby";
          next.state = null;
        }
        return true;
      }
      // Both phones report the last floor. The second one isn't a mistake.
      if (action.kind === "level" && next.status === "over") return false;
      if (next.status !== "playing") throw new GameError("The game isn't running.");
      if (action.kind === "forfeit") {
        finish(engine, next, foe);
        return true;
      }
      const { winner } = engine.act(next.state, identity, action);
      if (winner) finish(engine, next, winner);
      return true;
    });
    return present(type, doc, identity);
  } catch (err) {
    if (err instanceof GameError) throw new UserError(err.message);
    throw err;
  }
}

export async function summary(identity) {
  const docs = await Game.find().select("type status stats seen").lean();
  const foe = getOtherIdentity(identity);
  return Object.fromEntries(
    docs.map((d) => [d.type, { status: d.status, stats: d.stats, foeWaiting: isOnline(d, foe) }])
  );
}
