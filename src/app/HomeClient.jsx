"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSession, signOut } from "next-auth/react";
import { BookHeart, Gamepad2, Heart, Mail, MapPin, Sparkles } from "lucide-react";
import RelationshipTimeline from "@/components/RelationshipTimeline";
import MemoriesFeed from "@/components/MemoriesFeed";
import DiarySpread from "@/components/DiarySpread";
import EntryModal from "@/components/EntryModal";
import AddMemoryModal from "@/components/AddMemoryModal";
import OurLocation from "@/components/OurLocation";
import NotificationBell from "@/components/NotificationBell";
import OnThisDay from "@/components/OnThisDay";
import Letters from "@/components/Letters";
import HeartRain from "@/components/HeartRain";
import PermissionGate from "@/components/PermissionGate";
import { useLiveLocation } from "@/lib/useLiveLocation";
import { formatDistance } from "@/lib/geo";
import { getOtherIdentity, names } from "@/lib/identity";

const GamesHub = dynamic(() => import("@/components/games/GamesHub"), {
  ssr: false,
  loading: () => <p className="font-ui text-sm text-ink/60 text-center py-16">Setting up the table…</p>,
});

const TABS = [
  { id: "journey", label: "Journey", Icon: Sparkles },
  { id: "diary", label: "Diary", Icon: BookHeart },
  { id: "location", label: "Map", Icon: MapPin },
  { id: "games", label: "Games", Icon: Gamepad2 },
  { id: "letters", label: "Letters", Icon: Mail },
];

const entryId = (e) => e?._id || e?.id;

export default function HomePage() {
  const { data: session, status } = useSession();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [tab, setTab] = useState("journey");
  const [game, setGame] = useState(null);
  const [openEntry, setOpenEntry] = useState(null);
  const [editingEntry, setEditingEntry] = useState(null); // {} = adding, an entry = editing
  const [toast, setToast] = useState(null);
  const [hearts, setHearts] = useState(0);
  const [places, setPlaces] = useState(null);

  const viewerAuthor = session?.user?.author;
  const them = viewerAuthor ? names(getOtherIdentity(viewerAuthor)) : { subj: "", obj: "", poss: "" };

  const onLocationSaved = useCallback((data) => {
    setPlaces(data);
    if (data.newRecord && data.closest) setToast(`New closest-ever record: ${formatDistance(data.closest.distanceMeters)} 💕`);
  }, []);
  const live = useLiveLocation({ onSaved: onLocationSaved });

  const loadEntries = useCallback(async () => {
    const res = await fetch("/api/entries");
    if (!res.ok) throw new Error("Couldn't load your memories. Try refreshing.");
    const list = await res.json();
    setEntries(list);
    return list;
  }, []);

  const openMemory = useCallback(
    async (id) => {
      try {
        const found = (await loadEntries()).find((e) => entryId(e) === id);
        setTab("journey");
        if (found) setOpenEntry(found);
        else setToast("That memory was deleted.");
      } catch (err) {
        setToast(err.message);
      }
    },
    [loadEntries]
  );

  /** Follows links from notifications: /?tab=games&game=uno, /?memory=<id> */
  const followUrl = useCallback(
    (url) => {
      const q = new URL(url, window.location.origin).searchParams;
      if (q.get("memory")) openMemory(q.get("memory"));
      if (TABS.some((t) => t.id === q.get("tab"))) setTab(q.get("tab"));
      if (q.get("game")) setGame(q.get("game"));
    },
    [openMemory]
  );

  const started = useRef(false);
  useEffect(() => {
    if (status !== "authenticated" || started.current) return;
    started.current = true;
    loadEntries()
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
    if (window.location.search) {
      const url = window.location.href;
      window.history.replaceState(null, "", "/");
      setTimeout(() => followUrl(url), 0);
    }
  }, [status, loadEntries, followUrl]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e) => e.data?.type === "open-url" && followUrl(e.data.url);
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [followUrl]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const onIncoming = useCallback(
    (n) => {
      setToast(n.title);
      if (n.type === "heart") setHearts((h) => h + 1);
      if (n.type === "memory_created") loadEntries().catch(() => {});
    },
    [loadEntries]
  );

  async function sendHeart() {
    try {
      const res = await fetch("/api/heart", { method: "POST" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setHearts((h) => h + 1);
      setToast(`${them.subj} will feel that ❤️`);
    } catch (err) {
      setToast(err.message || "Couldn't send it, check your connection.");
    }
  }

  function handleSaved(saved) {
    setEntries((prev) => {
      const exists = prev.some((e) => entryId(e) === entryId(saved));
      return exists ? prev.map((e) => (entryId(e) === entryId(saved) ? saved : e)) : [...prev, saved];
    });
    setToast(entryId(editingEntry) ? "Memory updated 💕" : "Memory saved 💕");
  }

  function handleDeleted(deleted) {
    setEntries((prev) => prev.filter((e) => entryId(e) !== entryId(deleted)));
    if (entryId(openEntry) === entryId(deleted)) setOpenEntry(null);
    setToast("Memory deleted");
  }

  if (status === "loading") {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="font-ui text-sm text-ink/60">Loading...</p>
      </main>
    );
  }

  const showsMemories = tab === "journey" || tab === "diary";

  return (
    <main className="min-h-screen flex flex-col">
      <header className="pt-5 sm:pt-8 pb-3 px-4 sm:px-8 flex items-center justify-between max-w-7xl mx-auto w-full">
        <div className="w-20 sm:w-24 flex items-center">
          <NotificationBell onOpen={(n) => followUrl(n.memoryId ? `/?memory=${n.memoryId}` : n.url || "/")} onIncoming={onIncoming} />
          <button onClick={sendHeart} aria-label={`Tell ${them.obj} you're thinking of them`} title="Thinking of you" className="h-9 w-9 flex items-center justify-center rounded-full text-rose hover:bg-baby-pink/60 active:scale-90 transition">
            <Heart size={19} fill="currentColor" className="animate-[heartbeat_2.4s_ease-in-out_infinite]" />
          </button>
        </div>
        <div className="text-center">
          <h1 className="font-hand text-3xl sm:text-5xl text-ink rotate-[-1deg]">Memory Lane</h1>
        </div>
        <button onClick={() => signOut({ callbackUrl: "/login" })} className="font-ui text-xs text-ink/60 hover:text-rose transition-colors w-20 sm:w-24 text-right">
          Sign out
        </button>
      </header>

      <nav aria-label="Sections" className="grid grid-cols-5 gap-1 sm:flex sm:justify-center sm:gap-2 mb-4 sm:mb-6 px-3">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => { setTab(id); setGame(null); }}
            aria-current={tab === id ? "page" : undefined}
            className={`font-ui text-xs sm:text-sm flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 sm:px-5 sm:py-1.5 rounded-2xl sm:rounded-full transition-colors ${
              tab === id ? "bg-rose text-paper" : "bg-baby-pink/70 text-ink/75 hover:bg-baby-pink"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      {live.status === "gps-off" && tab !== "location" && tab !== "games" && (
        <p role="status" className="mx-auto mb-4 px-4 py-2 rounded-full bg-paper border border-rose/30 font-ui text-xs text-rose">
          Turn on your phone&rsquo;s location so {them.subj === "He" || them.subj === "She" ? them.subj.toLowerCase() : them.subj} can see you on the map
        </p>
      )}

      <div className={`flex-1 px-3 sm:px-8 w-full max-w-7xl mx-auto ${showsMemories ? "pb-28" : "pb-8"}`}>
        {showsMemories && loading ? (
          <p className="font-ui text-sm text-ink/60 text-center py-16">Loading your memories...</p>
        ) : showsMemories && loadError ? (
          <p className="font-ui text-sm text-rose text-center py-16">{loadError}</p>
        ) : (
          <>
            {tab === "journey" && (
              <>
                <OnThisDay entries={entries} viewerAuthor={viewerAuthor} onOpenEntry={setOpenEntry} />
                <div className="flex flex-col lg:flex-row lg:items-start gap-6 lg:gap-8">
                  <div className="w-full lg:w-[46%] lg:sticky lg:top-6">
                    <RelationshipTimeline entries={entries} viewerAuthor={viewerAuthor} onOpenEntry={setOpenEntry} />
                  </div>
                  <div className="w-full lg:flex-1 lg:min-w-0">
                    <MemoriesFeed entries={entries} viewerAuthor={viewerAuthor} onOpenEntry={setOpenEntry} />
                  </div>
                </div>
              </>
            )}
            {tab === "diary" && <DiarySpread entries={entries} viewerAuthor={viewerAuthor} />}
            {tab === "location" && (
              <div className="max-w-3xl mx-auto">
                <OurLocation viewerIdentity={viewerAuthor} live={live} data={places} setData={setPlaces} />
              </div>
            )}
            {tab === "games" && <GamesHub viewer={viewerAuthor} game={game} setGame={setGame} onToast={setToast} />}
            {tab === "letters" && <Letters viewer={viewerAuthor} onToast={setToast} />}
          </>
        )}
      </div>

      {showsMemories && (
        <button
          onClick={() => setEditingEntry({})}
          className="fixed left-1/2 -translate-x-1/2 z-30 font-ui text-sm font-semibold bg-rose text-paper px-5 py-3 rounded-full shadow-[0_4px_14px_rgba(181,56,79,0.35)] hover:brightness-110 active:scale-95 transition"
          style={{ bottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
        >
          + Add more memories
        </button>
      )}

      {toast && (
        <div role="status" className="fixed left-1/2 -translate-x-1/2 z-[80] w-max max-w-[90vw] text-center font-ui text-xs font-semibold bg-ink text-paper px-4 py-2 rounded-full shadow-lg animate-[fade-in_0.2s_ease-out]" style={{ bottom: "max(5.5rem, calc(env(safe-area-inset-bottom) + 4.5rem))" }}>
          {toast}
        </div>
      )}
      {hearts > 0 && <HeartRain key={hearts} onDone={() => setHearts(0)} />}
      {status === "authenticated" && <PermissionGate live={live} />}

      {openEntry && (
        <EntryModal
          entry={openEntry}
          viewerAuthor={viewerAuthor}
          onClose={() => setOpenEntry(null)}
          onEdit={(entry) => {
            setOpenEntry(null);
            setEditingEntry(entry);
          }}
          onDelete={handleDeleted}
        />
      )}
      {editingEntry && (
        <AddMemoryModal
          entry={entryId(editingEntry) ? editingEntry : null}
          onClose={() => setEditingEntry(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      )}
    </main>
  );
}
