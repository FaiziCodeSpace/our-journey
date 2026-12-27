"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Volume2, VolumeX, Flag, BellRing, Maximize2, Minimize2 } from "lucide-react";
import { IDENTITY_META, getOtherIdentity, names } from "@/lib/identity";
import Reactions from "./Reactions";
import { useFullscreen } from "./useFullscreen";
import { isMuted, setMuted, sfx } from "@/lib/sfx";

/** Everything the games share: score bar, waiting room, result. */
export default function GameShell({ title, api, onExit, holdResult = false, recap, fullscreen = false, coop = false, children }) {
  const { game, act, offline } = api;
  const rootRef = useRef(null);
  const [full, toggleFull] = useFullscreen(rootRef);
  const [muted, mute] = useState(isMuted);
  const foe = game && IDENTITY_META[getOtherIdentity(game.you)];
  const who = game && names(getOtherIdentity(game.you));
  const foeId = game && getOtherIdentity(game.you);
  const over = game?.status === "over" && !holdResult;

  const prev = useRef(null);
  useEffect(() => {
    if (!game) return;
    if (prev.current === "lobby" && game.status === "playing") sfx.start();
    prev.current = game.status;
  }, [game]);
  const winner = game?.winner;
  const you = game?.you;
  useEffect(() => {
    if (over) (winner === you || winner === "draw" ? sfx.win : sfx.lose)();
  }, [over, winner, you]);

  async function invite() {
    if (await act({ kind: "invite" })) api.tell(`Called ${who.obj} 📣`);
  }

  return (
    <div ref={rootRef} className={full ? "scrapbook-bg fixed inset-0 z-[90] h-full w-full overflow-y-auto p-3" : ""}>
    <div className={`max-w-3xl mx-auto ${full ? "min-h-full flex flex-col justify-center" : ""}`}>
      <div className="flex items-center gap-2 mb-3">
        <button onClick={onExit} aria-label="Back to games" className="h-10 w-10 grid place-items-center rounded-full bg-paper border border-blush text-ink"><ArrowLeft size={18} /></button>
        <div className="flex-1 min-w-0">
          <h2 className="font-hand text-2xl sm:text-3xl leading-none text-ink truncate">{title}</h2>
          {game && (
            <p className="font-ui text-xs text-ink/70 flex items-center gap-1.5 mt-0.5">
              <span className={`h-2 w-2 rounded-full ${game.foeOnline ? "bg-green-500" : "bg-ink/25"}`} />
              {who.subj} {game.foeOnline ? "is here" : "is away"}{!coop && ` · You ${game.stats[game.you]} – ${game.stats[foeId]} ${foe.label}`}
            </p>
          )}
        </div>
        {game?.status === "playing" && !coop && (
          <button onClick={() => window.confirm("Give up this game?") && act({ kind: "forfeit" })} aria-label="Give up" className="h-10 w-10 grid place-items-center rounded-full bg-paper border border-blush text-ink/70"><Flag size={16} /></button>
        )}
        {fullscreen && (
          <button onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className="h-10 w-10 grid place-items-center rounded-full bg-paper border border-blush text-ink/70">{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
        )}
        <button
          onClick={() => { setMuted(!muted); mute(!muted); }}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
          className="h-10 w-10 grid place-items-center rounded-full bg-paper border border-blush text-ink/70"
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>

      {offline && <p role="status" className="mb-3 rounded-lg bg-rose/10 text-rose font-ui text-xs px-3 py-2">Connection lost. Reconnecting…</p>}
      {game?.status === "playing" && !game.foeOnline && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-paper border border-blush px-3 py-2">
          <p className="font-ui text-xs text-ink/75">{who.subj} stepped away. The game is saved and will wait.</p>
          <button onClick={invite} className="shrink-0 font-ui text-xs font-semibold text-rose">Call back</button>
        </div>
      )}

      {!game && <p className="font-ui text-sm text-ink/60 text-center py-20">Opening the game…</p>}

      {game?.status === "lobby" && (
        <div className="rounded-2xl border border-blush bg-paper/95 px-6 py-14 text-center">
          <div className="flex items-center justify-center gap-5 mb-6">
            <span className="h-16 w-16 rounded-full grid place-items-center text-2xl text-white shadow-lg" style={{ background: IDENTITY_META[game.you].color }}>✓</span>
            <span className="text-2xl animate-[heartbeat_1.2s_ease-in-out_infinite]">❤️</span>
            <span className="h-16 w-16 rounded-full border-[3px] border-dashed animate-[spin_7s_linear_infinite]" style={{ borderColor: foe.color }} />
          </div>
          <p className="font-hand text-3xl text-ink">{game.foeOnline ? "Starting…" : `Waiting for ${who.obj}…`}</p>
          <p className="font-ui text-sm text-ink/70 mt-1 mb-6">It starts by itself as soon as you&rsquo;re both here.</p>
          <button onClick={invite} className="inline-flex items-center gap-2 font-ui text-sm font-semibold bg-rose text-paper px-5 py-3 rounded-full"><BellRing size={16} /> Call {who.obj} to play</button>
        </div>
      )}

      {game?.view && children}
      {fullscreen && game && <Reactions api={api} strip />}

      {over && (
        <div className="mt-4 rounded-2xl border border-blush bg-paper p-6 text-center animate-[rise-in_0.4s_ease-out]">
          <p className="font-hand text-4xl text-rose">
            {coop ? "You both made it out 🌅" : game.winner === "draw" ? "It's a tie! 💞" : game.winner === game.you ? "You won! 🎉" : `${who.subj} won this one 🏆`}
          </p>
          {recap}
          <button onClick={() => act({ kind: "rematch" })} className="mt-4 font-ui text-sm font-semibold bg-rose text-paper px-6 py-3 rounded-full">Play again</button>
        </div>
      )}
    </div>
      {/* the page's own messages can't show over full screen, so repeat them */}
      {full && api.message && <p key={api.message.key} role="status" className="fixed left-1/2 bottom-6 -translate-x-1/2 z-[95] w-max max-w-[90vw] text-center font-ui text-xs font-semibold bg-ink text-paper px-4 py-2 rounded-full pointer-events-none animate-[note_3.2s_ease-out_forwards]">{api.message.text}</p>}
    </div>
  );
}
