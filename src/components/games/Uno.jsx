"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GameShell from "./GameShell";
import Avatar from "../Avatar";
import { Card, COLOR, Shape, cardName } from "./UnoCard";
import { useGame } from "./useGame";
import { names, getOtherIdentity } from "@/lib/identity";
import { sfx } from "@/lib/sfx";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 76;
const H = W * 1.5;
const PER_ROW = 7;
const ORDER = { red: 0, yellow: 1, green: 2, blue: 3, wild: 4 };
const low = (w) => (["He", "She", "His", "Her"].includes(w) ? w.toLowerCase() : w);

export default function Uno({ onExit, onToast }) {
  const api = useGame("uno", onToast);
  const [animating, setAnimating] = useState(false);
  return (
    <GameShell title="Uno" api={api} onExit={onExit} fullscreen holdResult={api.game?.status === "over" && animating}>
      <Table api={api} animating={animating} setAnimating={setAnimating} />
    </GameShell>
  );
}

function Table({ api, animating, setAnimating }) {
  const { game, act, busy } = api;
  const { view, offset } = game;
  const foeId = getOtherIdentity(game.you);
  const foe = names(foeId);
  // What's on screen. Lags the server just long enough to animate each move.
  const [shown, setShown] = useState(view);
  const [flying, setFlying] = useState(null);
  const [shout, setShout] = useState(null);
  const [choosing, setChoosing] = useState(null); // wild card waiting for a colour
  const [armed, setArmed] = useState(false); // said "Uno!" just before playing
  const [nope, setNope] = useState(null); // card that can't be played, for a wiggle
  const [now, setNow] = useState(0);
  const tableRef = useRef(null);

  const say = useCallback((text) => setShout({ text, key: Math.random() }), []);

  const fly = useCallback(async (from, to, card, turn = 0) => {
    const table = tableRef.current;
    const rect = (spot) => table?.querySelector(`[data-spot=${spot}]`)?.getBoundingClientRect();
    const t = table?.getBoundingClientRect();
    const a = rect(from);
    const b = rect(to);
    if (!t || !a || !b) return;
    const mid = (q) => ({ x: q.left + q.width / 2 - t.left - W / 2, y: q.top + q.height / 2 - t.top - H / 2 });
    setFlying({ id: Math.random(), card, from: mid(a), to: mid(b), turn });
    sfx.card();
    await wait(400);
    setFlying(null);
  }, []);

  const run = useRef({ seen: null, queue: [], busy: false, latest: null });
  useEffect(() => {
    const r = run.current;
    const newest = view.events.at(-1)?.id || 0;
    r.latest = view;
    if (r.seen === null || newest < r.seen) r.seen = newest; // just opened, or a rematch
    r.queue.push(...view.events.filter((e) => e.id > r.seen));
    r.seen = newest;
    if (r.busy) return;
    r.busy = true;
    (async () => {
      await wait(0);
      if (r.queue.length) setAnimating(true);
      while (r.queue.length) {
        const e = r.queue.shift();
        const mine = e.by === game.you;
        if (e.kind === "play") {
          if (mine) setShown((s) => ({ ...s, hand: s.hand.filter((c) => c.id !== e.card.id) }));
          else setShown((s) => ({ ...s, foeCount: Math.max(0, s.foeCount - 1) }));
          await fly(mine ? "mine" : "foe", "pile", e.card, 360);
          setShown((s) => ({ ...s, under: [...s.under, s.top].slice(-3), top: e.card, color: e.color }));
          if (e.penalty) {
            say(`+${e.penalty}!`);
            if (!mine) sfx.ouch();
            for (let i = 0; i < e.penalty; i++) await fly("deck", mine ? "foe" : "mine", null);
          } else if (e.card.v === "skip" || e.card.v === "reverse") say(mine ? "Go again!" : "Skipped!");
          else if (e.card.c === "wild") say(`${COLOR[e.color].name}!`);
        } else if (e.kind === "draw") {
          for (let i = 0; i < e.n; i++) await fly("deck", mine ? "mine" : "foe", null);
        } else if (e.kind === "uno") {
          sfx.uno();
          say(mine ? "Uno!" : `${foe.subj}: Uno!`);
          await wait(450);
        } else if (e.kind === "catch") {
          say(mine ? "Caught! +2" : "You forgot Uno! +2");
          sfx.ouch();
          for (let i = 0; i < 2; i++) await fly("deck", mine ? "foe" : "mine", null);
        } else if (e.kind === "end" && !mine) {
          say("Your turn!");
          sfx.turn();
          navigator.vibrate?.(70);
        }
      }
      r.busy = false;
      setShown(r.latest);
      setAnimating(false);
    })();
  }, [view, game.you, foe.subj, fly, say, setAnimating]);

  // Only ticks while someone could be caught, to know when the grace ends.
  useEffect(() => {
    if (!shown.catchable) return;
    const t = setInterval(() => setNow(Date.now()), 300);
    return () => clearInterval(t);
  }, [shown.catchable]);

  const over = game.status === "over";
  const myTurn = shown.turn === game.you && !over;
  const free = myTurn && !busy && !animating;
  const hand = [...shown.hand].sort((a, b) => ORDER[a.c] - ORDER[b.c] || a.v.localeCompare(b.v));
  const canPlay = hand.some((c) => c.ok);
  const canCatch = !over && shown.catchable === foeId && (myTurn || now + offset >= shown.catchFrom);

  async function play(card, color) {
    setChoosing(null);
    const uno = armed;
    setArmed(false);
    await act({ kind: "play", card: card.id, color, uno });
  }
  function tap(card) {
    if (!free) return;
    if (!card.ok) {
      sfx.nope();
      return setNope((n) => ({ id: card.id, key: (n?.key || 0) + 1 }));
    }
    if (card.c === "wild") setChoosing(card);
    else play(card);
  }
  /** Always the same button. It does the right thing, or says when to use it. */
  function pressUno() {
    if (over) return;
    if (shown.catchable === game.you) return act({ kind: "uno" });
    if (myTurn && hand.length === 2 && canPlay) {
      setArmed(true);
      sfx.pop();
      return say("Uno! Now play");
    }
    sfx.nope();
    say("Only at 1 card left");
  }

  const rows = [];
  for (let i = 0; i < hand.length; i += PER_ROW) rows.push(hand.slice(i, i + PER_ROW));
  const status = over || animating ? "" : !myTurn ? `${foe.subj} is playing…` : shown.canEnd ? (canPlay ? "Play the new card, or give the turn" : `Done! Give ${foe.obj} the turn`) : canPlay ? "Play a card" : "No match. Take a card!";
  const pile = COLOR[shown.color];

  return (
    <div>
      <div ref={tableRef} className="relative rounded-3xl overflow-hidden px-3 pt-3 pb-4 select-none" style={{ background: "radial-gradient(circle at 50% 38%,#A64A67,#55243A 80%)" }}>
        {/* whoever's side is lit has the turn */}
        <div aria-hidden="true" className="absolute inset-x-0 h-1/2 transition-all duration-500 pointer-events-none" style={{ top: myTurn ? "50%" : 0, opacity: over ? 0 : 1, background: `linear-gradient(${myTurn ? "to top" : "to bottom"}, rgba(255,226,150,.5), transparent 75%)` }} />

        <div className="relative flex items-start gap-3">
          <Avatar who={foeId} size={48} mood={shown.foeCount === 1 ? "wow" : "happy"} className="mt-1 ml-1" />
          <div data-spot="foe" className="flex-1 flex h-[74px]" aria-label={`${foe.subj} has ${shown.foeCount} cards`}>
            {(over && shown.foeHand ? shown.foeHand : Array.from({ length: Math.min(shown.foeCount, 12) }, () => null)).map((c, i, all) => (
              <span key={i} style={{ marginLeft: i ? Math.min(-22, 190 / all.length - 46) : 0 }}><Card back={!c} card={c} width={46} /></span>
            ))}
          </div>
          <span className="mt-2 grid place-items-center h-9 min-w-9 px-2 rounded-full bg-white font-ui text-base font-bold text-ink">{shown.foeCount}</span>
        </div>

        <div className="relative flex items-center justify-center gap-6 mt-4">
          <button data-spot="deck" onClick={() => free && shown.canDraw && act({ kind: "draw" })} disabled={!free || !shown.canDraw} aria-label="Take a card" className="relative rounded-xl">
            <Card back style={{ boxShadow: "3px 3px 0 #33141f, 6px 6px 0 #ffffff66" }} />
            {free && shown.canDraw && !canPlay && <span className="absolute -inset-2 rounded-2xl border-4 border-[#FFE296] animate-pulse" />}
          </button>
          <div data-spot="pile" className="relative" style={{ width: W, height: H }}>
            {shown.under.map((c, i) => <span key={`${c.id}-${i}`} className="absolute inset-0" style={{ transform: `rotate(${((c.id * 37) % 24) - 12}deg)`, filter: "brightness(.7)" }}><Card card={c} /></span>)}
            <span className="absolute inset-0"><Card card={shown.top} chosen={shown.top.c === "wild" ? shown.color : null} /></span>
          </div>
          {/* the colour to match, spelled out */}
          <div className="w-[74px] text-center" role="img" aria-label={`Colour now: ${pile.name}`}>
            <span className="mx-auto grid place-items-center h-14 w-14 rounded-full border-4 border-white shadow-lg transition-colors duration-300" style={{ background: pile.hex }}>
              <svg viewBox="-14 -14 28 28" width="34" height="34"><Shape color={shown.color} s={1.05} /></svg>
            </span>
            <span className="block font-ui text-base font-bold text-white mt-1">{pile.name}</span>
          </div>
        </div>

        <div className="relative flex items-center justify-center gap-2 mt-3 min-h-12">
          <p role="status" className="font-ui text-[15px] font-semibold text-white text-center">{status}</p>
          <button onClick={pressUno} className="absolute right-0 h-12 w-12 rounded-full bg-[#FFC926] border-[3px] border-white font-ui text-sm font-bold text-[#3A2500] shadow-[0_3px_0_#C98A00] active:translate-y-0.5 active:shadow-none">Uno!</button>
        </div>

        <div data-spot="mine" className="relative min-h-[128px] pt-4" role="group" aria-label="Your cards">
          {rows.map((row, ri) => {
            const step = Math.min(66, 250 / Math.max(1, row.length - 1));
            return (
              <div key={ri} className="flex justify-center" style={{ marginTop: ri ? -44 : 0 }}>
                {row.map((c, i) => {
                  const ok = free && c.ok;
                  return (
                    <button
                      key={c.id}
                      onClick={() => tap(c)}
                      aria-label={cardName(c) + (ok ? "" : ", can't be played now")}
                      className="relative rounded-xl transition-transform duration-200 focus-visible:outline-3 focus-visible:outline-white"
                      style={{ marginLeft: i ? step - W : 0, transform: `translateY(${ok ? -13 : 0}px)` }}
                    >
                      <span key={nope?.id === c.id ? nope.key : "still"} className="block" style={nope?.id === c.id ? { animation: "nope .12s 3" } : undefined}>
                        <Card card={c} style={ok ? { boxShadow: "0 0 0 3px #FFE296, 0 6px 14px rgba(0,0,0,.45)" } : undefined} />
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {flying && <Flying key={flying.id} card={flying.card} from={flying.from} to={flying.to} turn={flying.turn} />}
        {shout && <p key={shout.key} aria-live="polite" className="absolute inset-x-2 top-[34%] z-20 text-center font-hand text-5xl font-bold text-white pointer-events-none animate-[uno-shout_1.3s_ease-out_forwards]" style={{ textShadow: "0 3px 14px rgba(0,0,0,.7), 0 0 4px rgba(0,0,0,.6)" }}>{shout.text}</p>}
        {choosing && (
          <div role="dialog" aria-label="Pick a colour" className="absolute inset-0 z-30 grid place-items-center bg-black/60 animate-[fade-in_0.15s_ease-out]">
            <div className="text-center">
              <p className="font-hand text-4xl font-bold text-white mb-3">Pick a colour</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(COLOR).map(([id, c]) => (
                  <button key={id} onClick={() => play(choosing, id)} className="h-24 w-28 rounded-3xl border-4 border-white font-ui text-base font-bold active:scale-95" style={{ background: c.hex, color: id === "yellow" ? "#3A2500" : "#fff" }}>
                    <svg viewBox="-14 -14 28 28" width="36" height="36" className="mx-auto"><Shape color={id} s={1.05} /></svg>{c.name}
                  </button>
                ))}
              </div>
              <button onClick={() => setChoosing(null)} className="mt-4 font-ui text-sm text-white underline p-2">Back</button>
            </div>
          </div>
        )}
      </div>

      {!over && (
        <div className="mt-3 flex gap-2 min-h-14">
          {canCatch && <button onClick={() => act({ kind: "catch" })} className="flex-1 font-ui text-base font-bold bg-ink text-paper rounded-full">Catch {foe.obj}! No Uno 👀</button>}
          {myTurn && shown.canEnd && !animating && (
            <button onClick={() => { sfx.tap(); act({ kind: "end" }); }} disabled={busy} className="flex-[2] inline-flex items-center justify-center gap-3 font-ui text-base font-bold bg-rose text-paper rounded-full animate-[pop_0.3s_ease-out] disabled:opacity-60">
              Give {foe.obj} the turn <Avatar who={foeId} size={32} />
            </button>
          )}
          {!myTurn && !canCatch && <p className="flex-1 grid place-items-center font-ui text-sm text-ink/70">{foe.subj} will hand you the turn when {low(foe.subj)}&rsquo;s done</p>}
        </div>
      )}
    </div>
  );
}

function Flying({ card, from, to, turn }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.animate(
      [
        { transform: `translate(${from.x}px,${from.y}px) rotate(0) scale(.85)` },
        { transform: `translate(${(from.x + to.x) / 2}px,${(from.y + to.y) / 2 - 24}px) rotate(${turn / 2}deg) scale(1.2)`, offset: 0.5 },
        { transform: `translate(${to.x}px,${to.y}px) rotate(${turn}deg) scale(1)` },
      ],
      { duration: 400, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" }
    );
  }, [from, to, turn]);
  return (
    <span ref={ref} className="absolute left-0 top-0 z-10 pointer-events-none" style={{ transform: `translate(${from.x}px,${from.y}px)` }}>
      <Card card={card} back={!card} />
    </span>
  );
}
