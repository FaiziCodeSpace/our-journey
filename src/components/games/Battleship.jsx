"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle, Crosshair, Radar, Plane, Maximize2, Minimize2, Check } from "lucide-react";
import GameShell from "./GameShell";
import Reactions from "./Reactions";
import { useGame } from "./useGame";
import { useFullscreen } from "./useFullscreen";
import { SeaScene } from "./sea/SeaScene";
import { FLEET, randomFleet, shipCells } from "@/lib/games/battleship";
import { getOtherIdentity, names } from "@/lib/identity";
import { sfx, startSea, stopSea } from "@/lib/sfx";

const WEAPONS = [
  { id: "fire", label: "Missile", Icon: Crosshair },
  { id: "airstrike", label: "Airstrike", Icon: Plane },
  { id: "sonar", label: "Sonar", Icon: Radar },
];
const cellName = (c) => `${"ABCDEFGHIJ"[c.x]}${c.y + 1}`;
const low = (w) => (["He", "She", "His", "Her"].includes(w) ? w.toLowerCase() : w);
const sunkBy = (fleet, shots) => (fleet || []).filter((s) => shipCells(s).every((c) => shots.some((q) => q.x === c.x && q.y === c.y))).length;

export default function Battleship({ onExit, onToast }) {
  const api = useGame("battleship", onToast);
  const [animating, setAnimating] = useState(false);
  return (
    <GameShell title="Battleship" api={api} onExit={onExit} holdResult={api.game?.status === "over" && animating}>
      <Sea api={api} animating={animating} setAnimating={setAnimating} hint={api.message} />
    </GameShell>
  );
}

function Sea({ api, animating, setAnimating, hint }) {
  const { game, act, busy } = api;
  const { view } = game;
  const them = getOtherIdentity(game.you);
  const foe = names(them);
  const stageRef = useRef(null);
  const mainRef = useRef(null);
  const insetRef = useRef(null);
  const [scene, setScene] = useState(null);
  const [glError, setGlError] = useState(false);
  const [fleet, setFleet] = useState(randomFleet);
  const [target, setTarget] = useState(null);
  const [weapon, setWeapon] = useState("fire");
  const [big, setBig] = useState(false); // corner view enlarged by hand
  const [incoming, setIncoming] = useState(false); // ...or because we're under fire
  const [note, setNote] = useState(null);
  const [wide, setWide] = useState(false);
  const [full, toggleFull] = useFullscreen(stageRef, { landscape: true });

  const placing = view.phase === "setup" && !view.myFleet;
  const battle = view.phase === "battle";
  const over = game.status === "over";
  const myTurn = battle && !over && view.turn === game.you && !animating;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width / e.contentRect.height > 1.15));
    ro.observe(stageRef.current);
    startSea();
    return () => {
      ro.disconnect();
      stopSea();
    };
  }, []);

  const pick = useRef(null);
  useEffect(() => {
    pick.current = (c) => {
      if (weapon === "fire" && view.myShots.some((s) => s.x === c.x && s.y === c.y)) return sfx.nope();
      sfx.tap();
      setTarget(c);
    };
  });

  useEffect(() => {
    let s;
    try {
      s = new SeaScene(stageRef.current, { mainEl: mainRef.current, insetEl: insetRef.current, onTarget: (c) => pick.current?.(c), onFleet: setFleet });
    } catch (err) {
      console.error("[battleship] 3D failed:", err);
    }
    const t = setTimeout(() => (s ? setScene(s) : setGlError(true)), 0);
    return () => {
      clearTimeout(t);
      s?.dispose();
    };
  }, []);

  const myFleetRef = useRef(fleet);
  useEffect(() => {
    if (!scene) return;
    scene.show(battle ? "foe" : "mine");
    if (placing) scene.startSetup(myFleetRef.current);
    else scene.endSetup();
  }, [scene, placing, battle]);

  // Play what happened since last time, in order, then settle on the truth.
  const run = useRef({ scene: null });
  useEffect(() => {
    if (!scene) return;
    if (run.current.scene !== scene) run.current = { scene, seen: null, queue: [], busy: false };
    const r = run.current;
    r.latest = view;
    if (view.phase === "setup") {
      r.seen = 0;
      if (view.myFleet) scene.sync(view);
      return;
    }
    const newest = view.events.at(-1)?.id || 0;
    if (r.seen === null) {
      r.seen = newest; // opened mid-game: just show the board as it is
      scene.sync(view);
    }
    r.queue.push(...view.events.filter((e) => e.id > r.seen));
    r.seen = Math.max(r.seen, newest);
    if (r.busy) return;
    r.busy = true;
    (async () => {
      if (r.queue.length) setAnimating(true);
      while (r.queue.length && !scene.dead) {
        const e = r.queue.shift();
        const mine = e.by === game.you;
        setNote(null);
        if (!mine) {
          setIncoming(true);
          await new Promise((done) => setTimeout(done, 380)); // let the corner view grow first
        }
        await scene.play(e, mine);
        setNote({ text: describe(e, mine, names(them)), key: e.id });
        if (!mine) await new Promise((done) => setTimeout(done, 500));
        setIncoming(false);
      }
      r.busy = false;
      if (scene.dead) return;
      scene.sync(r.latest);
      setAnimating(false);
    })();
  }, [scene, view, game.you, them, setAnimating]);

  // A little chime when it becomes your turn, so you can look away.
  const wasMine = useRef(true);
  useEffect(() => {
    if (myTurn && !wasMine.current) sfx.turn();
    if (battle && !animating) wasMine.current = myTurn;
  }, [myTurn, battle, animating]);

  useEffect(() => {
    if (!scene) return;
    scene.allowAim(myTurn && !busy);
    scene.setTarget(myTurn ? target : null, weapon);
  }, [scene, myTurn, busy, target, weapon]);

  async function fire() {
    if (!target) return;
    const t = target;
    setTarget(null);
    if (!(await act({ kind: weapon, ...t }))) setTarget(t);
    else setWeapon("fire");
  }

  const headline = placing ? "Hide your ships"
    : view.phase === "setup" ? `Waiting for ${foe.obj} to hide…`
    : over && !animating ? (game.winner === game.you ? "You won! 🎉" : `${foe.subj} won 🏆`)
    : incoming ? "Incoming!"
    : animating ? "Missile away!"
    : myTurn ? (target ? `Aim: ${cellName(target)}` : "Your turn!") : `${foe.poss} turn…`;
  const large = incoming || big;
  const glass = "bg-black/50 text-white";

  return (
    <div>
      <div
        ref={stageRef}
        className={`overflow-hidden bg-[#0B5C86] select-none ${full ? "fixed inset-0 z-[90] h-full w-full" : "relative rounded-3xl h-[min(74svh,680px)] sm:h-[min(70vh,600px)]"}`}
      >
        <div className={`absolute inset-0 flex gap-2 p-2.5 pointer-events-none ${wide ? "flex-row" : "flex-col"}`}>
          <div className="flex-1 min-h-0 min-w-0 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <p role="status" className={`font-ui text-sm font-bold rounded-full px-4 py-2 whitespace-nowrap transition-colors ${myTurn ? "bg-[#FFC926] text-[#3A2500]" : incoming ? "bg-[#DE2C45] text-white" : glass}`}>{headline}</p>
              <span className="flex-1" />
              {battle && !(large && wide) && <Tally label={`${foe.poss} ships sunk`} n={sunkBy(view.foeFleet, view.myShots)} />}
              <Reactions api={api} />
              <button onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className={`pointer-events-auto shrink-0 h-10 w-10 grid place-items-center rounded-full ${glass}`}>{full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
            </div>
            <div ref={mainRef} className="flex-1 min-h-0" />
          </div>

          <div className={`relative flex gap-2 ${wide ? "w-[27%] max-w-64 min-w-44 flex-col justify-end" : placing ? "flex-col" : "h-[29%] flex-row"}`}>
            {/* your own fleet, always in view */}
            <div className={`relative ${wide ? "aspect-square min-h-0 mb-auto" : "w-[42%]"} ${battle ? "" : "hidden"}`}>
              <button
                ref={insetRef}
                onClick={() => setBig((b) => !b)}
                aria-label={large ? "Shrink your fleet" : "Enlarge your fleet"}
                className={`absolute z-10 pointer-events-auto rounded-md transition-all duration-300 ${incoming ? "outline-4 outline-[#DE2C45]" : "outline-2 outline-white/80"} ${wide ? "right-0 top-0" : "left-0 bottom-0"}`}
                style={large ? (wide ? { width: "215%", height: "150%" } : { width: "min(228%, 92vw)", height: "215%" }) : { width: "100%", height: "100%" }}
              >
                <span className={`absolute left-2 top-2 font-ui text-[11px] font-bold rounded-full px-2 py-0.5 ${glass}`}>Your fleet{sunkBy(view.myFleet, view.foeShots) ? ` · ${sunkBy(view.myFleet, view.foeShots)} lost` : ""}</span>
              </button>
            </div>

            {placing && (
              <div className="pointer-events-auto space-y-2">
                <p className={`font-ui text-xs text-center rounded-full px-3 py-1.5 ${glass}`}>Drag to move, tap to turn. A hit = shoot again!</p>
                <div role="group" aria-label="Game mode" className="grid grid-cols-2 gap-2">
                  {[["classic", "Classic", "Missiles only"], ["power", "Power-ups", "Plus sonar and a jet"]].map(([id, name, text]) => (
                    <button key={id} onClick={() => act({ kind: "mode", mode: id })} aria-pressed={view.mode === id} disabled={view.foeReady} className={`rounded-2xl px-3 py-2 text-left ${view.mode === id ? "bg-white text-ink" : glass}`}>
                      <span className="flex items-center gap-1 font-ui text-sm font-bold">{name}{view.mode === id && <Check size={14} />}</span>
                      <span className="block font-ui text-[11px] leading-tight opacity-85">{text}</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { const f = randomFleet(); sfx.tap(); setFleet(f); scene?.setFleet(f); }} aria-label="Shuffle ships" className="h-12 px-4 rounded-full bg-white text-ink"><Shuffle size={18} /></button>
                  <button onClick={() => { myFleetRef.current = fleet; act({ kind: "ready", ships: fleet }); }} disabled={busy} className="flex-1 h-12 font-ui text-base font-bold bg-rose text-paper rounded-full disabled:opacity-60">I&rsquo;m ready</button>
                </div>
                {view.foeReady && <p className="font-ui text-xs font-bold text-white text-center">{foe.subj} is ready and waiting!</p>}
              </div>
            )}

            {battle && !over && (
              <div className={`flex flex-col gap-2 justify-end transition-opacity ${wide ? "" : "flex-1"} ${large ? "opacity-0" : "pointer-events-auto"}`} inert={large}>
                {view.mode === "power" && (
                  <div role="group" aria-label="Weapon" className="grid grid-cols-3 gap-1.5">
                    {WEAPONS.map(({ id, label, Icon }) => {
                      const left = id === "fire" ? null : view.powers[id];
                      return (
                        <button key={id} onClick={() => { sfx.tap(); setWeapon(id); }} disabled={left === 0} aria-pressed={weapon === id} className={`flex flex-col items-center gap-0.5 rounded-2xl py-2 font-ui text-[11px] font-bold disabled:opacity-40 ${weapon === id ? "bg-white text-ink" : glass}`}>
                          <Icon size={18} />{label}{left != null && ` ${left}`}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button onClick={fire} disabled={!myTurn || !target || busy} className="h-14 font-ui text-xl font-bold bg-[#DE2C45] text-white rounded-full shadow-[0_4px_0_#8E1428] active:translate-y-1 active:shadow-none disabled:bg-[#33485A] disabled:text-white/70 disabled:shadow-none transition">
                  {weapon === "sonar" ? "Scan" : weapon === "airstrike" ? "Send jet" : "Fire!"}
                </button>
              </div>
            )}
            {over && !animating && full && (
              <div className="pointer-events-auto flex-1 flex flex-col justify-end gap-2">
                <button onClick={() => act({ kind: "rematch" })} className="h-14 font-ui text-base font-bold bg-rose text-paper rounded-full">Play again</button>
              </div>
            )}
          </div>
        </div>

        {[note, hint].filter(Boolean).map((n) => <p key={n.key} className={`absolute left-1/2 top-16 -translate-x-1/2 z-20 w-max max-w-[86%] text-center font-hand text-3xl font-bold rounded-2xl px-5 py-1 pointer-events-none animate-[note_2.6s_ease-out_forwards] ${glass}`}>{n.text}</p>)}
        {glError && <p className="absolute inset-0 grid place-items-center text-center px-8 font-ui text-sm text-white">This browser can&rsquo;t show 3D. Update Chrome, or close other tabs and reopen the game.</p>}
      </div>
      {!full && battle && !over && <p className="font-ui text-xs text-ink/65 text-center mt-2">Tap your fleet to enlarge it. Full screen turns the game sideways on your phone.</p>}
    </div>
  );
}

function Tally({ n, label }) {
  return (
    <span role="img" aria-label={`${label}: ${n} of ${FLEET.length}`} className="flex gap-1 rounded-full bg-black/50 px-3 py-2.5">
      {FLEET.map((f, i) => <span key={f.id} className={`h-2.5 w-2.5 rounded-full ${i < n ? "bg-[#FF5A6B]" : "bg-white/40"}`} />)}
    </span>
  );
}

function describe(e, mine, foe) {
  if (e.kind === "sonar") {
    if (!mine) return `${foe.subj} scanned your sea…`;
    return e.count ? `${e.count} ship square${e.count === 1 ? "" : "s"} hiding there!` : "Nothing hiding there";
  }
  const sunk = e.cells.find((c) => c.sunk)?.sunk;
  if (sunk) return `${mine ? "You" : foe.subj} sank ${mine ? low(foe.poss) : "your"} ${FLEET.find((f) => f.id === sunk.id).name}!`;
  const hits = e.cells.filter((c) => c.hit).length;
  if (hits) return hits > 1 ? `${hits} direct hits!${mine ? " Go again 🔥" : ""}` : mine ? "Hit! Go again 🔥" : "We're hit! 🔥";
  return mine ? "Splash! Missed 💦" : `${foe.subj} missed! 😌`;
}
