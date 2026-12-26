"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const POLL_MS = 1100;

/**
 * Keeps one game in sync with the server. The server decides everything;
 * this sends moves and asks what changed about once a second.
 */
export function useGame(type, onToast) {
  const [game, setGame] = useState(null);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const tell = useCallback((text) => {
    onToast(text);
    setMessage({ text, key: Date.now() });
  }, [onToast]);
  const alive = useRef(true);
  const url = `/api/games/${type}`;

  const accept = useCallback((data, sentAt) => {
    if (!alive.current || !data?.type) return;
    // How far this phone's clock is from the server's, for shared timers.
    const offset = data.now - (sentAt + Date.now()) / 2;
    setGame((prev) => (prev && data.v < prev.v ? prev : { ...data, offset }));
  }, []);

  useEffect(() => {
    alive.current = true;
    let timer = null;
    let fails = 0;
    async function loop() {
      if (document.visibilityState !== "hidden") {
        const sentAt = Date.now();
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error();
          accept(await res.json(), sentAt);
          fails = 0;
          if (alive.current) setOffline(false);
        } catch {
          if (++fails >= 3 && alive.current) setOffline(true);
        }
      }
      if (alive.current) timer = setTimeout(loop, POLL_MS);
    }
    timer = setTimeout(loop, 0);
    return () => {
      alive.current = false;
      clearTimeout(timer);
      fetch(url, {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "leave" }),
      }).catch(() => {});
    };
  }, [url, accept]);

  const act = useCallback(
    async (action) => {
      setBusy(true);
      const sentAt = Date.now();
      try {
        const res = await fetch(url, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          tell(data.error || "That didn't go through, try again.");
          return false;
        }
        accept(data, sentAt);
        return true;
      } catch {
        tell("No connection. Try again in a moment.");
        return false;
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [url, accept, tell]
  );

  /** Fire and forget: emoji shouldn't lock any buttons or show errors. */
  const send = useCallback(
    (action) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) }).catch(() => {}),
    [url]
  );

  return { game, act, send, offline, busy, message, tell };
}
