"use client";

import { useState } from "react";

/** A burst of floating hearts. Mount it with a new `key` to replay. */
export default function HeartRain({ onDone }) {
  const [hearts] = useState(() =>
    Array.from({ length: 26 }, (_, i) => ({
      i,
      left: Math.random() * 100,
      size: 16 + Math.random() * 30,
      dx: `${Math.random() * 120 - 60}px`,
      r: `${Math.random() * 60 - 30}deg`,
      delay: Math.random() * 0.9,
      dur: 2.6 + Math.random() * 1.6,
      icon: ["❤️", "💕", "💗", "💖"][i % 4],
    }))
  );
  return (
    <div aria-hidden="true" className="fixed inset-0 z-[70] pointer-events-none overflow-hidden" onAnimationEnd={(e) => e.target.dataset.last && onDone?.()}>
      {hearts.map((h) => (
        <span
          key={h.i}
          data-last={h.i === 25 ? "1" : undefined}
          className="absolute -bottom-10"
          style={{
            left: `${h.left}%`, fontSize: h.size, "--dx": h.dx, "--r": h.r, opacity: 0,
            animation: `heart-rise ${h.i === 25 ? 4.2 : h.dur}s ${h.i === 25 ? 0.9 : h.delay}s ease-out forwards`,
          }}
        >
          {h.icon}
        </span>
      ))}
    </div>
  );
}
