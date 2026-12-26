"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SmilePlus, X } from "lucide-react";
import Avatar from "../Avatar";
import { EMOTES } from "@/lib/games/emotes";
import { getOtherIdentity } from "@/lib/identity";
import { sfx } from "@/lib/sfx";

/**
 * Emoji for every game. Tap one: it bursts on both screens and both phones
 * play its sound. Yours shows at once, theirs arrives with the next update.
 *   strip: a row under the game      otherwise: a button that opens a tray
 */
export default function Reactions({ api, strip = false }) {
  const { game, send } = api;
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState([]);
  const seen = useRef(null);
  const last = useRef(0);

  const burst = useCallback((who, emote) => {
    if (!EMOTES[emote]) return;
    const key = Math.random();
    sfx[emote]();
    setShown((s) => [...s.slice(-4), { key, who, emote, spot: Math.random() }]);
    setTimeout(() => setShown((s) => s.filter((x) => x.key !== key)), 2600);
  }, []);

  const incoming = game?.foeEmotes;
  const you = game?.you;
  useEffect(() => {
    if (!incoming) return;
    if (seen.current === null) {
      seen.current = new Set(incoming.map((e) => e.id)); // just opened: skip old ones
      return;
    }
    const fresh = incoming.filter((e) => !seen.current.has(e.id));
    fresh.forEach((e) => seen.current.add(e.id));
    fresh.forEach((e, i) => setTimeout(() => burst(getOtherIdentity(you), e.e), i * 450));
  }, [incoming, you, burst]);

  const tap = useCallback((emote, at) => {
    if (at - last.current < 350) return; // no emoji machine guns
    last.current = at;
    burst(you, emote);
    setOpen(false);
    send({ kind: "emote", emote });
  }, [burst, send, you]);

  if (!game) return null;
  const buttons = <Emoji onTap={tap} />;

  return (
    <>
      {strip ? (
        <div role="group" aria-label="Reactions" className="mt-3 grid grid-cols-6 justify-items-center gap-y-2 sm:flex sm:justify-center sm:gap-2">{buttons}</div>
      ) : (
        <div className="relative shrink-0 pointer-events-auto">
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Reactions" className="h-10 w-10 grid place-items-center rounded-full bg-black/50 text-white">{open ? <X size={18} /> : <SmilePlus size={19} />}</button>
          {open && <div role="group" aria-label="Reactions" className="absolute right-0 top-12 z-30 grid grid-cols-4 gap-2 rounded-3xl bg-black/60 p-3 w-max animate-[fade-in_0.15s_ease-out]">{buttons}</div>}
        </div>
      )}
      <div aria-live="polite" className="fixed inset-0 z-[96] pointer-events-none overflow-hidden">
        {shown.map((s) => (
          <div key={s.key} className="absolute top-[38%] emote-in" style={{ [s.who === you ? "left" : "right"]: `${8 + s.spot * 20}%` }}>
            <span className={`block text-[84px] leading-none emote-${s.emote}`}>{EMOTES[s.emote].e}</span>
            <Avatar who={s.who} size={34} className="absolute -bottom-2 -right-2" />
          </div>
        ))}
      </div>
    </>
  );
}

function Emoji({ onTap }) {
  return Object.entries(EMOTES).map(([id, { e, name }]) => (
    <button key={id} onClick={(ev) => onTap(id, ev.timeStamp)} aria-label={`Send ${name}`} title={name} className="shrink-0 h-11 w-11 grid place-items-center rounded-full bg-white text-[26px] leading-none shadow-[0_2px_0_rgba(74,53,64,0.18)] active:scale-125 transition-transform">{e}</button>
  ));
}
