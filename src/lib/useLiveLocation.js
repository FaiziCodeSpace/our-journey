"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { haversineDistanceMeters } from "@/lib/geo";

const SHARING_KEY = "memory-lane:location-sharing-enabled";
const MOVE_M = 4;
const MIN_GAP_MS = 4000; // while moving, at most one save per 4s
const HEARTBEAT_MS = 60000; // while still, say "still here" once a minute
const RETRY_MS = 12000; // location switched off: keep checking for it
const MAX_ACCURACY_M = 50000;

export const wantsSharing = () => {
  try {
    return localStorage.getItem(SHARING_KEY) === "true";
  } catch {
    return false;
  }
};
const remember = (on) => {
  try {
    localStorage.setItem(SHARING_KEY, String(on));
  } catch {}
};

/**
 * Shares this phone's position for as long as the app is open, on any tab.
 * status: off | asking | on | gps-off | denied | unsupported
 * Once permission is given the browser remembers it, so later visits start
 * by themselves with no popup.
 */
export function useLiveLocation({ onSaved }) {
  const [status, setStatus] = useState("off");
  const watch = useRef(null);
  const retry = useRef(null);
  const last = useRef({ pos: null, at: 0 });
  const saved = useRef(onSaved);
  const startRef = useRef(null);

  useEffect(() => {
    saved.current = onSaved;
  }, [onSaved]);

  const halt = useCallback(() => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    clearTimeout(retry.current);
  }, []);

  const send = useCallback(async ({ latitude, longitude, accuracy }) => {
    if (accuracy > MAX_ACCURACY_M) return;
    const now = Date.now();
    const { pos, at } = last.current;
    const moved = pos ? haversineDistanceMeters(pos, { latitude, longitude }) : Infinity;
    if (now - at < MIN_GAP_MS || (moved < MOVE_M && now - at < HEARTBEAT_MS - 5000)) return;
    last.current = { pos: { latitude, longitude }, at: now };
    try {
      const res = await fetch("/api/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latitude, longitude, accuracy }),
      });
      if (res.ok && watch.current != null) saved.current?.(await res.json());
      if (!res.ok) last.current.at = 0;
    } catch {
      last.current.at = 0; // offline: the next reading tries again
    }
  }, []);

  /** Resolves once we know the outcome, so the welcome screen can wait. */
  const start = useCallback(
    () =>
      new Promise((resolve) => {
        if (!("geolocation" in navigator)) {
          setStatus("unsupported");
          return resolve("unsupported");
        }
        halt();
        setStatus((s) => (s === "gps-off" ? s : "asking"));
        watch.current = navigator.geolocation.watchPosition(
          (p) => {
            setStatus("on");
            remember(true);
            send(p.coords);
            resolve("on");
          },
          (err) => {
            if (err.code === err.PERMISSION_DENIED) {
              halt();
              remember(false);
              setStatus("denied");
              return resolve("denied");
            }
            // Allowed, but the phone's location is switched off or has no fix.
            halt();
            remember(true);
            setStatus("gps-off");
            retry.current = setTimeout(() => startRef.current?.(), RETRY_MS);
            resolve("gps-off");
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 }
        );
      }),
    [halt, send]
  );

  const stop = useCallback(async () => {
    halt();
    remember(false);
    last.current = { pos: null, at: 0 };
    setStatus("off");
    await fetch("/api/location", { method: "DELETE" }).catch(() => {});
  }, [halt]);

  useEffect(() => {
    startRef.current = start;
    const kickoff = setTimeout(() => wantsSharing() && start(), 0);
    const beat = setInterval(() => {
      if (watch.current != null) {
        navigator.geolocation.getCurrentPosition((p) => watch.current != null && send(p.coords), () => {}, {
          enableHighAccuracy: true, maximumAge: 5000, timeout: 20000,
        });
      }
    }, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && wantsSharing()) start();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(kickoff);
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisible);
      halt();
    };
  }, [start, send, halt]);

  return { status, start, stop };
}
