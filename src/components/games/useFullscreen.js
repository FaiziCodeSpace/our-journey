"use client";

import { useCallback, useEffect, useState } from "react";

/** Full screen for one element. `landscape` also turns the phone sideways. */
export function useFullscreen(ref, { landscape = false } = {}) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const onChange = () => setFull(!!ref.current && document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [ref]);
  const toggle = useCallback(async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (full) return setFull(false);
    try {
      await ref.current.requestFullscreen({ navigationUI: "hide" });
      if (landscape) await window.screen.orientation?.lock?.("landscape").catch(() => {});
    } catch {
      setFull(true); // no full screen here: fill the window instead
    }
  }, [full, ref, landscape]);
  return [full, toggle];
}
