"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Ear, Eye, Heart, Maximize2, Minimize2, Settings2, Wifi } from "lucide-react";
import CornerNote, { Steps } from "./CornerNote";
import GameShell from "./GameShell";
import Reactions from "./Reactions";
import Avatar from "../Avatar";
import { useGame } from "./useGame";
import { useFullscreen } from "./useFullscreen";
import { KeyHints, MouseSpeed, useMouseLook } from "./useMouseLook";
import { World, LEVELS } from "./water/World";
import { Link } from "./water/net";
import { getOtherIdentity, names } from "@/lib/identity";

const SOFT_KEY = "memory-lane:soft-scares";
const VIEW_KEY = "memory-lane:water-first-person";
const saved = (k) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
};
const keep = (k, v) => {
  try {
    localStorage.setItem(k, v ? "1" : "0");
  } catch {}
};
const low = (w) => (["He", "She"].includes(w) ? w.toLowerCase() : w);

export default function StillWater({ onExit, onToast }) {
  const api = useGame("water", onToast);
  return (
    <GameShell title="Still Water" api={api} onExit={onExit} coop holdResult>
      <Hall api={api} />
    </GameShell>
  );
}

function Hall({ api }) {
  const { game, act, send } = api;
  const { view, you } = game;
  const foeId = getOtherIdentity(you);
  const foe = names(foeId);
  const over = game.status === "over";
  const stageRef = useRef(null);
  const [full, toggleFull] = useFullscreen(stageRef, { landscape: true });
  const [ready, setReady] = useState(false); // tapped to begin: sound needs a tap
  const [world, setWorld] = useState(null);
  const [link, setLink] = useState(null);
  const [failed, setFailed] = useState(false);
  const [hud, setHud] = useState({ live: {} });
  const [soft, setSoft] = useState(() => saved(SOFT_KEY));
  const [first, setFirst] = useState(() => saved(VIEW_KEY));
  const [menu, setMenu] = useState(false);
  const live = hud.live;

  // The world outlives renders, so give it the newest helpers through a ref.
  const calls = useRef({});
  useEffect(() => {
    calls.current = { act, send };
  }, [act, send]);
  const startAt = useRef(view.level);
  const softRef = useRef(soft);

  useEffect(() => {
    if (!ready) return;
    let w;
    const post = async (action) => {
      try {
        const res = await fetch("/api/games/water", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
        return res.ok ? res.json() : null;
      } catch {
        return null;
      }
    };
    const l = new Link({ you, post, onSnap: (s) => w?.onSnap(s), onEvent: (e) => w?.onEvent(e) });
    try {
      w = new World(stageRef.current, {
        you, link: l, soft: softRef.current,
        hud: (patch) => setHud((h) => ({ ...h, ...patch })),
        report: (a) => (a.kind === "level" ? calls.current.act(a) : calls.current.send(a)),
      });
      w.start(Math.min(startAt.current, LEVELS.length - 1));
    } catch (err) {
      console.error("[still water] 3D failed:", err);
    }
    const t = setTimeout(() => {
      setLink(l);
      if (w) setWorld(w);
      else setFailed(true);
    }, 0);
    return () => {
      clearTimeout(t);
      l.close();
      w?.dispose();
    };
  }, [ready, you]);

  const { foeSignal } = game;
  useEffect(() => {
    link?.signal(foeSignal);
  }, [link, foeSignal]);

  useEffect(() => {
    startAt.current = view.level;
    if (world && !world.dead && !over && world.index !== view.level) world.load(view.level);
  }, [world, view.level, over]);

  // Started over from the ending or the menu
  const wasOver = useRef(over);
  useEffect(() => {
    if (wasOver.current && !over) world?.load(view.level);
    wasOver.current = over;
  }, [over, world, view.level]);

  useEffect(() => {
    if (!world || world.dead) return;
    world.setView(first);
    world.setSoft(soft);
  }, [world, first, soft]);

  const toggleView = useCallback(() => setFirst((f) => {
    keep(VIEW_KEY, !f);
    return !f;
  }), []);
  const throwOne = useCallback(() => world?.throwStone(), [world]);
  const mouse = useMouseLook(stageRef, world, { active: ready && !over && !menu && !failed, onClick: throwOne });
  const { locked } = mouse;
  useEffect(() => {
    if (world && !world.dead) world.setFreeLook(locked);
  }, [world, locked]);
  useKeys(world, toggleView);

  return (
    <div>
      <div ref={stageRef} className={`overflow-hidden bg-[#070d0e] text-white select-none [-webkit-touch-callout:none] ${full ? "fixed inset-0 z-[90] h-full w-full" : "relative rounded-3xl h-[min(76svh,680px)] sm:h-[min(72vh,620px)]"}`}>
        {/* film: dark edges, grain, and red as it gets close */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at center,transparent 42%,rgba(0,0,0,.82) 108%)" }} />
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ opacity: Math.max(0, (live.tension || 0) - 0.3) * 0.95, background: "radial-gradient(ellipse at center,transparent 38%,rgba(120,0,8,.75) 112%)" }} />
        <div aria-hidden="true" className="absolute inset-[-50%] pointer-events-none water-grain" />

        {world && !over && !hud.scare && <Controls world={world} live={live} mouse={mouse} />}

        <div className="absolute inset-x-0 top-0 z-30 p-3 flex items-start gap-2 pointer-events-none">
          <div className="flex-1 min-w-0 flex flex-col items-start gap-2">
            {world && !over && !live.paused && !hud.scare ? <Notes hud={hud} live={live} foe={foe} /> : !hud.scare && <p className="font-ui text-xs font-semibold text-white/85 bg-black/45 rounded-full px-3 py-2 w-fit">Level {view.level + 1} of {LEVELS.length}</p>}
          </div>
          <Reactions api={api} />
          <button onClick={() => setMenu((m) => !m)} aria-label="Game settings" aria-expanded={menu} className="pointer-events-auto h-10 w-10 grid place-items-center rounded-full bg-black/50"><Settings2 size={18} /></button>
          <button onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className="pointer-events-auto h-10 w-10 grid place-items-center rounded-full bg-black/50">{full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
        </div>

        {menu && <button aria-label="Close settings" onClick={() => setMenu(false)} className="absolute inset-0 z-[35] cursor-default" />}
        {menu && (
          <div className="absolute right-3 top-16 z-40 w-64 rounded-2xl bg-[#101a1b] border border-white/15 p-2 font-ui text-sm">
            <Toggle on={first} label="See through your eyes" hint="Much scarier" onClick={toggleView} />
            <MouseSpeed mouse={mouse} />
            <Toggle on={soft} label="Gentle scares" hint="No sudden face or scream" onClick={() => { keep(SOFT_KEY, !soft); softRef.current = !soft; setSoft(!soft); }} />
            <button onClick={async () => { if (!window.confirm("Start again from level 1, for both of you?")) return; setMenu(false); await act({ kind: "restart" }); }} className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-white/10">Start again from level 1</button>
            <p className="flex items-center gap-2 px-3 py-2 text-xs text-white/65"><Wifi size={14} /> {live.direct ? "Connected directly to each other" : "Connected through the server"}</p>
          </div>
        )}

        <div aria-hidden="true" className="absolute inset-0 bg-black pointer-events-none transition-opacity duration-700" style={{ opacity: hud.fade && !over ? 1 : 0 }} />
        {hud.scare && <div aria-hidden="true" className="absolute inset-0 pointer-events-none water-scare" />}

        {world && !over && live.paused && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-black/65 text-center px-6 pointer-events-none">
            <div>
              <Avatar who={foeId} size={64} mood="think" />
              <p className="font-hand text-3xl font-bold mt-3">{game.foeOnline ? `Finding ${foe.obj} in the dark…` : `Waiting for ${foe.obj}`}</p>
              <p className="font-ui text-sm text-white/75">{game.foeOnline ? `${foe.subj} needs to tap "Go in" too` : "Nothing moves until you're both here"}</p>
            </div>
          </div>
        )}

        {!ready && !over && <Intro onGo={() => { setReady(true); mouse.grab(); }} level={view.level} foe={foe} />}
        {over && <Dawn view={view} you={you} foe={foe} foeId={foeId} onAgain={() => act({ kind: "rematch" })} />}
        {failed && <p className="absolute inset-0 grid place-items-center text-center px-8 font-ui text-sm">This browser can&rsquo;t show 3D. Update Chrome, or close other tabs and reopen the game.</p>}
      </div>
      {!full && <p className="font-ui text-xs text-ink/65 text-center mt-2">Full screen and headphones make this one a lot better.</p>}
    </div>
  );
}

/** Everything the game has to tell you, in the top left corner. */
function Notes({ hud, live, foe }) {
  const { title } = hud;
  const he = low(foe.subj);
  let note = null;
  if (hud.lost) note = live.chase ? (
    <CornerNote key="lost" stay tone="alert" title="It got you">You&rsquo;ll wake up beside {foe.obj} in a moment. {foe.subj} has to keep running.</CornerNote>
  ) : (
    <CornerNote key="lost" stay tone="alert" title="It got you">
      <Steps items={[`Tell ${foe.obj} to reach your pink heart. That brings you back.`, `If ${he} can't, you go back to the start in ${Math.max(0, 16 - (live.lostFor || 0))}s.`]} />
    </CornerNote>
  );
  else if (live.wet) note = <CornerNote key="wet" stay tone="alert" title="Get out of the water!">Push towards a stone and tap Jump.</CornerNote>;
  else if (live.mateLost) note = live.chase ? (
    <CornerNote key="mate" stay tone="alert" title={`It got ${foe.obj}`}>Keep running! {foe.subj} wakes up beside you.</CornerNote>
  ) : (
    <CornerNote key="mate" stay tone="alert" title={`It got ${foe.obj}`}>
      <Steps items={[`Go to the pink heart: ${live.heart} m, ${live.behind ? "behind you" : "ahead"}.`, `Stand on its stone and ${he}'s back.`, "Don't fall in, or you both start the level again."]} />
    </CornerNote>
  );
  else if (live.button) {
    const text = {
      other: `Stay on it. ${foe.subj} needs to stand on the other button.`,
      hold: `Stay here. The bridge falls if you leave before ${he} crosses.`,
      yours: `${foe.subj}'s on a button. Stand on the other one.`,
      cross: `${foe.subj}'s holding the bridge up. Go across!`,
      both: "Two buttons open this gate. One each, at the same time.",
    }[live.button];
    const short = { other: "Stay on the button", hold: "Hold the bridge", yours: "Take the other button", cross: "Cross the bridge", both: "Two buttons, one each" }[live.button];
    note = <CornerNote key={live.button} short={short}>{text}</CornerNote>;
  } else if (live.atExit) note = <CornerNote key="exit" short={`Wait for ${foe.obj}`}>You made it. Wait here for {foe.obj}.</CornerNote>;
  else if (live.found) note = <CornerNote key="stone">You found a stone to throw.</CornerNote>;
  return (
    <>
      {title && <CornerNote key={title.key} title={title.name} short={`Level ${title.n} of ${LEVELS.length}`} hidden={!!note && (hud.lost || live.wet || live.mateLost)}>{title.line}</CornerNote>}
      {note}
    </>
  );
}

function Toggle({ on, label, hint, onClick }) {
  return (
    <button role="switch" aria-checked={on} onClick={onClick} className="w-full flex items-center gap-3 text-left rounded-xl px-3 py-2.5 hover:bg-white/10">
      <span className="flex-1"><span className="block">{label}</span><span className="block text-xs text-white/65">{hint}</span></span>
      <span className={`h-6 w-10 rounded-full p-0.5 transition-colors ${on ? "bg-[#ff7fb0]" : "bg-white/25"}`}><span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-4" : ""}`} /></span>
    </button>
  );
}

function Intro({ onGo, level, foe }) {
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-[radial-gradient(circle_at_50%_20%,#1d3335,#060b0c_70%)]">
      <div className="min-h-full grid place-items-center p-6 text-center">
        <div className="max-w-sm">
          <h3 className="font-hand text-6xl font-bold">Still Water</h3>
          <p className="font-ui text-sm text-white/80 mt-2 mb-5">Something lives in this flooded hall. It has no eyes, but it hears every splash.</p>
          <ul className="text-left font-ui text-sm space-y-3 mb-6">
            <li><strong>Stay out of the water.</strong> It only hears water. On the stones you&rsquo;re safe.</li>
            <li><strong>If you fall in, climb out fast.</strong> It has to run around the stones to reach you.</li>
            <li><strong>Pick up loose stones and throw them.</strong> It runs to the splash instead of you.</li>
            <li><strong>Buttons need both of you.</strong> Yellow ones open gates, purple ones hold up bridges.</li>
            <li><strong>If it takes {foe.obj},</strong> run to the pink heart to bring {foe.obj} back.</li>
          </ul>
          <button onClick={onGo} className="font-ui text-lg font-bold bg-[#ff7fb0] text-[#2b0d18] px-10 py-3.5 rounded-full">{level ? `Go in, level ${level + 1}` : "Go in"}</button>
          <p className="font-ui text-xs text-white/65 mt-4">Has dark rooms, loud screams and flickering light. You can turn on gentle scares in the settings.</p>
        </div>
      </div>
    </div>
  );
}

function Dawn({ view, you, foe, foeId, onAgain }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center text-center overflow-y-auto text-[#4A3540] p-6" style={{ background: "linear-gradient(#7FB6E0,#FFD9B0 52%,#FFB48F 68%,#E98FA0)" }}>
      <div className="animate-[rise-in_1s_ease-out]">
        <div className="flex justify-center items-center gap-2 mb-3"><Avatar who={you} size={78} mood="love" /><Heart className="text-rose animate-[heartbeat_1.4s_ease-in-out_infinite]" fill="currentColor" /><Avatar who={foeId} size={78} mood="love" /></div>
        <h3 className="font-hand text-5xl font-bold">You got out, together</h3>
        <p className="font-ui text-sm mt-2">It caught you {view.falls[you]} time{view.falls[you] === 1 ? "" : "s"} and {foe.obj} {view.falls[foeId]}.</p>
        <p className="font-ui text-sm">You saved {foe.obj} {view.saves[you]} time{view.saves[you] === 1 ? "" : "s"}. {foe.subj} saved you {view.saves[foeId]}.</p>
        <button onClick={onAgain} className="mt-5 font-ui text-base font-bold bg-rose text-paper px-8 py-3 rounded-full">Go back in</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ controls */
function useKeys(world, toggleView) {
  useEffect(() => {
    if (!world) return;
    const down = new Set();
    const apply = () => {
      const has = (...k) => k.some((c) => down.has(c));
      const x = (has("KeyD", "ArrowRight") ? 1 : 0) - (has("KeyA", "ArrowLeft") ? 1 : 0);
      const z = (has("KeyS", "ArrowDown") ? 1 : 0) - (has("KeyW", "ArrowUp") ? 1 : 0);
      const n = Math.hypot(x, z) || 1;
      world.steer(x / n, z / n, has("ShiftLeft", "ShiftRight"));
    };
    const onDown = (e) => {
      if (e.target.closest?.("input,textarea")) return;
      if (/^(Key[WASDEFV]|Arrow|Space|Shift)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Space") world.jump();
      else if (e.code === "KeyE" || e.code === "KeyF") world.throwStone();
      else if (e.code === "KeyV") toggleView();
      down.add(e.code);
      apply();
    };
    const onUp = (e) => {
      down.delete(e.code);
      apply();
    };
    const clear = () => {
      down.clear();
      apply();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
    };
  }, [world, toggleView]);
}

/** Phone: left thumb moves, right thumb looks, two buttons. Computer: mouse and keys. */
function Controls({ world, live, mouse }) {
  const [stick, setStick] = useState(null);
  const touches = useRef(new Map());

  const start = useCallback((e) => {
    if (e.pointerType !== "mouse") e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const moving = [...touches.current.values()].some((t) => t.move);
    const move = e.pointerType !== "mouse" && x < r.width * 0.45 && !moving;
    touches.current.set(e.pointerId, { move, x: e.clientX, y: e.clientY });
    if (move) setStick({ x, y, dx: 0, dy: 0 });
  }, []);
  const drag = useCallback((e) => {
    const t = touches.current.get(e.pointerId);
    if (!t) return;
    if (e.pointerType === "mouse" && !e.buttons) return void touches.current.delete(e.pointerId);
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (t.move) {
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 48);
      world.steer((dx / d) * k, (dy / d) * k, false);
      setStick((s) => s && { ...s, dx: (dx / d) * k * 48, dy: (dy / d) * k * 48 });
    } else {
      const speed = e.pointerType === "mouse" ? 0.0042 : 0.0062;
      world.turnView(dx * speed, dy * speed * 0.8);
      t.x = e.clientX;
      t.y = e.clientY;
    }
  }, [world]);
  const end = useCallback((e) => {
    const t = touches.current.get(e.pointerId);
    touches.current.delete(e.pointerId);
    if (t?.move) {
      world.steer(0, 0, false);
      setStick(null);
    }
  }, [world]);

  const loud = Math.max(live.noise || 0, live.tension || 0);
  return (
    <>
      <div onPointerDown={start} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} data-look="" className="absolute inset-0 touch-none" aria-hidden="true">
        {stick ? (
          <span className="absolute h-28 w-28 -ml-14 -mt-14 rounded-full border-2 border-white/30 bg-white/5" style={{ left: stick.x, top: stick.y }}>
            <span className="absolute left-1/2 top-1/2 h-12 w-12 -ml-6 -mt-6 rounded-full bg-white/45" style={{ transform: `translate(${stick.dx}px,${stick.dy}px)` }} />
          </span>
        ) : (
          <span className="absolute left-10 bottom-12 h-24 w-24 rounded-full border-2 border-white/20 grid place-items-center font-ui text-xs text-white/50 pointer-coarse:grid pointer-fine:hidden">move</span>
        )}
      </div>

      <div className="absolute left-1/2 bottom-4 -translate-x-1/2 flex items-center gap-2 pointer-events-none" role="img" aria-label={`Danger: ${Math.round(loud * 100)}%`}>
        <Ear size={16} className={loud > 0.6 ? "text-[#ff6b6b]" : "text-white/70"} />
        <span className="flex gap-[3px]">{Array.from({ length: 9 }, (_, i) => <span key={i} className="w-1.5 rounded-full transition-colors" style={{ height: 6 + i * 1.6, background: loud * 9 > i ? (i > 5 ? "#ff5252" : i > 2 ? "#ffd166" : "#9be7c4") : "rgba(255,255,255,.2)" }} />)}</span>
      </div>
      <KeyHints mouse={mouse} keys={[["WASD", "move"], ["Space", "jump"], live.stones > 0 && ["Click", "throw a stone"], ["V", "change view"], ["H", "help"], ["Tab", "free the mouse"]]} />

      <button onPointerDown={(e) => { e.preventDefault(); world.throwStone(); }} disabled={!live.stones} aria-label={`Throw a stone, ${live.stones || 0} left`} className="absolute right-32 bottom-8 h-16 w-16 rounded-full bg-black/45 border-2 border-[#ff7fb0] touch-none active:scale-90 transition-transform disabled:opacity-35 pointer-fine:right-5 pointer-fine:h-14 pointer-fine:w-14">
        <svg viewBox="0 0 24 24" width="30" height="30" className="mx-auto" aria-hidden="true"><path d="M4 15 6 8l6-3 6 3 2 6-4 5H8z" fill="#d8cfc8" stroke="#ff7fb0" strokeWidth="1.6" strokeLinejoin="round" /><path d="m6 8 5 3 7-3M11 11l-1 8M11 11l9 3" stroke="#8d8380" strokeWidth="1.2" fill="none" /></svg>
        <span className="absolute -right-1 -top-1 h-6 w-6 grid place-items-center rounded-full bg-[#ff7fb0] text-[#2b0d18] font-ui text-xs font-bold">{live.stones || 0}</span>
      </button>
      <button onPointerDown={(e) => { e.preventDefault(); world.jump(); }} aria-label="Jump" className="absolute right-5 bottom-10 h-24 w-24 rounded-full bg-white/20 border-2 border-white/60 font-ui text-lg font-bold touch-none active:scale-90 active:bg-white/40 transition-transform pointer-fine:hidden">Jump</button>
      {live.mate > 12 && !live.mateLost && !live.paused && <p className="absolute right-4 top-16 font-ui text-xs text-white/75 pointer-events-none flex items-center gap-1"><Eye size={13} /> {live.mate} m apart</p>}
    </>
  );
}
