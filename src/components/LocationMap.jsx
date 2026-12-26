"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_STYLES, FALLBACK_STYLE } from "@/lib/mapStyles";
import { avatarSvg } from "@/lib/avatar";
import { greatCircle, circleRing, haversineDistanceMeters, formatDistance } from "@/lib/geo";

maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

const GLIDE_MS = 2500; // how long a character takes to walk to a new position
const WALK_MIN_M = 3;

/** A round badge with a chibi face, a pointer and a name. CSS in globals.css. */
function makePerson(who, meta) {
  const el = document.createElement("div");
  el.className = "ml-person";
  el.style.setProperty("--who", meta.color);
  el.style.setProperty("--soft", meta.colorSoft);
  const badge = document.createElement("div");
  badge.className = "ml-badge";
  badge.innerHTML = avatarSvg(who, { size: 54 });
  const tag = document.createElement("span");
  tag.className = "ml-tag";
  tag.textContent = meta.label;
  badge.append(tag);
  el.append(badge);
  return el;
}

const feature = (type, coordinates, properties = {}) => ({ type: "Feature", properties, geometry: { type, coordinates } });
const collection = (features) => ({ type: "FeatureCollection", features });

function addOverlays(map, meColor, herColor) {
  if (map.getSource("ml-line")) return;
  map.addSource("ml-accuracy", { type: "geojson", data: collection([]) });
  map.addSource("ml-line", { type: "geojson", lineMetrics: true, data: collection([]) });
  map.addLayer({ id: "ml-accuracy", type: "fill", source: "ml-accuracy", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.13 } });
  const line = (id, paint) =>
    map.addLayer({ id, type: "line", source: "ml-line", layout: { "line-cap": "round", "line-join": "round" }, paint });
  line("ml-line-glow", { "line-color": "#B5384F", "line-width": 14, "line-blur": 12, "line-opacity": 0.35 });
  line("ml-line", {
    "line-width": 4.5,
    "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, meColor, 0.5, "#B5384F", 1, herColor],
  });
}

/**
 * The live map: two walking characters, a glowing line stretched between
 * them with a heart travelling along it, and the distance in the middle.
 * React only hands over new positions; everything else runs off one
 * animation frame loop so movement is smooth instead of jumping per update.
 */
export default function LocationMap({ me, her, meMeta, herMeta, tileStyle, fitSignal }) {
  const boxRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    // Each mount gets its own holder, so an old map can finish quietly.
    const holder = document.createElement("div");
    holder.style.cssText = "width:100%;height:100%";
    boxRef.current.append(holder);
    const map = new maplibregl.Map({
      container: holder,
      style: (MAP_STYLES[tileStyle] || MAP_STYLES.colorful).url,
      center: [70, 30],
      zoom: 3,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    const people = {}; // who -> { marker, el, from, to, now, t0, accuracy, color }
    const heartEl = document.createElement("div");
    heartEl.className = "ml-heart";
    heartEl.textContent = "❤️";
    const pillEl = document.createElement("div");
    pillEl.className = "ml-distance";
    const heart = new maplibregl.Marker({ element: heartEl });
    const pill = new maplibregl.Marker({ element: pillEl });
    let path = null;
    let dirty = true;
    let fitted = false;
    let ready = false;
    let usingFallback = false;
    let raf = 0;

    map.on("style.load", () => {
      addOverlays(map, meMeta.color, herMeta.color);
      ready = true;
      dirty = true;
    });
    map.on("error", (e) => {
      // Only when the style itself never arrived, not for one missing tile.
      if (ready || usingFallback) return;
      console.warn("[map] switching to the backup map:", e.error?.message);
      usingFallback = true;
      map.setStyle(FALLBACK_STYLE);
    });

    function redraw() {
      const a = people.me?.now;
      const b = people.her?.now;
      path = a && b ? greatCircle(a, b) : null;
      if (ready && map.getSource("ml-line")) {
        map.getSource("ml-line").setData(collection(path ? [feature("LineString", path)] : []));
        map.getSource("ml-accuracy").setData(
          collection(
            Object.values(people)
              .filter((p) => p.accuracy > 15 && p.accuracy < 20000)
              .map((p) => feature("Polygon", [circleRing(p.now, p.accuracy)], { color: p.color }))
          )
        );
        dirty = false;
      }
      if (path) {
        pillEl.textContent = formatDistance(haversineDistanceMeters(a, b));
        pill.setLngLat(path[Math.floor(path.length / 2)]).addTo(map);
        heart.setLngLat(path[0]).addTo(map);
      } else {
        pill.remove();
        heart.remove();
      }
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      for (const p of Object.values(people)) {
        if (!p.to) continue;
        const k = Math.min(1, (t - p.t0) / GLIDE_MS);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        p.now = {
          latitude: p.from.latitude + (p.to.latitude - p.from.latitude) * e,
          longitude: p.from.longitude + (p.to.longitude - p.from.longitude) * e,
        };
        p.marker.setLngLat([p.now.longitude, p.now.latitude]);
        dirty = true;
        if (k === 1) {
          p.to = null;
          p.el.classList.remove("ml-walking");
        }
      }
      if (dirty) redraw();
      if (path) {
        const f = (t / 5000) % 1;
        const i = f * (path.length - 1);
        const n = Math.floor(i);
        const [x1, y1] = path[n];
        const [x2, y2] = path[Math.min(n + 1, path.length - 1)];
        heart.setLngLat([x1 + (x2 - x1) * (i - n), y1 + (y2 - y1) * (i - n)]);
        heartEl.style.opacity = String(Math.min(1, Math.sin(f * Math.PI) * 3));
      }
    }
    raf = requestAnimationFrame(frame);

    function fit(animate = true) {
      const pts = Object.values(people).map((p) => p.to || p.now);
      if (!pts.length) return;
      if (pts.length === 1) {
        map.easeTo({ center: [pts[0].longitude, pts[0].latitude], zoom: 14, duration: animate ? 900 : 0 });
        return;
      }
      const bounds = new maplibregl.LngLatBounds();
      greatCircle(pts[0], pts[1]).forEach((c) => bounds.extend(c));
      map.fitBounds(bounds, { padding: { top: 90, bottom: 50, left: 55, right: 55 }, maxZoom: 16.5, duration: animate ? 900 : 0 });
    }

    apiRef.current = {
      fit,
      setStyle(id) {
        ready = false;
        usingFallback = false;
        map.setStyle((MAP_STYLES[id] || MAP_STYLES.colorful).url);
      },
      setPerson(who, loc, meta) {
        let p = people[who];
        if (!loc) {
          if (p) {
            p.marker.remove();
            delete people[who];
            dirty = true;
          }
          return;
        }
        const pos = { latitude: loc.latitude, longitude: loc.longitude };
        if (!p) {
          const el = makePerson(who, meta);
          const marker = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([pos.longitude, pos.latitude]).addTo(map);
          p = people[who] = { marker, el, now: pos, to: null, color: meta.color };
        } else {
          const target = p.to || p.now;
          const moved = haversineDistanceMeters(target, pos);
          if (moved > 0.5) {
            p.from = p.now;
            p.to = pos;
            p.t0 = performance.now();
            if (moved > WALK_MIN_M) p.el.classList.add("ml-walking");
          }
        }
        p.accuracy = loc.accuracy;
        p.el.classList.toggle("ml-stale", !!loc.stale);
        dirty = true;
      },
      /** Frames both of you once. After that the view is yours. */
      settle() {
        const n = Object.keys(people).length;
        if (n > (fitted || 0)) {
          fit(!!fitted);
          fitted = n;
        }
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      apiRef.current = null;
      holder.remove();
      // Removing it mid-download throws "signal is aborted" in the console,
      // so let the open downloads end first.
      let gone = false;
      const remove = () => {
        if (!gone) map.remove();
        gone = true;
      };
      if (map.loaded()) remove();
      else {
        map.once("idle", remove);
        setTimeout(remove, 8000);
      }
    };
    // Built once; later changes go through apiRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const firstStyle = useRef(tileStyle);
  useEffect(() => {
    if (firstStyle.current === tileStyle) return;
    firstStyle.current = tileStyle;
    apiRef.current?.setStyle(tileStyle);
  }, [tileStyle]);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    api.setPerson("me", me, meMeta);
    api.setPerson("her", her, herMeta);
    api.settle();
  }, [me, her, meMeta, herMeta]);

  useEffect(() => {
    if (fitSignal) apiRef.current?.fit();
  }, [fitSignal]);

  return <div ref={boxRef} className="h-full w-full" />;
}
