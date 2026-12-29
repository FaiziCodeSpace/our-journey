"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Ear, Flashlight, Heart, MapPin, Maximize2, Minimize2, Send, Settings2, Wifi } from "lucide-react";
import CornerNote, { Brief, Steps } from "./CornerNote";
import GameShell from "./GameShell";
import Reactions from "./Reactions";
import Avatar from "../Avatar";
import { useGame } from "./useGame";
import { useFullscreen } from "./useFullscreen";
import { KeyHints, MouseSpeed, useMouseLook } from "./useMouseLook";
import { World, FLOORS } from "./back/World";
import { drawSymbol } from "./back/scene";
import { SYMBOLS } from "./back/maze";
import { Link } from "./water/net";
import { getOtherIdentity, names } from "@/lib/identity";

const SOFT_KEY = "memory-lane:soft-scares";
const saved = () => {
  try {
    return localStorage.getItem(SOFT_KEY) === "1";
  } catch {
    return false;
  }
};
const ORDINAL = ["1st", "2nd", "3rd", "4th"];

export default function Backrooms({ onExit, onToast }) {
  const api = useGame("back", onToast);
  return (
    <GameShell title="Backrooms" api={api} onExit={onExit} coop holdResult>
      <Rooms api={api} />
    </GameShell>
  );
}

function Rooms({ api }) {
  const { game, act, send } = api;
  const { view, you } = game;
  const foeId = getOtherIdentity(you);
  const foe = names(foeId);
  const over = game.status === "over";
  const stageRef = useRef(null);
  const mapRef = useRef(null);
  const [full, toggleFull] = useFullscreen(stageRef, { landscape: true });
  const [ready, setReady] = useState(false);
  const [world, setWorld] = useState(null);
  const [link, setLink] = useState(null);
  const [failed, setFailed] = useState(false);
  const [hud, setHud] = useState({ live: {} });
  const [soft, setSoft] = useState(saved);
  const [menu, setMenu] = useState(false);
  const { live, said } = hud;

  const calls = useRef({});
  useEffect(() => {
    calls.current = { act, send };
  }, [act, send]);
  const begin = useRef(view);
  const softRef = useRef(soft);

  useEffect(() => {
    if (!ready) return;
    let w;
    const post = async (action) => {
      try {
        const res = await fetch("/api/games/back", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
        return res.ok ? res.json() : null;
      } catch {
        return null;
      }
    };
    const l = new Link({ you, post, onSnap: (s) => w?.onSnap(s), onEvent: (e) => w?.onEvent(e) });
    try {
      w = new World(stageRef.current, {
        you, link: l, soft: softRef.current, map: mapRef.current,
        hud: (patch) => setHud((h) => ({ ...h, ...patch })),
        report: (a) => (a.kind === "level" ? calls.current.act(a) : calls.current.send(a)),
      });
      w.start(Math.min(begin.current.level, FLOORS.length - 1), begin.current.seed);
    } catch (err) {
      console.error("[backrooms] 3D failed:", err);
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

  // a new floor, or a whole new run
  const { level, seed } = view;
  useEffect(() => {
    begin.current = { level, seed };
    if (world && !world.dead && !over && (world.index !== level || world.seed !== seed)) world.load(level, seed);
  }, [world, level, seed, over]);
  useEffect(() => {
    if (world && !world.dead) world.setSoft(soft);
  }, [world, soft]);

  const pad = !!hud.pad;
  const use = useCallback(() => world?.use(), [world]);
  const mouse = useMouseLook(stageRef, world, { active: ready && !over && !menu && !failed && !pad, onClick: use });
  const { grab } = mouse;
  const closePad = useCallback(() => {
    setHud((h) => ({ ...h, pad: false }));
    grab();
  }, [grab]);
  useKeys(world, pad, live);
  const playing = world && !over && !live.paused;

  return (
    <div>
      <div ref={stageRef} className={`overflow-hidden bg-[#14120a] text-white select-none [-webkit-touch-callout:none] ${full ? "fixed inset-0 z-[90] h-full w-full" : "relative rounded-3xl h-[min(76svh,680px)] sm:h-[min(72vh,620px)]"}`}>
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,.7) 112%)" }} />
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ opacity: Math.max(0, (live.tension || 0) - 0.4), background: "radial-gradient(ellipse at center,transparent 38%,rgba(120,0,8,.8) 112%)" }} />
        <div aria-hidden="true" className="absolute inset-[-50%] pointer-events-none water-grain" />

        {world && !over && !hud.scare && <Controls world={world} live={live} mouse={mouse} />}

        <div className="absolute inset-x-0 top-0 z-30 p-3 flex items-start gap-2 pointer-events-none">
          <div className="flex-1 min-w-0 flex flex-col items-start gap-2">
            <canvas ref={mapRef} width={240} height={240} aria-label="Map of the rooms you have both walked through" className={`h-24 w-24 lg:h-32 lg:w-32 rounded-xl bg-black/50 ${world && !over ? "" : "hidden"}`} />
            {playing && !hud.scare && <Notes hud={hud} live={live} world={world} foe={foe} />}
          </div>
          <Reactions api={api} />
          <button onClick={() => setMenu((m) => !m)} aria-label="Game settings" aria-expanded={menu} className="pointer-events-auto h-10 w-10 grid place-items-center rounded-full bg-black/50"><Settings2 size={18} /></button>
          <button onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className="pointer-events-auto h-10 w-10 grid place-items-center rounded-full bg-black/50">{full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
        </div>

        {menu && <button aria-label="Close settings" onClick={() => setMenu(false)} className="absolute inset-0 z-[35] cursor-default" />}
        {menu && (
          <div className="absolute right-3 top-16 z-40 w-64 rounded-2xl bg-[#1b190f] border border-white/15 p-2 font-ui text-sm">
            <button role="switch" aria-checked={soft} onClick={() => { try { localStorage.setItem(SOFT_KEY, soft ? "0" : "1"); } catch {} softRef.current = !soft; setSoft(!soft); }} className="w-full flex items-center gap-3 text-left rounded-xl px-3 py-2.5 hover:bg-white/10">
              <span className="flex-1"><span className="block">Gentle scares</span><span className="block text-xs text-white/65">No sudden face or scream</span></span>
              <span className={`h-6 w-10 rounded-full p-0.5 transition-colors ${soft ? "bg-[#e0b83c]" : "bg-white/25"}`}><span className={`block h-5 w-5 rounded-full bg-white transition-transform ${soft ? "translate-x-4" : ""}`} /></span>
            </button>
            <MouseSpeed mouse={mouse} />
            <button onClick={async () => { if (!window.confirm("Start a new run from floor 1, for both of you?")) return; setMenu(false); await act({ kind: "restart" }); }} className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-white/10">New run from floor 1</button>
            <p className="flex items-center gap-2 px-3 py-2 text-xs text-white/65"><Wifi size={14} /> {live.direct ? "Connected directly to each other" : "Connected through the server"}</p>
          </div>
        )}

        {playing && !hud.scare && said && (
          <div className="absolute right-3 top-16 z-20 max-w-[60%] pointer-events-none"><Brief key={said.key}><Said said={said} foe={foe} /></Brief></div>
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-black pointer-events-none transition-opacity duration-700" style={{ opacity: hud.fade && !over ? 1 : 0 }} />
        {hud.scare && <div aria-hidden="true" className="absolute inset-0 pointer-events-none water-scare" />}
        {playing && hud.pad && <Keypad notes={live.notes} onTry={(c) => world.tryCode(c)} onKey={() => world.audio.key()} onClose={closePad} />}

        {world && !over && live.paused && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-black/65 text-center px-6 pointer-events-none">
            <div>
              <Avatar who={foeId} size={64} mood="think" />
              <p className="font-hand text-3xl font-bold mt-3">{live.met && game.foeOnline ? `Reconnecting to ${foe.obj}…` : game.foeOnline ? `Looking for ${foe.obj}…` : `Waiting for ${foe.obj}`}</p>
              <p className="font-ui text-sm text-white/75">{live.met && game.foeOnline ? "Everything is frozen until you're both back" : game.foeOnline ? `${foe.subj} needs to tap "Go in" too` : "Nothing moves until you're both here"}</p>
            </div>
          </div>
        )}

        {!ready && !over && <Intro onGo={() => { setReady(true); mouse.grab(); }} level={level} foe={foe} />}
        {over && <Outside view={view} you={you} foe={foe} foeId={foeId} onAgain={() => act({ kind: "rematch" })} />}
        {failed && <p className="absolute inset-0 grid place-items-center text-center px-8 font-ui text-sm">This browser can&rsquo;t show 3D. Update Chrome, or close other tabs and reopen the game.</p>}
      </div>
      {!full && <p className="font-ui text-xs text-ink/65 text-center mt-2">Best in full screen with headphones, and on a call with {foe.obj}.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ what to do now */
/** What this floor wants from you: the words, the few that stay, and when to say it again. */
function objective(live, foe) {
  const he = foe.subj.toLowerCase();
  const n = `${live.count}/${live.need}`;
  if (live.chase) return { id: "run", text: "Follow the green arrows and don't stop.", short: "Follow the arrows" };
  if (live.open) return live.atExit ? { id: "wait", text: `You made it. Wait here for ${foe.obj}.`, short: `Wait for ${foe.obj}` } : { id: "open", text: "The exit is open. Get there together. It's the green dot on the map once one of you has found it.", short: "Get to the exit" };
  if (live.goal === "fuse") return { id: "fuse", text: "Find the 4 glowing fuses. They're shared, so split up if you dare.", short: `Fuses ${n}` };
  if (live.goal === "code") return { id: "code", text: `Find 4 numbers on the walls and type them in at the exit. You can read half of them, ${he} reads the rest.`, short: "Find the numbers" };
  if (live.goal === "lever") return live.holding ? { id: "holding", text: `It springs back in 5 seconds. ${foe.subj} must pull the same colour now!`, short: "Same colour, now!" }
    : live.mateHold ? { id: "twin", text: `${foe.subj} just pulled a lever. Pull the other one of that colour!`, short: "Pull its twin" }
    : { id: "lever", text: "Each lever has a twin of the same colour. Stand at one each and pull them together.", short: `Levers ${n}` };
  return live.symbol >= 0 ? { id: "read", text: `Tell ${foe.obj} this symbol, or tap it to send it. Stay here so the board stays on.`, short: `Read it to ${foe.obj} ${n}` }
    : live.boardOn ? { id: "turn", text: `${foe.subj} can see the board. Turn the valve ${he} tells you.`, short: `Valves ${n}` }
    : { id: "valve", text: "One of you finds the board and reads it out. The other turns the valves in that order.", short: `Valves ${n}` };
}

/** Everything the game has to tell you, in the top left corner under the map. */
function Notes({ hud, live, world, foe }) {
  const { title } = hud;
  const he = foe.subj.toLowerCase();
  const goal = objective(live, foe);
  let note = null;
  if (hud.lost) note = live.chase ? (
    <CornerNote key="lost" stay tone="alert" title="It got you">You&rsquo;ll wake up beside {foe.obj} in a moment. {foe.subj} has to keep running.</CornerNote>
  ) : live.revive > 0 ? (
    <CornerNote key="help" stay title={`${foe.subj}'s helping you up`}>{Math.round(live.revive * 100)}%. {foe.subj} has to stay close.</CornerNote>
  ) : (
    <CornerNote key="lost" stay tone="alert" title="It got you">
      <Steps items={[`Tell ${foe.obj} to come and stand beside you for 2 seconds.`, `${foe.subj} can see you on the map, ${live.mate} m away.`, `If ${he} can't, you go back to the start in ${Math.max(0, 30 - live.lostFor)}s.`]} />
    </CornerNote>
  );
  else if (live.mateLost) note = live.chase ? (
    <CornerNote key="mate" stay tone="alert" title={`It got ${foe.obj}`}>Keep running! {foe.subj} wakes up beside you.</CornerNote>
  ) : live.helping > 0 ? (
    <CornerNote key="helping" stay title={`Helping ${foe.obj} up`}>{Math.round(live.helping * 100)}%. Stay close.</CornerNote>
  ) : (
    <CornerNote key="mate" stay tone="alert" title={`It got ${foe.obj}`}>
      <Steps items={[`Find ${foe.obj} on the map: ${live.mate} m away.`, `Stand beside ${foe.obj} for 2 seconds.`, "Be careful. If it gets you too, the floor starts again."]} />
    </CornerNote>
  );
  return (
    <>
      {!note && live.goal === "code" && !live.open && (
        <div className="flex gap-1.5">
          {ORDINAL.map((o, i) => {
            const n = live.notes?.[i];
            return n == null ? (
              <span key={o} className="h-9 w-9 grid place-items-center rounded-lg bg-black/45 border border-dashed border-white/30 font-ui text-xs text-white/65">{o}</span>
            ) : (
              <button key={o} onClick={() => sendNumber(world, live, i)} aria-label={`Send: the ${o} number is ${n}`} className="pointer-events-auto relative h-9 w-9 grid place-items-center rounded-lg bg-[#fff4cf] text-[#2a2410] font-ui text-lg font-bold active:scale-90">{n}<Send size={11} className="absolute right-0.5 bottom-0.5 opacity-60" /></button>
            );
          })}
        </div>
      )}
      {!note && live.symbol >= 0 && (
        <button onClick={() => sendSymbol(world, live)} aria-label={`Send: turn the ${SYMBOLS[live.symbol]}`} className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-[#0b2a2c] border border-[#7dffe6]/60 px-3 py-1.5 font-ui text-sm font-semibold active:scale-95"><Glyph n={live.symbol} colour="#7dffe6" /> {SYMBOLS[live.symbol]} <Send size={14} /></button>
      )}
      {title && <CornerNote key={title.key} title={`Floor ${title.n}: ${title.name}`} hidden={!!note}>{title.line}</CornerNote>}
      <CornerNote key={`${title?.key}-${goal.id}`} short={goal.short} hidden={!!note}>{goal.text}</CornerNote>
      {note}
      {!note && live.staring && <p className="font-ui text-xs font-semibold text-[#ffd9d2] pl-1 [text-shadow:0_1px_4px_#000]">Don&rsquo;t look away</p>}
    </>
  );
}

function sendNumber(world, live, i) {
  const n = live.goal === "code" && !live.open ? live.notes?.[i] : null;
  if (n != null) world.say({ text: `The ${ORDINAL[i]} number is ${n}` });
}
function sendSymbol(world, live) {
  if (live.symbol >= 0) world.say({ text: `Turn the ${SYMBOLS[live.symbol]}`, symbol: live.symbol });
}

function Glyph({ n, colour = "#fff", size = 30 }) {
  const ref = useRef(null);
  useEffect(() => {
    const g = ref.current.getContext("2d");
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = colour;
    drawSymbol(g, n, 32, 33, 25);
  }, [n, colour]);
  return <canvas ref={ref} width={64} height={64} style={{ width: size, height: size }} aria-hidden="true" />;
}

function Said({ said, foe }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl bg-white text-[#2a2410] px-3 py-2 font-ui text-sm font-semibold shadow-lg">
      {said.symbol != null && <Glyph n={said.symbol} colour="#0f5a55" />}
      {said.who ? `${foe.subj}: ${said.text}` : said.text}
    </p>
  );
}

function Keypad({ notes, onTry, onKey, onClose }) {
  const [code, setCode] = useState("");
  const press = (n) => {
    onKey();
    const next = (code + n).slice(0, 4);
    if (next.length < 4) return setCode(next);
    onTry(next);
    setCode("");
  };
  // type it on a keyboard too
  const keys = useRef(null);
  useEffect(() => {
    keys.current = { press, back: () => setCode((c) => c.slice(0, -1)), onClose };
  });
  useEffect(() => {
    const onDown = (e) => {
      if (/^[0-9]$/.test(e.key)) keys.current.press(Number(e.key));
      else if (e.key === "Backspace") keys.current.back();
      else if (e.key === "Escape" || e.code === "KeyE") keys.current.onClose();
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, []);
  return (
    <div role="dialog" aria-label="Door code" className="absolute inset-0 z-[36] grid place-items-center bg-black/55" onClick={onClose}>
      <div className="rounded-2xl bg-[#23261f] border border-white/20 p-4 flex gap-4 items-center" onClick={(e) => e.stopPropagation()}>
        <div className="text-center">
          <p aria-live="polite" className="font-mono text-3xl tracking-[.3em] bg-black/60 text-[#58ff9a] rounded-lg pl-4 pr-1 py-2 w-40">{code.padEnd(4, "·")}</p>
          <p className="font-ui text-xs text-white/70 mt-2 w-40">Your numbers: {ORDINAL.map((o, i) => (notes?.[i] != null ? `${o} is ${notes[i]}` : null)).filter(Boolean).join(", ") || "none yet"}</p>
          <button onClick={onClose} className="mt-3 font-ui text-sm rounded-full border border-white/30 px-4 py-2">Close</button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} onClick={() => press(n)} className="h-11 w-11 rounded-lg bg-white/15 font-ui text-lg font-bold active:bg-white/35">{n}</button>)}
          <button onClick={() => { onKey(); setCode(code.slice(0, -1)); }} aria-label="Delete" className="h-11 w-11 rounded-lg bg-white/10 font-ui text-sm">←</button>
          <button onClick={() => press(0)} className="h-11 w-11 rounded-lg bg-white/15 font-ui text-lg font-bold active:bg-white/35">0</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ before and after */
function Intro({ onGo, level, foe }) {
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-[radial-gradient(circle_at_50%_10%,#a8924066,transparent_60%),#17140a]">
      <div className="min-h-full grid place-items-center p-6 text-center">
        <div className="max-w-sm">
          <h3 className="font-hand text-6xl font-bold text-[#f2dd8a]">Backrooms</h3>
          <p className="font-ui text-sm text-white/80 mt-2 mb-5">You fell through a wall that wasn&rsquo;t there. Five floors down is the way out, and the rooms are different every time.</p>
          <ul className="text-left font-ui text-sm space-y-3 mb-6">
            <li><strong>Every floor needs both of you.</strong> You&rsquo;ll each know things {foe.subj.toLowerCase()} doesn&rsquo;t, so talk.</li>
            <li><strong>Tap a clue to send it</strong> to {foe.poss.toLowerCase()} screen if you&rsquo;re not on a call.</li>
            <li><strong>The pin button</strong> drops a light {foe.subj.toLowerCase()} can see through walls.</li>
            <li><strong>If something gets {foe.obj},</strong> stand beside {foe.obj} to help {foe.obj} up.</li>
          </ul>
          <button onClick={onGo} className="font-ui text-lg font-bold bg-[#f2dd8a] text-[#2a2410] px-10 py-3.5 rounded-full">{level ? `Go in, floor ${level + 1}` : "Go in"}</button>
          <p className="font-ui text-xs text-white/65 mt-4">Has dark rooms, screams and flickering light. You can turn on gentle scares in the settings.</p>
        </div>
      </div>
    </div>
  );
}

function Outside({ view, you, foe, foeId, onAgain }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center text-center overflow-y-auto text-[#2f4a3a] p-6" style={{ background: "linear-gradient(#8FD0F5,#DDF3FF 55%,#A9D98B 55.5%,#6FB45E)" }}>
      <div className="rounded-3xl bg-white/85 px-8 py-6 animate-[rise-in_1s_ease-out]">
        <div className="flex justify-center items-center gap-2 mb-3"><Avatar who={you} size={74} mood="love" /><Heart className="text-rose animate-[heartbeat_1.4s_ease-in-out_infinite]" fill="currentColor" /><Avatar who={foeId} size={74} mood="love" /></div>
        <h3 className="font-hand text-5xl font-bold">Real grass. You&rsquo;re out!</h3>
        <p className="font-ui text-sm mt-2">Something caught you {view.falls[you]} time{view.falls[you] === 1 ? "" : "s"}, and {foe.obj} {view.falls[foeId]}.</p>
        <p className="font-ui text-sm">You helped {foe.obj} up {view.saves[you]} time{view.saves[you] === 1 ? "" : "s"}. {foe.subj} helped you {view.saves[foeId]}.</p>
        <button onClick={onAgain} className="mt-5 font-ui text-base font-bold bg-[#2f6b45] text-white px-8 py-3 rounded-full">New run, new rooms</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ controls */
function useKeys(world, typing, live) {
  const now = useRef(live);
  useEffect(() => {
    now.current = live;
  }, [live]);
  useEffect(() => {
    if (!world || typing) return;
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
      if (/^(Key[WASDEFQR]|Digit[1-4]|Arrow|Space|Shift)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyE" || e.code === "Space") world.use();
      else if (e.code === "KeyF") world.toggleTorch();
      else if (e.code === "KeyQ") world.point();
      else if (e.code === "KeyR") sendSymbol(world, now.current);
      else if (e.code.startsWith("Digit")) sendNumber(world, now.current, Number(e.code[5]) - 1);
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
      clear();
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
    };
  }, [world, typing]);
}

function Bar({ value, colour, label }) {
  return (
    <span role="img" aria-label={`${label}: ${Math.round(value * 100)}%`} className="block h-1.5 w-24 rounded-full bg-white/20 overflow-hidden">
      <span className="block h-full rounded-full" style={{ width: `${value * 100}%`, background: colour }} />
    </span>
  );
}

/** Phone: left thumb walks, right thumb looks, Run switches on and off. Computer: mouse and keys. */
function Controls({ world, live, mouse }) {
  const [stick, setStick] = useState(null);
  const [running, setRunning] = useState(false);
  const run = useRef(false);
  const move = useRef([0, 0]);
  const touches = useRef(new Map());
  const steer = useCallback(() => world.steer(...move.current, run.current), [world]);

  const start = useCallback((e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const walking = [...touches.current.values()].some((t) => t.move);
    const left = e.pointerType !== "mouse" && x < r.width * 0.45 && !walking;
    touches.current.set(e.pointerId, { move: left, x: e.clientX, y: e.clientY });
    if (left) setStick({ x, y: e.clientY - r.top, dx: 0, dy: 0 });
  }, []);
  const drag = useCallback((e) => {
    const t = touches.current.get(e.pointerId);
    if (!t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (t.move) {
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 44);
      move.current = [(dx / d) * k, (dy / d) * k];
      steer();
      setStick((s) => s && { ...s, dx: move.current[0] * 44, dy: move.current[1] * 44 });
    } else {
      const speed = e.pointerType === "mouse" ? 0.0042 : 0.0064;
      world.turnView(dx * speed, dy * speed * 0.8);
      t.x = e.clientX;
      t.y = e.clientY;
    }
  }, [world, steer]);
  const end = useCallback((e) => {
    const t = touches.current.get(e.pointerId);
    touches.current.delete(e.pointerId);
    if (!t?.move) return;
    move.current = [0, 0];
    steer();
    setStick(null);
  }, [steer]);
  const toggleRun = (e) => {
    e.preventDefault();
    run.current = !run.current;
    setRunning(run.current);
    steer();
  };

  const danger = Math.max(live.tension || 0, live.blind ? live.noise || 0 : 0);
  const round = "absolute grid place-items-center rounded-full touch-none active:scale-90 transition-transform font-ui font-bold";
  return (
    <>
      <div onPointerDown={start} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} data-look="" className="absolute inset-0 touch-none" aria-hidden="true">
        {stick ? (
          <span className="absolute h-28 w-28 -ml-14 -mt-14 rounded-full border-2 border-white/30 bg-white/5" style={{ left: stick.x, top: stick.y }}>
            <span className="absolute left-1/2 top-1/2 h-12 w-12 -ml-6 -mt-6 rounded-full bg-white/45" style={{ transform: `translate(${stick.dx}px,${stick.dy}px)` }} />
          </span>
        ) : (
          <span className="absolute left-10 bottom-12 h-24 w-24 rounded-full border-2 border-white/20 place-items-center font-ui text-xs text-white/60 pointer-coarse:grid pointer-fine:hidden">walk</span>
        )}
      </div>

      <div className="absolute left-1/2 bottom-4 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        {live.torch != null && <span className="flex items-center gap-2"><Flashlight size={14} className="text-[#fff2b8]" /><Bar value={live.torch} colour={live.torch < 0.2 ? "#ff5252" : "#fff2b8"} label="Battery" /></span>}
        {live.blind && <span className="flex items-center gap-2"><Ear size={14} className={live.noise > 0.5 ? "text-[#ff6b6b]" : "text-white/70"} /><Bar value={live.noise} colour="#ff5252" label="Noise" /></span>}
        {live.stamina < 0.98 && !live.chase && <Bar value={live.stamina} colour={live.tired ? "#ff8a65" : "#9be7c4"} label="Breath" />}
        <span className="sr-only">Danger {Math.round(danger * 100)}%</span>
      </div>
      <KeyHints mouse={mouse} keys={[["WASD", "walk"], ["Shift", "run"], live.torch != null && ["F", "torch"], ["Q", "drop a light"], live.goal === "code" && !live.open && Object.keys(live.notes || {}).length > 0 && ["1-4", "send a number"], live.symbol >= 0 && ["R", "send the symbol"], ["H", "help"], ["Tab", "free the mouse"]]} />
      {mouse.locked && <span aria-hidden="true" className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -ml-[3px] -mt-[3px] rounded-full bg-white/70 pointer-events-none" />}
      {mouse.desktop && live.use && <p className="absolute left-1/2 top-[56%] -translate-x-1/2 rounded-full bg-black/60 px-3 py-1.5 font-ui text-sm font-semibold pointer-events-none"><kbd className="rounded bg-white/20 px-1.5 font-ui">E</kbd> {live.use}</p>}

      <button onPointerDown={toggleRun} aria-pressed={running} className={`${round} right-5 bottom-9 h-[5.5rem] w-[5.5rem] text-lg border-2 ${running ? "bg-white/85 text-[#2a2410] border-white" : "bg-white/20 border-white/60"} pointer-fine:hidden`}>{running ? "Running" : "Run"}</button>
      {live.use && <button onPointerDown={(e) => { e.preventDefault(); world.use(); }} className={`${round} right-32 bottom-12 h-20 w-20 bg-[#f2dd8a] text-[#2a2410] text-sm leading-tight px-1 pointer-fine:hidden`}>{live.use}</button>}
      <button onPointerDown={(e) => { e.preventDefault(); world.point(); }} aria-label="Point: drop a light your partner can see" className={`${round} right-6 bottom-36 h-14 w-14 bg-black/50 border-2 border-white/40 pointer-fine:hidden`}><MapPin size={22} /></button>
      {live.torch != null && <button onPointerDown={(e) => { e.preventDefault(); world.toggleTorch(); }} aria-label="Torch" aria-pressed={!!live.torchOn} className={`${round} right-6 bottom-[13.5rem] h-14 w-14 border-2 ${live.torchOn ? "bg-[#fff2b8] text-[#2a2410] border-white" : "bg-black/50 border-white/40"} pointer-fine:hidden`}><Flashlight size={22} /></button>}
    </>
  );
}
