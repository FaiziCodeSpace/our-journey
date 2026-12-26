"use client";

import { useMemo } from "react";
import PolaroidImage from "./PolaroidImage";
import { authorLabel } from "@/lib/authorLabel";

const DAY = 86400000;

/**
 * Memories from today's date in earlier years. When there are none, a
 * surprise flashback instead: picked by today's date, so you both see the
 * same one all day and a new one tomorrow.
 */
function pick(entries, now = new Date()) {
  const today = entries
    .filter((e) => {
      const d = new Date(e.date); // entry dates are saved as UTC days
      return d.getUTCMonth() === now.getMonth() && d.getUTCDate() === now.getDate() && d.getUTCFullYear() < now.getFullYear();
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  if (today.length) {
    const years = now.getFullYear() - new Date(today[0].date).getUTCFullYear();
    return { entry: today[0], label: `On this day, ${years} year${years === 1 ? "" : "s"} ago` };
  }
  const old = entries.filter((e) => now - new Date(e.date) > 14 * DAY).sort((a, b) => (String(a._id) < String(b._id) ? -1 : 1));
  if (!old.length) return null;
  const seed = now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate();
  const entry = old[(seed * 2654435761) % old.length];
  const days = Math.floor((now - new Date(entry.date)) / DAY);
  const ago = days < 60 ? `${days} days ago` : days < 365 ? `${Math.round(days / 30)} months ago` : `${(days / 365).toFixed(1).replace(".0", "")} years ago`;
  return { entry, label: `Flashback, ${ago}` };
}

export default function OnThisDay({ entries, viewerAuthor, onOpenEntry }) {
  const found = useMemo(() => pick(entries), [entries]);
  if (!found) return null;
  const { entry, label } = found;
  return (
    <button
      onClick={() => onOpenEntry(entry)}
      className="w-full mb-5 flex items-center gap-4 text-left rounded-xl border border-blush bg-gradient-to-r from-baby-pink to-paper p-4 shadow-[3px_5px_0_rgba(74,53,64,0.10)] hover:-translate-y-0.5 transition-transform"
    >
      {entry.images?.[0] && (
        <span className="shrink-0">
          <PolaroidImage src={entry.images[0]} seed={entry._id} size="sm" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block font-ui text-xs font-semibold text-rose">✨ {label}</span>
        <span className="block font-hand text-2xl leading-tight text-ink line-clamp-2">{entry.note}</span>
        <span className="block font-ui text-[11px] text-ink/60 mt-1">{authorLabel(entry.author, viewerAuthor)} wrote this</span>
      </span>
    </button>
  );
}
