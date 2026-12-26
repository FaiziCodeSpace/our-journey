"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Feather, Trash2, X } from "lucide-react";
import Avatar from "./Avatar";
import Envelope from "./letters/Envelope";
import Clock, { Countdown } from "./letters/Clock";
import { getOtherIdentity, names } from "@/lib/identity";
import { sfx } from "@/lib/sfx";

const pretty = (d) => new Date(d).toLocaleString(undefined, { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });
const low = (w) => (["He", "She"].includes(w) ? w.toLowerCase() : w);

function localInput(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** The time, updated right as each second changes. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let t;
    const beat = () => {
      setNow(Date.now());
      t = setTimeout(beat, 1000 - (Date.now() % 1000) + 5);
    };
    t = setTimeout(beat, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(t);
  }, []);
  return now;
}

export default function Letters({ viewer, onToast }) {
  const [letters, setLetters] = useState(null);
  const [error, setError] = useState(null);
  const [writing, setWriting] = useState(false);
  const [waiting, setWaiting] = useState(null); // locked letter being looked at
  const [reading, setReading] = useState(null);
  const now = useNow();
  const foeId = getOtherIdentity(viewer);
  const them = names(foeId);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/letters");
      if (!res.ok) throw new Error();
      setLetters(await res.json());
      setError(null);
    } catch {
      setError("Couldn't load your letters. Check your connection.");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    const poll = setInterval(load, 30000);
    return () => {
      clearTimeout(t);
      clearInterval(poll);
    };
  }, [load]);

  // The moment a countdown hits zero, ask the server to unlock it.
  const due = letters?.some((l) => l.locked && new Date(l.openAt) <= now);
  useEffect(() => {
    if (!due) return;
    const t = setTimeout(load, 400);
    return () => clearTimeout(t);
  }, [due, now, load]);

  async function open(letter) {
    if (letter.mine) return setReading({ ...letter, fresh: false });
    if (letter.locked) return setWaiting(letter._id);
    if (letter.body != null) return setReading({ ...letter, fresh: false });
    const res = await fetch(`/api/letters/${letter._id}`, { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) return onToast(data?.error || "Couldn't open it, try again.");
    setWaiting(null);
    setReading({ ...letter, ...data, fresh: true });
    load();
  }

  async function remove(letter) {
    if (!window.confirm(`Delete "${letter.title}" for good?`)) return;
    const res = await fetch(`/api/letters/${letter._id}`, { method: "DELETE" }).catch(() => null);
    onToast(res?.ok ? "Letter deleted" : "Couldn't delete it, try again.");
    load();
  }

  const groups = letters && [
    { name: "For you", list: letters.filter((l) => !l.mine), empty: "Your letterbox is empty. Maybe drop a hint?" },
    { name: `From you to ${them.obj}`, list: letters.filter((l) => l.mine), empty: "Write one now, for a day that matters." },
  ];
  const watched = letters?.find((l) => l._id === waiting);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-hand text-4xl font-bold text-ink">Sealed letters</h2>
        <button onClick={() => setWriting(true)} className="inline-flex items-center gap-2 font-ui text-sm font-semibold bg-rose text-paper px-4 py-2.5 rounded-full"><Feather size={16} /> Write a letter</button>
      </div>
      {error && <p role="alert" className="font-ui text-sm text-rose mb-4">{error}</p>}
      {!letters && !error && <p className="font-ui text-sm text-ink/60">Loading your letters…</p>}
      {groups?.map((g) => (
        <section key={g.name} className="mb-9">
          <h3 className="font-ui text-base font-bold text-ink/80 mb-3">{g.name}</h3>
          {!g.list.length && <p className="font-ui text-sm text-ink/65 bg-paper/80 border-2 border-dashed border-blush rounded-2xl p-6 text-center">{g.empty}</p>}
          <ul className="grid gap-7 sm:grid-cols-2">
            {g.list.map((l) => <LetterCard key={l._id} letter={l} now={now} them={them} onOpen={() => open(l)} onDelete={() => remove(l)} />)}
          </ul>
        </section>
      ))}
      {writing && <Write them={them.obj} viewer={viewer} onClose={() => setWriting(false)} onSaved={() => { sfx.seal(); setWriting(false); onToast("Sealed 💌"); load(); }} />}
      {watched && <Waiting letter={watched} now={now} onOpen={() => open(watched)} onClose={() => setWaiting(null)} />}
      {reading && <Read letter={reading} onClose={() => setReading(null)} />}
    </div>
  );
}

function LetterCard({ letter: l, now, them, onOpen, onDelete }) {
  const left = new Date(l.openAt) - now;
  const ready = !l.mine && !l.locked && !l.openedAt;
  const opened = !!l.openedAt;
  const status = l.locked ? null
    : ready ? "Unlocked! Tap to open"
    : opened ? `Opened ${pretty(l.openedAt)}`
    : `Unlocked, but ${low(them.subj)} hasn't opened it yet`;
  return (
    <li className={`relative ${opened ? "pt-[38%]" : ""}`}>
      <button onClick={onOpen} aria-label={`${l.title}. ${l.locked ? `Opens ${pretty(l.openAt)}` : status}`} className={`block w-full text-left transition-transform active:scale-[.98] ${ready ? "animate-[letter-wiggle_2.4s_ease-in-out_infinite]" : "hover:-translate-y-1"}`}>
        <Envelope from={l.author} open={opened} seal={ready ? "cracked" : "closed"} stamp={<span className="block rounded-sm bg-white p-1 outline-2 outline-dashed outline-white"><Avatar who={l.author} size={30} /></span>}>
          {l.locked && (
            <span className="absolute left-2.5 top-2.5"><Clock now={now} size={46} /></span>
          )}
          {ready && <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-rose px-3 py-1 font-ui text-xs font-bold text-white whitespace-nowrap">{status}</span>}
          {l.locked && <span className="absolute left-3 bottom-3"><Countdown ms={left} /></span>}
        </Envelope>
      </button>
      <div className="flex items-start gap-2 mt-2.5 px-1">
        <div className="flex-1 min-w-0">
          <p className="font-hand text-2xl font-bold leading-tight text-ink truncate">{l.title}</p>
          <p className="font-ui text-xs text-ink/70">{l.locked ? `Opens ${pretty(l.openAt)}` : status}</p>
        </div>
        {l.mine && <button onClick={onDelete} aria-label={`Delete ${l.title}`} className="p-2 -mr-1 text-ink/45 hover:text-rose"><Trash2 size={17} /></button>}
      </div>
    </li>
  );
}

function Backdrop({ children, onClose, label }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 overflow-y-auto bg-[#3B2430]/80 backdrop-blur-sm">
      <button onClick={onClose} aria-label="Close" className="fixed right-4 top-4 z-10 h-11 w-11 grid place-items-center rounded-full bg-white/20 text-white"><X size={20} /></button>
      <div className="min-h-full grid place-items-center p-4">{children}</div>
    </div>
  );
}

/** Looking at a locked letter: a big clock that you can hear. */
function Waiting({ letter, now, onOpen, onClose }) {
  const left = new Date(letter.openAt) - now;
  const second = Math.floor(now / 1000);
  const locked = letter.locked;
  useEffect(() => {
    if (locked) (second % 2 ? sfx.tickClock : sfx.tock)();
  }, [second, locked]);
  const last = locked && left < 11000;
  return (
    <Backdrop onClose={onClose} label={letter.title}>
      <div className="w-full max-w-sm text-center text-white">
        <div key={last ? second : "calm"} className={`mx-auto w-fit ${last ? "animate-[pop_.3s_ease-out]" : ""}`}><Clock now={now} size={150} /></div>
        <p className="font-hand text-4xl font-bold mt-4">{letter.title}</p>
        <p className="font-ui text-sm text-white/85 mb-4">{locked ? (last ? "Almost… don't look away!" : `Opens ${pretty(letter.openAt)}`) : "It's time!"}</p>
        {locked ? <Countdown ms={left} big /> : <button onClick={onOpen} className="font-ui text-lg font-bold bg-rose px-8 py-3.5 rounded-full animate-[pop_.4s_ease-out]">Open it 💌</button>}
        <div className="mt-6 mx-auto w-64"><Envelope from={letter.author} seal={locked ? "closed" : "cracked"} /></div>
      </div>
    </Backdrop>
  );
}

/** Tick, tick, tick… the seal breaks, the flap lifts and the letter slides out. */
function Read({ letter, onClose }) {
  const [step, setStep] = useState(letter.fresh ? 3 : -3); // 3 2 1, 0 seal breaks, -1 opens, -2 slides out, -3 read
  useEffect(() => {
    if (step <= -3) return;
    if (step > 0) (step % 2 ? sfx.tickClock : sfx.tock)();
    if (step === 0) sfx.seal();
    if (step === -1) sfx.paper();
    if (step === -2) sfx.match();
    const t = setTimeout(() => setStep((s) => s - 1), step > 0 ? 1000 : step === 0 ? 650 : step === -1 ? 800 : 1300);
    return () => clearTimeout(t);
  }, [step]);

  const started = useRef(0);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    if (step <= 0) return;
    if (!started.current) started.current = Date.now();
    const t = setTimeout(() => setClock((3 - step) * 1000 + started.current), 0);
    return () => clearTimeout(t);
  }, [step]);

  if (step > -3) {
    return (
      <Backdrop onClose={onClose} label={letter.title}>
        <div className="w-full max-w-sm">
          <div className="h-40 grid place-items-center">
            {step > 0 && (
              <div className="relative animate-[pop_.3s_ease-out]" key={step}>
                <Clock now={clock} size={130} />
                <span className="absolute -right-12 top-1/2 -translate-y-1/2 font-hand text-7xl font-bold text-white">{step}</span>
              </div>
            )}
          </div>
          <div className={step === 0 ? "animate-[nope_.12s_4]" : ""}>
            <Envelope from={letter.author} open={step <= -1} letterOut={step <= -2} seal={step > 0 ? "closed" : "cracked"} />
          </div>
        </div>
      </Backdrop>
    );
  }
  return (
    <Backdrop onClose={onClose} label={letter.title}>
      <Paper className={letter.fresh ? "animate-[letter-out_.6s_ease-out]" : ""}>
        <div className="flex items-center gap-3 mb-3">
          <Avatar who={letter.author} size={44} mood="love" />
          <div>
            <h3 className="font-hand text-3xl font-bold leading-tight text-ink">{letter.title}</h3>
            <p className="font-ui text-xs text-ink/65">Written {pretty(letter.createdAt)}{letter.mine && letter.locked ? `, still sealed until ${pretty(letter.openAt)}` : ""}</p>
          </div>
        </div>
        <p className="font-hand text-2xl text-ink whitespace-pre-wrap break-words" style={{ lineHeight: "34px" }}>{letter.body}</p>
      </Paper>
    </Backdrop>
  );
}

/** Lined letter paper. */
function Paper({ children, className = "", ...rest }) {
  return (
    <div {...rest} className={`relative w-full max-w-lg rounded-sm bg-[#FFFDF7] px-7 pt-7 pb-9 shadow-[0_18px_50px_rgba(0,0,0,.45)] ${className}`} style={{ backgroundImage: "linear-gradient(90deg,transparent 17px,#F5B5CB 17px 18.5px,transparent 18.5px), repeating-linear-gradient(transparent 0 33px,#EFDDE4 33px 34px)" }}>
      {children}
    </div>
  );
}

function Write({ them, viewer, onClose, onSaved }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [openAt, setOpenAt] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    d.setHours(9, 0, 0, 0);
    return localInput(d);
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const when = new Date(openAt);
      if (Number.isNaN(when.getTime())) throw new Error("Pick a date for it to open.");
      const res = await fetch("/api/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, openAt: when.toISOString() }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Couldn't save it, try again.");
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Backdrop onClose={onClose} label="Write a letter">
      <Paper>
        <form onSubmit={submit}>
          <div className="flex items-center gap-3 mb-4">
            <Avatar who={viewer} size={44} />
            <h3 className="font-hand text-3xl font-bold text-ink">A letter for {them}</h3>
          </div>
          <label className="block font-ui text-xs font-semibold text-ink/70 mb-1" htmlFor="l-title">On the envelope ({them === "her" ? "she" : them === "him" ? "he" : them} can see this now)</label>
          <input id="l-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required className="w-full mb-3 rounded-lg border border-blush bg-white px-3 py-2 font-hand text-2xl font-bold text-ink focus:outline-none focus:ring-2 focus:ring-rose/30" placeholder="Open when you miss me" />
          <label className="block font-ui text-xs font-semibold text-ink/70 mb-1" htmlFor="l-body">Inside</label>
          <textarea id="l-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} rows={8} required className="w-full mb-3 bg-transparent px-1 font-hand text-2xl text-ink focus:outline-none resize-none" style={{ lineHeight: "34px" }} placeholder="My love…" />
          <label className="block font-ui text-xs font-semibold text-ink/70 mb-1" htmlFor="l-when">Opens on</label>
          <input id="l-when" type="datetime-local" value={openAt} onChange={(e) => setOpenAt(e.target.value)} required className="w-full mb-4 rounded-lg border border-blush bg-white px-3 py-2 font-ui text-sm text-ink focus:outline-none focus:ring-2 focus:ring-rose/30" />
          {error && <p role="alert" className="font-ui text-sm text-rose mb-3">{error}</p>}
          <button disabled={saving} className="w-full font-ui text-base font-bold bg-rose text-paper py-3 rounded-full disabled:opacity-60">{saving ? "Sealing…" : "Seal it 💌"}</button>
        </form>
      </Paper>
    </Backdrop>
  );
}
