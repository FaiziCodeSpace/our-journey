"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SPEED_KEY = "memory-lane:mouse-speed";
const readSpeed = () => {
  try {
    return Math.min(2.5, Math.max(0.3, Number(localStorage.getItem(SPEED_KEY)) || 1));
  } catch {
    return 1;
  }
};

/** A real mouse, as on a computer. Phones and tablets keep their thumbs. */
export const hasMouse = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * Computer controls: click the game once and the mouse looks around with no
 * button held. Esc or Tab gives the cursor back; clicking takes it again.
 * If the browser won't allow it, dragging still works as before.
 */
export function useMouseLook(ref, world, { active, onClick }) {
  const [desktop] = useState(hasMouse);
  const [locked, setLocked] = useState(false);
  const [speed, setSpeedState] = useState(readSpeed);
  const latest = useRef({});
  useEffect(() => {
    latest.current = { onClick, speed, world };
  }, [onClick, speed, world]);

  const grab = useCallback(async () => {
    if (!hasMouse() || !ref.current || document.pointerLockElement === ref.current) return;
    try {
      await ref.current.requestPointerLock?.();
    } catch {
      // refused, usually because Esc was pressed a moment ago: the next click will do it
    }
  }, [ref]);
  const release = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  useEffect(() => {
    const stage = ref.current;
    if (!stage || !desktop) return;
    const mine = () => document.pointerLockElement === stage;
    const onChange = () => setLocked(mine());
    const onMove = (e) => {
      if (!mine() || !latest.current.world) return;
      // some browsers send one huge jump right after the mouse is captured
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      const k = 0.0023 * latest.current.speed;
      latest.current.world.turnView(e.movementX * k, e.movementY * k);
    };
    const onDown = (e) => {
      if (e.button !== 0) return;
      if (mine()) latest.current.onClick?.();
      else if (e.target.closest?.("[data-look]")) grab();
    };
    document.addEventListener("pointerlockchange", onChange);
    document.addEventListener("mousemove", onMove);
    stage.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("mousemove", onMove);
      stage.removeEventListener("mousedown", onDown);
      if (mine()) document.exitPointerLock();
    };
  }, [ref, desktop, grab]);

  // Give the cursor back whenever there's something to click.
  useEffect(() => {
    if (!active) release();
  }, [active, release]);

  useEffect(() => {
    if (!active || !desktop) return;
    const onKey = (e) => {
      if (e.code !== "Tab") return;
      e.preventDefault();
      if (document.pointerLockElement) release();
      else grab();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, desktop, grab, release]);

  const setSpeed = useCallback((v) => {
    setSpeedState(v);
    try {
      localStorage.setItem(SPEED_KEY, String(v));
    } catch {}
  }, []);

  return { desktop, locked, grab, release, speed, setSpeed };
}

const Key = ({ children }) => <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-ui font-semibold text-white">{children}</kbd>;

/** The keys, in the bottom left corner. They show when something new can be pressed, then fade out of the way; H brings them back. */
export function KeyHints({ mouse, keys }) {
  const list = keys.filter(Boolean);
  if (!mouse.desktop) return null;
  return (
    <div className="absolute left-4 bottom-4 pointer-events-none font-ui text-xs text-white/75 [text-shadow:0_1px_3px_#000]">
      {!mouse.locked && <p className="mb-2 w-fit rounded-full bg-black/60 px-3 py-1.5 text-sm font-semibold text-white">Click to look around with the mouse</p>}
      <KeyList key={list.map(([k]) => k).join()} list={list} stay={!mouse.locked} />
    </div>
  );
}
function KeyList({ list, stay }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on || stay) return;
    const t = setTimeout(() => setOn(false), 9000);
    return () => clearTimeout(t);
  }, [on, stay]);
  useEffect(() => {
    const onKey = (e) => e.code === "KeyH" && !e.repeat && setOn(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!on && !stay) return <p><Key>H</Key> help</p>;
  return <p className="flex flex-wrap gap-x-3 gap-y-1 max-w-[21rem]">{list.map(([k, what]) => <span key={k}><Key>{k}</Key> {what}</span>)}</p>;
}

export function MouseSpeed({ mouse }) {
  if (!mouse.desktop) return null;
  return (
    <label className="block px-3 py-2.5">
      <span className="flex justify-between"><span>Mouse speed</span><span className="text-white/65">{mouse.speed.toFixed(1)}</span></span>
      <input type="range" min="0.3" max="2.5" step="0.1" value={mouse.speed} onChange={(e) => mouse.setSpeed(Number(e.target.value))} className="w-full mt-1 accent-[#ff7fb0]" />
    </label>
  );
}
