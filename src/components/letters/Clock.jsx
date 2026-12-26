"use client";

/** A little wall clock whose second hand jumps, like a real ticking one. */
export default function Clock({ now, size = 60, face = "#FFF9F1" }) {
  const d = new Date(now);
  // Count total seconds so the hand keeps going forward past 59 -> 0.
  const total = Math.floor(now / 1000);
  const s = total * 6;
  const m = d.getMinutes() * 6 + d.getSeconds() * 0.1;
  const h = (d.getHours() % 12) * 30 + d.getMinutes() * 0.5;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="shrink-0">
      <circle cx="50" cy="50" r="47" fill="#B5384F" />
      <circle cx="50" cy="50" r="40" fill={face} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="50" y1="14" x2="50" y2={i % 3 ? 18 : 21} stroke="#4A3540" strokeWidth={i % 3 ? 1.6 : 3} strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />)}
      <line x1="50" y1="52" x2="50" y2="30" stroke="#4A3540" strokeWidth="5" strokeLinecap="round" transform={`rotate(${h} 50 50)`} />
      <line x1="50" y1="53" x2="50" y2="20" stroke="#4A3540" strokeWidth="3.4" strokeLinecap="round" transform={`rotate(${m} 50 50)`} />
      <g style={{ transform: `rotate(${s % 21600}deg)`, transformOrigin: "50px 50px", transition: "transform .16s cubic-bezier(.3,2.4,.5,1)" }}>
        <line x1="50" y1="60" x2="50" y2="20" stroke="#E0405C" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M50 24c-1.6-3.4-6-2.6-5.6.6.3 2.2 3.2 3.8 5.6 5.6 2.4-1.8 5.3-3.4 5.6-5.6.4-3.2-4-4-5.6-.6z" fill="#E0405C" />
      </g>
      <circle cx="50" cy="50" r="3.6" fill="#B5384F" />
    </svg>
  );
}

/** Splits what's left into days, hours, minutes and seconds. */
export function parts(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, min: Math.floor(s / 60) % 60, sec: s % 60 };
}

export function Countdown({ ms, big = false }) {
  const p = parts(ms);
  const label = `${p.days} days, ${p.hours} hours, ${p.min} minutes left`;
  return (
    <span role="timer" aria-label={label} className="inline-flex gap-1.5">
      {Object.entries(p).map(([unit, n]) => (
        <span key={unit} className={`rounded-lg bg-white/85 text-center font-ui text-ink ${big ? "w-[68px] py-2" : "w-11 py-1"}`} aria-hidden="true">
          <span className="block overflow-hidden"><span key={n} className={`block font-bold leading-none tabular-nums animate-[digit-in_.22s_ease-out] ${big ? "text-3xl" : "text-lg"}`}>{String(n).padStart(2, "0")}</span></span>
          <span className={`block text-ink/65 ${big ? "text-xs mt-1" : "text-[10px]"}`}>{unit}</span>
        </span>
      ))}
    </span>
  );
}
