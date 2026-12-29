"use client";

import { useEffect, useState } from "react";

const TONES = { calm: "bg-black/55 border-white/10", alert: "bg-[#4a0d12]/85 border-[#ff8b8b]/50" };
const SHOW_MS = 6500;

/**
 * An instruction in the corner. It says its piece, then gets out of the way:
 * down to `short` if it has one (tap to read it again), or gone completely.
 * Give it a new `key` when it has something new to say. `stay` keeps it up.
 * Timed here rather than with an animation, so it also works on phones that
 * have animations switched off.
 */
export default function CornerNote({ title, children, short, stay = false, tone = "calm", hidden = false }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!open || stay) return;
    const t = setTimeout(() => setOpen(false), SHOW_MS);
    return () => clearTimeout(t);
  }, [open, stay]);

  // On a computer the mouse is busy looking around, so H does what tapping does.
  useEffect(() => {
    if (!short || hidden) return;
    const onKey = (e) => e.code === "KeyH" && !e.repeat && setOpen(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [short, hidden]);

  if (hidden) return null;
  if (open || stay) return (
    <div role="status" className={`w-fit max-w-[14.5rem] rounded-2xl border px-3 py-2 text-left font-ui text-[0.8rem] leading-snug text-white/90 ${TONES[tone]}`}>
      {title && <p className="font-bold text-white">{title}</p>}
      {children}
    </div>
  );
  if (!short) return null;
  return (
    <button onClick={() => setOpen(true)} aria-label={`${short}. Show what to do`} className="pointer-events-auto w-fit rounded-full bg-black/45 px-3 py-1.5 text-left font-ui text-xs font-semibold text-white/85">{short}</button>
  );
}

/** Numbered steps, for when someone has been caught. */
export function Steps({ items }) {
  return <ol className="list-decimal pl-4 space-y-0.5">{items.filter(Boolean).map((s) => <li key={s}>{s}</li>)}</ol>;
}

/** Shows something for a while after it changes, without needing an animation. */
export function Brief({ ms = 5000, children }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return on ? children : null;
}
