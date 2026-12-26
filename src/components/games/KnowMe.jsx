"use client";

import { useEffect, useRef, useState } from "react";
import GameShell from "./GameShell";
import HeartRain from "../HeartRain";
import Avatar from "../Avatar";
import { useGame } from "./useGame";
import { names, getOtherIdentity, IDENTITY_META } from "@/lib/identity";
import { say } from "@/lib/games/questions";
import { sfx } from "@/lib/sfx";

const low = (w) => (["He", "She", "His", "Her"].includes(w) ? w.toLowerCase() : w);

export default function KnowMe({ onExit, onToast }) {
  const api = useGame("know", onToast);
  const { game } = api;
  return (
    <GameShell title="How Well Do You Know Me?" api={api} onExit={onExit} fullscreen recap={game?.view?.recap && <Recap game={game} />}>
      {game?.status === "playing" && <Round key={game.view.i} api={api} />}
    </GameShell>
  );
}

const whoLabel = (who, you) => {
  if (who === you) return "You";
  const { obj } = names(who);
  return obj.charAt(0).toUpperCase() + obj.slice(1);
};

/** One line that says exactly what to do, so nobody has to work it out. */
function instructions(about, you, foe) {
  if (about === "both") return `Who fits best? Both pick. Match ${foe.obj} and you both get a point!`;
  if (about === you) return `This one is about you. Just tell the truth, ${low(foe.subj)} is trying to guess it.`;
  return `This one is about ${foe.obj}. Pick what you think ${low(foe.subj)} will say.`;
}

function Round({ api }) {
  const { game, act, busy } = api;
  const { view, offset } = game;
  const you = game.you;
  const foeId = getOtherIdentity(you);
  const foe = names(foeId);
  const aboutMe = view.about === you;
  const isWho = view.kind === "who";
  const read = (t) => say(t, { about: view.about, reader: you });
  const [left, setLeft] = useState(null); // ms until both phones flip together

  const offsetRef = useRef(offset);
  useEffect(() => {
    offsetRef.current = offset;
  }, [offset]);
  useEffect(() => {
    if (!view.revealAt) return;
    let lastSecond = null;
    const t = setInterval(() => {
      const ms = view.revealAt - (Date.now() + offsetRef.current); // the server's clock, not this phone's
      setLeft(ms);
      const s = Math.ceil(ms / 1000);
      if (s !== lastSecond && s > 0 && s <= 3) sfx.tick();
      lastSecond = s;
      if (ms <= -1600) clearInterval(t);
    }, 50);
    return () => clearInterval(t);
  }, [view.revealAt]);

  const both = view.revealAt != null;
  const flipped = both && left != null && left <= 0;
  const match = both && view.mine === view.theirs;
  useEffect(() => {
    if (flipped) (match ? sfx.match : sfx.miss)();
  }, [flipped, match]);

  const count = left == null ? 3 : Math.min(3, Math.max(1, Math.ceil(left / 1000)));
  const mood = !both ? "happy" : !flipped ? "think" : match ? "love" : "wow";
  const label = (o) => (o.who ? whoLabel(o.who, you) : read(o.t));

  const cards = [
    { id: you, title: isWho ? "You said" : aboutMe ? "The truth" : "Your guess", pick: view.mine },
    { id: foeId, title: isWho ? `${foe.subj} said` : aboutMe ? `${foe.poss} guess` : "The truth", pick: view.theirs },
  ];
  const verdict = isWho
    ? match ? "You two agree! 💞" : "You don't agree 😂 Defend yourselves!"
    : match ? (aboutMe ? `${foe.subj} knows you! 💘` : `You know ${foe.obj}! 💘`)
    : aboutMe ? `Not quite! Tell ${foe.obj} why 😄` : `Oops! Ask ${foe.obj} about it 😅`;

  return (
    <div className="relative rounded-3xl border border-blush bg-gradient-to-b from-baby-pink to-paper p-4 sm:p-7 overflow-hidden">
      <div className="flex items-center gap-3 mb-4">
        <Score who={you} label="You" points={view.score[you]} done={view.mine != null} mood={mood} />
        <ol className="flex-1 flex justify-center gap-1.5" aria-label={`Question ${view.i + 1} of ${view.total}`}>
          {Array.from({ length: view.total }, (_, i) => (
            <li key={i} className={`h-2.5 rounded-full transition-all ${i === view.i ? "w-5 bg-rose" : i < view.i ? "w-2.5 bg-rose/50" : "w-2.5 bg-white"}`} />
          ))}
        </ol>
        <Score who={foeId} label={foe.subj} points={view.score[foeId]} done={view.theirsIn} mood={mood} flip />
      </div>

      <div className="rounded-3xl bg-white px-5 py-5 text-center shadow-[0_6px_0_rgba(181,56,79,0.10)] mb-4">
        {isWho && <span className="block text-5xl mb-1" aria-hidden="true">{view.emoji}</span>}
        <h3 className="font-ui font-bold text-xl sm:text-2xl leading-snug text-ink">{isWho ? view.text : read(view.text)}</h3>
        <p className="font-ui text-sm text-ink/70 mt-2">{instructions(view.about, you, foe)}</p>
      </div>

      {!both && (
        <>
          <div className={`grid gap-3 ${view.options.length === 2 || view.options.length === 4 ? "grid-cols-2" : ""}`}>
            {view.options.map((o, i) => {
              const mine = view.mine === i;
              return (
                <button
                  key={i}
                  onClick={() => { sfx.pop(); act({ kind: "answer", option: i, round: view.i }); }}
                  disabled={view.mine != null || busy}
                  aria-pressed={mine}
                  className={`min-h-28 rounded-3xl border-[3px] px-2 py-3 flex flex-col items-center justify-center gap-1.5 text-center transition active:scale-95 ${mine ? "border-rose bg-white animate-[pop_0.3s_ease-out]" : view.mine != null ? "border-transparent bg-white/50 opacity-50" : "border-transparent bg-white shadow-[0_5px_0_rgba(181,56,79,0.14)] hover:border-blush"}`}
                >
                  {o.who ? <Avatar who={o.who} size={60} className="my-1" /> : <span className="text-4xl leading-none" aria-hidden="true">{o.e}</span>}
                  <span className="font-ui font-bold text-[15px] leading-tight text-ink">{label(o)}</span>
                </button>
              );
            })}
          </div>
          <p role="status" className="font-ui text-sm font-semibold text-rose text-center mt-4 h-5">
            {view.mine != null ? `Locked in 🔒 Waiting for ${foe.obj}…` : view.theirsIn ? `${foe.subj} has picked. Your turn!` : ""}
          </p>
        </>
      )}

      {both && (
        <div className="text-center">
          <div className="grid grid-cols-2 gap-3 mb-3" style={{ perspective: 1000 }}>
            {cards.map((c) => {
              const o = view.options[c.pick];
              return (
                <div key={c.id} className="relative h-48 transition-transform duration-700 ease-[cubic-bezier(.3,1.5,.5,1)]" style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "none" }}>
                  <div className="absolute inset-0 rounded-3xl grid place-items-center text-7xl text-white font-hand font-bold" style={{ backfaceVisibility: "hidden", background: IDENTITY_META[c.id].color }}>
                    <span key={count} className="animate-[pop_0.35s_ease-out]">{flipped ? "" : count}</span>
                  </div>
                  <div className={`absolute inset-0 rounded-3xl border-4 bg-white p-2 flex flex-col items-center justify-center gap-1.5 ${match ? "border-green-600" : "border-blush"}`} style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
                    <span className="font-ui text-xs font-semibold text-ink/65">{c.title}</span>
                    {flipped && (o.who ? <Avatar who={o.who} size={66} className="my-1" /> : <span className="text-5xl leading-none" aria-hidden="true">{o.e}</span>)}
                    <span className="font-ui font-bold text-base leading-tight text-ink">{flipped ? label(o) : ""}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p role="status" className="font-hand font-bold text-3xl leading-tight text-rose min-h-10">{flipped ? verdict : "Both picked! Ready…"}</p>
          <div className={`mt-2 transition-opacity duration-300 ${flipped ? "" : "opacity-0 pointer-events-none"}`}>
            <button onClick={() => act({ kind: "next", round: view.i })} disabled={busy || !(left < -1500)} className="font-ui text-base font-bold bg-rose text-paper px-8 py-3 rounded-full disabled:opacity-50">
              {view.i + 1 === view.total ? "See our result" : "Next one"}
            </button>
          </div>
        </div>
      )}

      {flipped && match && <HeartRain />}
    </div>
  );
}

function Score({ who, label, points, done, mood, flip }) {
  return (
    <div className={`flex items-center gap-2.5 ${flip ? "flex-row-reverse" : ""}`}>
      <span className="relative">
        <Avatar who={who} size={46} mood={mood} />
        {done && <span className="absolute -bottom-1 -right-1 h-5 w-5 grid place-items-center rounded-full bg-green-600 text-white text-[11px] font-bold">✓</span>}
      </span>
      <span className={flip ? "text-right" : ""}>
        <span className="block font-ui text-[11px] text-ink/70">{label}</span>
        <span className="block font-ui text-xl font-bold leading-none text-ink">{points}</span>
      </span>
    </div>
  );
}

function Recap({ game }) {
  const { recap } = game.view;
  const you = game.you;
  const played = recap.filter((r) => r.answers.me != null && r.answers.her != null);
  const right = played.filter((r) => r.match).length;
  const pct = played.length ? Math.round((right / played.length) * 100) : 0;
  const title = pct >= 80 ? "Basically one person 💞" : pct >= 50 ? "You really know each other 🥰" : pct >= 30 ? "Lots left to discover 😊" : "Time for a long call 📞😂";
  const label = (r, i) => {
    const o = r.options[i];
    if (o.who) return whoLabel(o.who, you);
    return `${o.e} ${say(o.t, { about: r.about, reader: you })}`;
  };
  return (
    <div className="mt-3 text-left">
      <p className="text-center font-hand font-bold text-3xl text-ink">{title}</p>
      <div className="relative h-7 rounded-full bg-baby-pink my-3 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-[#EC7FA9] to-rose" style={{ width: `${Math.max(8, pct)}%` }} />
        <span className="absolute inset-0 grid place-items-center font-ui text-xs font-bold text-ink">{right} of {played.length} matched</span>
      </div>
      <ul className="space-y-2">
        {played.map((r, i) => (
          <li key={i} className={`rounded-2xl px-4 py-3 ${r.match ? "bg-baby-pink" : "bg-white border border-blush"}`}>
            <span className="block font-ui text-sm font-bold text-ink">{r.kind === "who" ? r.text : say(r.text, { about: r.about, reader: you })}</span>
            <span className="block font-ui text-sm text-ink/75">
              {r.match ? `Both: ${label(r, r.answers.me)}` : r.about === "both" ? `You: ${label(r, r.answers[you])} · ${names(getOtherIdentity(you)).subj}: ${label(r, r.answers[getOtherIdentity(you)])}` : `Truth: ${label(r, r.answers[r.about])} · Guess: ${label(r, r.answers[getOtherIdentity(r.about)])}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
