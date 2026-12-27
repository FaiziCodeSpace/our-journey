"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { IDENTITY_META, getOtherIdentity, names } from "@/lib/identity";

const loading = () => <p className="font-ui text-sm text-ink/60 text-center py-20">Opening the game…</p>;
const SCREENS = {
  battleship: dynamic(() => import("./Battleship"), { ssr: false, loading }),
  uno: dynamic(() => import("./Uno"), { ssr: false, loading }),
  water: dynamic(() => import("./StillWater"), { ssr: false, loading }),
  back: dynamic(() => import("./Backrooms"), { ssr: false, loading }),
  know: dynamic(() => import("./KnowMe"), { ssr: false, loading }),
};

const GAMES = [
  { id: "water", name: "Still Water", text: "It can't see you. Don't touch the water. Seven levels, together.", bg: "radial-gradient(circle at 78% 35%,#39575C,#0B1518 70%)", art: "👁️", coop: true },
  { id: "back", name: "Backrooms", text: "Five floors down is the way out. New rooms every run. You need each other.", bg: "linear-gradient(160deg,#D9C46A,#8A7630 60%,#3B3214)", art: "🚪", coop: true },
  { id: "battleship", name: "Battleship", text: "Hide your fleet, hunt theirs. In 3D, with missiles.", bg: "linear-gradient(150deg,#0F3B57,#2B7A9B)", art: "🚢" },
  { id: "uno", name: "Uno", text: "Match, skip, +4 the one you love.", bg: "conic-gradient(from 200deg at 75% 40%,#D6455D,#F0A92E,#2FA37C,#3B7FD9,#D6455D)", art: "🃏" },
  { id: "know", name: "How Well Do You Know Me?", text: "500 questions. Pick in secret, reveal together.", bg: "linear-gradient(150deg,#B5384F,#EC7FA9)", art: "💘" },
];

export default function GamesHub({ viewer, game, setGame, onToast }) {
  const [info, setInfo] = useState({});
  const foe = getOtherIdentity(viewer);

  useEffect(() => {
    if (game) return;
    const load = () =>
      document.visibilityState !== "hidden" &&
      fetch("/api/games").then((r) => (r.ok ? r.json() : null)).then((d) => d && setInfo(d)).catch(() => {});
    const t = setTimeout(load, 0);
    const poll = setInterval(load, 4000);
    return () => {
      clearTimeout(t);
      clearInterval(poll);
    };
  }, [game]);

  const Screen = SCREENS[game];
  if (Screen) return <Screen onExit={() => setGame(null)} onToast={onToast} />;

  return (
    <div className="max-w-3xl mx-auto">
      <h2 className="font-hand text-4xl text-ink mb-4">Game night</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {GAMES.map((g, i) => {
          const s = info[g.id];
          return (
            <li key={g.id} className={i === GAMES.length - 1 && i % 2 === 0 ? "sm:col-span-2" : ""}>
              <button
                onClick={() => setGame(g.id)}
                className="relative w-full min-h-40 overflow-hidden rounded-2xl p-5 text-left text-white shadow-[3px_5px_0_rgba(74,53,64,0.15)] hover:-translate-y-0.5 transition-transform"
                style={{ background: g.bg }}
              >
                <span aria-hidden="true" className="absolute right-4 bottom-1 text-7xl opacity-90">{g.art}</span>
                <span className="absolute inset-0 bg-gradient-to-r from-black/45 to-transparent" />
                <span className="relative block max-w-[75%]">
                  <span className="block font-hand text-3xl leading-tight">{g.name}</span>
                  <span className="block font-ui text-sm mt-1">{g.text}</span>
                  <span className="block font-ui text-xs font-semibold mt-3">
                    {s?.foeWaiting ? `🟢 ${names(foe).subj} is in there now!` : s?.status === "playing" ? "Game in progress, tap to continue" : s && g.coop ? (s.stats.draw ? `Escaped together ${s.stats.draw} time${s.stats.draw === 1 ? "" : "s"}` : "Nobody has made it out yet") : s ? `You ${s.stats[viewer]} – ${s.stats[foe]} ${IDENTITY_META[foe].label}` : "Not played yet"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
