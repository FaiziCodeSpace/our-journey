"use client";

import { useId } from "react";

/** Paper colours by who wrote it. */
const PAPER = {
  me: { back: "#A9C8F5", side: "#C3DAFA", front: "#D6E6FD", flap: "#B7D2F8", line: "#8FB4EA" },
  her: { back: "#F2A9C1", side: "#F8C4D5", front: "#FBD7E3", flap: "#F5B5CB", line: "#E78FAE" },
};

export function Seal({ size = 54, cracked = false }) {
  return (
    <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
      <path d="M30 3c6-2 9 3 14 4s9 3 10 9 4 8 3 14-5 8-6 13-5 9-11 10-9 5-15 3-9-2-14-5-5-9-7-14-2-10 1-15 3-10 9-12 10-5 16-7z" fill="#A81F3C" />
      <circle cx="30" cy="30" r="19" fill="#C93754" stroke="#8E1530" strokeWidth="1.5" />
      <path d="M30 42c-9-7-14-11-14-17 0-5 4-8 8-8 3 0 5 1.5 6 4 1-2.5 3-4 6-4 4 0 8 3 8 8 0 6-5 10-14 17z" fill="#8E1530" transform="translate(0 1)" />
      <path d="M17 17c4-5 9-7 14-7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".45" fill="none" />
      {cracked && <path d="M31 4l-5 14 7 9-6 11 5 19" stroke="#FCE4EC" strokeWidth="3" fill="none" strokeLinejoin="round" />}
    </svg>
  );
}

/**
 * A real envelope: back, letter, folded sides, then the flap.
 *   open: flap up      out: 0..1, how far the letter has slid out
 */
export default function Envelope({ from, open = false, letterOut = false, children, stamp, seal = "closed", className = "" }) {
  const c = PAPER[from] || PAPER.her;
  const id = useId();
  return (
    <div className={`relative w-full aspect-[10/6.2] ${className}`} style={{ perspective: 900 }}>
      <div className="absolute inset-0 rounded-xl shadow-[0_8px_18px_rgba(74,53,64,0.25)]" style={{ background: c.back }} />
      {/* flap, behind the letter once it's open */}
      <div className="absolute inset-x-0 top-0 h-[62%] pointer-events-none origin-top transition-transform duration-700 ease-in-out" style={{ transform: `rotateX(${open ? 180 : 0}deg)`, zIndex: open ? 1 : 5, transitionDelay: open ? "0s" : "0s" }}>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-full w-full block drop-shadow-[0_2px_2px_rgba(74,53,64,0.25)]" aria-hidden="true"><path d="M1.5 0h97q2 .5.5 2.5L53 38q-3 2.5-6 0L1 2.5Q0 .5 1.5 0z" fill={c.flap} stroke={c.line} strokeWidth=".4" /></svg>
      </div>
      {/* the letter */}
      <div className="absolute inset-x-[7%] bottom-[5%] h-[84%] rounded-md bg-[#FFFDF7] shadow transition-transform duration-1000 ease-out" style={{ zIndex: 2, transform: letterOut ? "translateY(-72%)" : "none", transitionDelay: letterOut ? ".15s" : "0s", backgroundImage: "repeating-linear-gradient(transparent 0 13px,#F3D3DE 13px 14px)", visibility: open ? "visible" : "hidden" }} />
      {/* folded front */}
      <svg viewBox="0 0 100 62" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" style={{ zIndex: 3 }} aria-hidden="true">
        <defs><clipPath id={id}><rect width="100" height="62" rx="3" /></clipPath></defs>
        <g clipPath={`url(#${id})`} stroke={c.line} strokeWidth=".35">
          <path d="M0 0l46 34L0 62z" fill={c.side} /><path d="M100 0L54 34l46 28z" fill={c.side} /><path d="M0 62l45-31q5-3 10 0l45 31z" fill={c.front} />
        </g>
      </svg>
      {stamp && <div className="absolute right-[5%] bottom-[8%]" style={{ zIndex: 6 }}>{stamp}</div>}
      {seal !== "none" && <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300" style={{ zIndex: 7, opacity: open ? 0 : 1 }}><Seal cracked={seal === "cracked"} /></div>}
      <div className="absolute inset-0" style={{ zIndex: 8 }}>{children}</div>
    </div>
  );
}
