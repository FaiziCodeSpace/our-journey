"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import PolaroidImage from "./PolaroidImage";
import { avatarSvg } from "@/lib/avatar";
import { authorLabel } from "@/lib/authorLabel";
import { IDENTITY_META } from "@/lib/identity";

/**
 * "us, so far" as a walk. The two of you stroll along a road from your first
 * memory (sunrise) to today (starry night). Scrolling is walking: every
 * memory is a heart balloon tied by the road, and the one you're standing
 * next to opens underneath.
 */
const H = 300;
const DAY = 86400000;
const STEP = 150; // road between two memories
const LONG_GAP = 60; // a bit more road when a lot of time passed
const LEAD = 170; // road before the first and after the last one
const roadY = (x) => 236 + 13 * Math.sin(x / 118) + 7 * Math.sin(x / 47 + 1);
const HEART = "M0 34C-27 13-38 1-38-14-38-27-28-34-18-34-9-34-3-29 0-22 3-29 9-34 18-34 28-34 38-27 38-14 38 1 27 13 0 34z";
const rand = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Memory dates are saved as UTC days, so count from today's date the same way. */
const todayUTC = () => {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};
const idOf = (e) => e._id || e.id;
/** Small copy of a photo, so the road doesn't download full size pictures. */
const thumb = (src) => src.replace("/image/upload/", "/image/upload/c_fill,w_180,h_180,q_auto,f_auto/");
const shortDate = (d, year) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });

function layOut(sorted) {
  let x = LEAD;
  const stops = sorted.map((entry, i) => {
    if (i) {
      const days = (new Date(entry.date) - new Date(sorted[i - 1].date)) / DAY;
      x += STEP + Math.min(LONG_GAP, Math.log1p(Math.max(0, days)) * 10);
    }
    const year = new Date(entry.date).getFullYear();
    return { entry, x, i, lift: 104 + rand(i + 3) * 34, year: i === 0 || year !== new Date(sorted[i - 1].date).getFullYear() ? year : null };
  });
  return { stops, end: x + LEAD };
}

const Balloon = memo(function Balloon({ stop, active, onPick }) {
  const { entry, x, i, lift } = stop;
  const y = roadY(x);
  const color = IDENTITY_META[entry.author]?.color || "#B5384F";
  const photo = entry.images?.[0];
  const id = `heart-${idOf(entry)}`;
  return (
    <g transform={`translate(${x} ${y - 8})`}>
      <g className="walk-balloon" style={{ animationDelay: `${-rand(i) * 4}s`, transformOrigin: "0px 0px" }}>
        <path d={`M0 0C6 ${-lift * 0.3}-6 ${-lift * 0.5} 0 ${-lift + 34}`} stroke="#fff" strokeWidth="1.8" fill="none" opacity=".9" />
        <g transform={`translate(0 ${-lift})`}>
          <g role="button" tabIndex={0} aria-label={`Memory from ${shortDate(entry.date, true)}`} onClick={() => onPick(i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(i))} style={{ cursor: "pointer", transform: `scale(${active ? 1.28 : 0.86})`, transition: "transform .35s cubic-bezier(.3,1.8,.5,1)" }} className="outline-none">
            <circle r="44" fill="transparent" />
            <path d={HEART} fill={color} stroke="#fff" strokeWidth={active ? 5 : 4} strokeLinejoin="round" />
            {photo ? (
              <>
                <clipPath id={id}><path d={HEART} /></clipPath>
                <image href={thumb(photo)} x="-39" y="-35" width="78" height="70" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} onError={(e) => e.currentTarget.getAttribute("href") !== photo && e.currentTarget.setAttribute("href", photo)} />
              </>
            ) : (
              <text textAnchor="middle" y="8" fontSize="25">{["💌", "✨", "🌷", "🎈", "☕", "🌙"][Math.floor(rand(i + 9) * 6)]}</text>
            )}
            <path d="M-28-17c1-6 6-9 11-9" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".65" />
            <path d="M-5 33l5 8 5-8z" fill={color} />
          </g>
        </g>
      </g>
    </g>
  );
});

/** Everything that doesn't change while you walk. */
const Road = memo(function Road({ stops, end, width }) {
  const { road, grass, bits, stars, clouds } = useMemo(() => {
    const pts = [];
    for (let x = 0; x <= width + 12; x += 12) pts.push(`${x} ${roadY(x).toFixed(1)}`);
    const line = `M${pts.join("L")}`;
    const bitList = [];
    for (let x = 30, n = 0; x < width; x += 42 + rand(n) * 46, n++) bitList.push({ x, n, kind: Math.floor(rand(n + 50) * 5), up: rand(n + 90) > 0.45 });
    return {
      road: line,
      grass: `M0 ${H}L${pts.join("L")}L${width + 12} ${H}z`,
      bits: bitList,
      stars: Array.from({ length: Math.min(90, Math.round(width / 22)) }, (_, i) => ({ x: width * (0.62 + 0.38 * rand(i + 200)), y: 8 + rand(i + 400) * 120, r: 0.8 + rand(i + 600) * 1.5, d: rand(i) * 2.6 })),
      clouds: Array.from({ length: Math.ceil((width * 0.7) / 260) }, (_, i) => ({ x: 60 + i * 260 + rand(i + 20) * 90, y: 26 + rand(i + 30) * 46, s: 0.7 + rand(i + 40) * 0.6 })),
    };
  }, [width]);
  return (
    <>
      {stars.map((s, i) => <circle key={`s${i}`} className="walk-star" cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ animationDelay: `${-s.d}s` }} />)}
      <g transform={`translate(${LEAD * 0.45} 62)`}><circle r="38" fill="#FFF1B8" opacity=".45" /><circle r="25" fill="#FFD766" /></g>
      <g transform={`translate(${end + 40} 52)`}><circle r="30" fill="#fff" opacity=".14" /><path d="M10-20a21 21 0 1 0 12 29A17 17 0 0 1 10-20z" fill="#FFF3C9" /></g>
      {clouds.map((c, i) => <g key={`c${i}`} transform={`translate(${c.x} ${c.y}) scale(${c.s})`} fill="#fff" opacity=".8"><g style={{ animation: `cloud-drift ${7 + (i % 4)}s ease-in-out ${-i}s infinite alternate` }}><ellipse rx="30" ry="11" /><circle cx="-10" cy="-7" r="12" /><circle cx="9" cy="-10" r="15" /></g></g>)}
      <path d={grass} fill="url(#walk-grass)" />
      {bits.filter((b) => b.up).map((b) => <Bit key={b.n} {...b} y={roadY(b.x) - 12} />)}
      <path d={road} stroke="#fff" strokeWidth="25" fill="none" opacity=".55" strokeLinecap="round" />
      <path d={road} stroke="#F6DFC4" strokeWidth="20" fill="none" strokeLinecap="round" />
      <path d={road} stroke="#E79AAF" strokeWidth="2.6" strokeDasharray="1 13" fill="none" strokeLinecap="round" />
      {bits.filter((b) => !b.up).map((b) => <Bit key={b.n} {...b} y={roadY(b.x) + 28} />)}
      {stops.map((s) => (
        <g key={s.i} transform={`translate(${s.x} ${roadY(s.x)})`}>
          <circle r="5" fill="#B5384F" stroke="#fff" strokeWidth="2.5" />
          <text y="31" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#fff" stroke="#3B4A3A" strokeOpacity=".55" strokeWidth="3" paintOrder="stroke" style={{ fontFamily: "var(--font-ui)" }}>{shortDate(s.entry.date)}</text>
          {s.year && (
            <g transform="translate(-56 -6)">
              <rect x="-2.5" y="-34" width="5" height="38" rx="2" fill="#8A5A44" />
              <path d="M-26-48h46l10 10-10 10h-46z" fill="#fff" stroke="#8A5A44" strokeWidth="2.5" strokeLinejoin="round" />
              <text x="-1" y="-32" textAnchor="middle" fontSize="16" fontWeight="700" fill="#B5384F" style={{ fontFamily: "var(--font-ui)" }}>{s.year}</text>
            </g>
          )}
        </g>
      ))}
      {/* today: an arch of fairy lights */}
      <g transform={`translate(${end} ${roadY(end) - 4})`}>
        <path d="M-52 0V-70Q0-138 52-70V0" stroke="#8A5A44" strokeWidth="6" fill="none" strokeLinecap="round" />
        {Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          return <circle key={i} className="walk-star" cx={-52 + 104 * t} cy={-70 - 68 * 2 * t * (1 - t)} r="4" fill={["#FFD766", "#FF9DB9", "#9ED8FF"][i % 3]} style={{ animationDelay: `${-i * 0.37}s` }} />;
        })}
        <text y="-112" textAnchor="middle" fontSize="19" fontWeight="700" fill="#fff" style={{ fontFamily: "var(--font-ui)" }}>today ♥</text>
      </g>
    </>
  );
});

function Bit({ x, y, kind, n }) {
  const s = 0.8 + rand(n + 7) * 0.5;
  const petals = ["#FF8FB1", "#FFD766", "#fff", "#C7A6FF"][n % 4];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {kind < 3 && <><path d="M0 0v-11" stroke="#4E8A54" strokeWidth="2" strokeLinecap="round" />{[0, 72, 144, 216, 288].map((a) => <circle key={a} r="3" cx={3.4 * Math.cos((a * Math.PI) / 180)} cy={-14 + 3.4 * Math.sin((a * Math.PI) / 180)} fill={petals} />)}<circle cy="-14" r="2.2" fill="#F3A73B" /></>}
      {kind === 3 && <path d="M-6 0q1-9-3-13M0 0v-15M6 0q-1-9 3-13" stroke="#4E8A54" strokeWidth="2.2" fill="none" strokeLinecap="round" />}
      {kind === 4 && y < roadY(x) && <><rect x="-3" y="-15" width="6" height="16" rx="2" fill="#8A5A44" /><circle cy="-32" r="18" fill="#6FAE73" /><circle cx="-10" cy="-23" r="11" fill="#5E9E66" /><circle cx="11" cy="-24" r="12" fill="#7DBB7F" /></>}
    </g>
  );
}

function Walker({ who, second }) {
  const { color } = IDENTITY_META[who];
  return (
    <div className={`relative h-[62px] w-[42px] ${second ? "walk-second -ml-3" : ""}`}>
      <svg viewBox="0 0 42 20" width="42" height="20" className="absolute bottom-0 left-0" aria-hidden="true">
        <g stroke="#4A3540" strokeWidth="4.5" strokeLinecap="round"><line className="walk-leg walk-leg-a" x1="17" y1="3" x2="17" y2="16" /><line className="walk-leg walk-leg-b" x1="25" y1="3" x2="25" y2="16" /></g>
      </svg>
      <div className="walk-body absolute bottom-[11px] left-0">
        <span className="absolute left-1/2 -bottom-1 h-4 w-[19px] -translate-x-1/2 rounded-b-lg" style={{ background: who === "her" ? "#F582AE" : "#5B9BF3" }} />
        <span className="relative block" style={{ filter: `drop-shadow(0 0 1.5px #fff) drop-shadow(0 1px 2px ${color}66)` }} dangerouslySetInnerHTML={{ __html: avatarSvg(who, { size: 44 }) }} />
      </div>
    </div>
  );
}

export default function RelationshipTimeline({ entries = [], viewerAuthor, onOpenEntry }) {
  const scroller = useRef(null);
  const couple = useRef(null);
  const farHills = useRef(null);
  const nearHills = useRef(null);
  const [vw, setVw] = useState(360);
  const [active, setActive] = useState(0);
  const [touring, setTouring] = useState(false);
  const tour = useRef(0);

  const sorted = useMemo(() => [...entries].sort((a, b) => new Date(a.date) - new Date(b.date)), [entries]);
  const { stops, end } = useMemo(() => layOut(sorted), [sorted]);
  const width = Math.max(end + LEAD, vw);
  // Half a screen of slack each side, so the first and last can be centred.
  const slack = vw / 2 - LEAD * 0.4;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setVw(e.contentRect.width));
    ro.observe(scroller.current);
    return () => ro.disconnect();
  }, []);

  /** Puts the couple, the hills and the opened memory where the scroll is. */
  const last = useRef({ left: 0, idle: 0, dir: 1 });
  const place = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const left = el.scrollLeft;
    const x = Math.max(24, Math.min(end, left + vw / 2 - Math.max(0, slack)));
    const moved = left - last.current.left;
    if (Math.abs(moved) > 0.5) {
      last.current.dir = moved < 0 ? -1 : 1;
      couple.current.classList.add("walking");
      clearTimeout(last.current.idle);
      last.current.idle = setTimeout(() => couple.current?.classList.remove("walking"), 160);
    }
    last.current.left = left;
    couple.current.style.transform = `translate(${x + Math.max(0, slack) - 36}px, ${roadY(x) - 60}px) scaleX(${last.current.dir})`;
    farHills.current.style.backgroundPositionX = `${-left * 0.18}px`;
    nearHills.current.style.backgroundPositionX = `${-left * 0.42}px`;
    let best = 0;
    stops.forEach((s, i) => {
      if (Math.abs(s.x - x) < Math.abs(stops[best].x - x)) best = i;
    });
    setActive(best);
  }, [stops, end, vw, slack]);

  const goTo = useCallback((i, behavior = "smooth") => {
    const s = stops[i];
    if (s) scroller.current.scrollTo({ left: s.x + Math.max(0, slack) - vw / 2, behavior });
  }, [stops, slack, vw]);

  // Start at today, and stay there when a new memory is added.
  const count = stops.length;
  useLayoutEffect(() => {
    const el = scroller.current;
    el.scrollLeft = el.scrollWidth;
    last.current.left = el.scrollLeft;
    place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, vw]);

  const stopTour = useCallback(() => {
    cancelAnimationFrame(tour.current);
    setTouring(false);
  }, []);
  useEffect(() => () => cancelAnimationFrame(tour.current), []);

  /** Walks the whole road by itself, resting a moment at each memory. */
  function startTour() {
    const el = scroller.current;
    const at = (s) => s.x + Math.max(0, slack) - vw / 2;
    el.scrollLeft = 0;
    setTouring(true);
    let pos = 0;
    let next = 0;
    let rest = 0;
    let prev = performance.now();
    const walk = (t) => {
      const dt = Math.min(50, t - prev);
      prev = t;
      if (rest > 0) rest -= dt;
      else {
        pos += dt * 0.13;
        if (next < stops.length && pos >= at(stops[next])) {
          pos = Math.max(pos, at(stops[next]));
          rest = 1700;
          next++;
        }
        el.scrollLeft = pos;
      }
      if (pos >= el.scrollWidth - el.clientWidth) return setTouring(false);
      tour.current = requestAnimationFrame(walk);
    };
    tour.current = requestAnimationFrame(walk);
  }

  const pick = useCallback((i) => {
    stopTour();
    goTo(i);
  }, [goTo, stopTour]);

  const current = stops[active]?.entry;
  const days = sorted.length ? Math.max(1, Math.floor((todayUTC() - new Date(sorted[0].date)) / DAY)) : 0;

  if (!sorted.length) {
    return (
      <div className="rounded-3xl border border-blush bg-paper/95 p-8 text-center">
        <h2 className="font-hand text-4xl font-bold text-ink">us, so far</h2>
        <p className="font-ui text-sm text-ink/70 mt-2">Your road starts with your first memory. Add one and start walking.</p>
      </div>
    );
  }

  return (
    <div className="w-full rounded-3xl border border-blush bg-paper/95 shadow-[3px_5px_0_rgba(74,53,64,0.10)] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h2 className="font-hand text-4xl font-bold leading-none text-ink">us, so far</h2>
          <p className="font-ui text-sm text-ink/75 mt-1 whitespace-nowrap"><strong className="text-rose">{days.toLocaleString()}</strong> days, {sorted.length} {sorted.length === 1 ? "memory" : "memories"}</p>
        </div>
        <button onClick={touring ? stopTour : startTour} className="shrink-0 inline-flex items-center gap-2 font-ui text-sm font-bold bg-rose text-paper pl-3.5 pr-4 py-2.5 rounded-full">
          {touring ? <><Pause size={16} fill="currentColor" /> Stop</> : <><Play size={16} fill="currentColor" /> Walk our story</>}
        </button>
      </div>

      <div className="relative">
        <div
          ref={scroller}
          onScroll={place}
          onPointerDown={touring ? stopTour : undefined}
          onWheel={touring ? stopTour : undefined}
          className="walk-scroll overflow-x-auto overflow-y-hidden touch-pan-x"
          role="region"
          aria-label="The road of your memories"
          tabIndex={0}
        >
          <div className="relative" style={{ width: width + Math.max(0, slack) * 2, height: H, background: "linear-gradient(90deg,#FFC9B8 0%,#FFE3C2 9%,#A9DDF5 26%,#8FCBF0 48%,#FFC2A1 66%,#B67BB5 78%,#3D3A78 90%,#262655 100%)" }}>
            {/* hills stay put on screen and slide slower than the road */}
            <div className="sticky left-0 h-full pointer-events-none" style={{ width: vw }}>
              <div ref={farHills} className="absolute inset-x-0 bottom-0 h-full" style={{ backgroundImage: HILLS_FAR, backgroundSize: `620px ${H}px`, backgroundRepeat: "repeat-x" }} />
              <div ref={nearHills} className="absolute inset-x-0 bottom-0 h-full" style={{ backgroundImage: HILLS_NEAR, backgroundSize: `480px ${H}px`, backgroundRepeat: "repeat-x" }} />
            </div>
            <svg className="absolute left-0 top-0 overflow-visible" width={width + Math.max(0, slack) * 2} height={H} viewBox={`${-Math.max(0, slack)} 0 ${width + Math.max(0, slack) * 2} ${H}`}>
              <defs>
                <linearGradient id="walk-grass" gradientUnits="userSpaceOnUse" x1="0" x2={width}>
                  <stop offset="0" stopColor="#B9DD9A" /><stop offset=".45" stopColor="#8CCB86" /><stop offset=".72" stopColor="#7FA87B" /><stop offset="1" stopColor="#3F5E62" />
                </linearGradient>
              </defs>
              <g><Ends slack={Math.max(0, slack)} width={width} /><Road stops={stops} end={end} width={width} /></g>
              {stops.filter((s) => Math.abs(s.i - active) < 8).map((s) => <Balloon key={idOf(s.entry)} stop={s} active={s.i === active} onPick={pick} />)}
            </svg>
            <div ref={couple} className="absolute left-0 top-0 flex pointer-events-none" aria-hidden="true">
              <Walker who="me" /><Walker who="her" second />
            </div>
          </div>
        </div>
      </div>

      {current && (
        <div className="flex items-center gap-1 px-2 py-3">
          <button onClick={() => pick(active - 1)} disabled={active === 0} aria-label="Earlier memory" className="shrink-0 h-11 w-9 grid place-items-center text-rose disabled:opacity-25"><ChevronLeft /></button>
          <button key={idOf(current)} onClick={() => onOpenEntry?.(current)} className="flex-1 min-w-0 min-h-28 flex items-center gap-4 text-left animate-[fade-in_.25s_ease-out]">
            {current.images?.[0] && <span className="shrink-0"><PolaroidImage src={current.images[0]} seed={String(idOf(current))} size="sm" /></span>}
            <span className="min-w-0">
              <span className="block font-ui text-xs font-semibold text-rose">{shortDate(current.date, true)}, {authorLabel(current.author, viewerAuthor)}</span>
              <span className="block font-hand text-2xl leading-tight text-ink line-clamp-2 mt-0.5">{current.note}</span>
              <span className="block font-ui text-xs font-bold text-rose mt-1.5">Read it</span>
            </span>
          </button>
          <button onClick={() => pick(active + 1)} disabled={active === stops.length - 1} aria-label="Later memory" className="shrink-0 h-11 w-9 grid place-items-center text-rose disabled:opacity-25"><ChevronRight /></button>
        </div>
      )}
    </div>
  );
}

/** Grass for the half screen before the start and after the end. */
function Ends({ slack, width }) {
  return (
    <>
      <path d={`M${-slack - 2} ${H}V${roadY(0)}H2V${H}z`} fill="#B9DD9A" />
      <path d={`M${width - 2} ${H}V${roadY(width)}H${width + slack + 2}V${H}z`} fill="#3F5E62" />
    </>
  );
}

const hills = (w, d, fill, opacity) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${H}' viewBox='0 0 ${w} ${H}'><path d='${d}' fill='${fill}' fill-opacity='${opacity}'/></svg>`)}")`;
const HILLS_FAR = hills(620, `M0 ${H}V178C70 120 130 128 190 160 250 192 290 120 370 112 450 104 500 196 620 178V${H}z`, "#8E7BB8", 0.28);
const HILLS_NEAR = hills(480, `M0 ${H}V210C60 176 120 178 180 200 250 226 300 170 360 172 420 174 440 214 480 210V${H}z`, "#5E9E7E", 0.45);
