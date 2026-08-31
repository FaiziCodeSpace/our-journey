/**
 * Map tile style presets. This file must NEVER import "leaflet" — it's
 * imported both by LocationMap.jsx (which is leaflet-heavy, and only
 * ever loaded client-side via next/dynamic ssr:false) and by
 * OurLocation.jsx (a normal server-renderable component, for the style
 * picker buttons). If this file pulled in leaflet, that second import
 * would drag leaflet's window-touching module init into SSR and crash
 * it — which is exactly what happened when MAP_STYLES briefly lived
 * inside LocationMap.jsx itself.
 *
 * All of these are genuinely free with no API key/token — no CartoDB
 * basemaps (their free raster tiles now require a key and show an
 * "API key required" watermark instead of the map). "Dark" reuses the
 * standard OSM tiles with a CSS filter on the tile pane rather than a
 * dedicated dark tile provider, specifically so it can't be key-gated
 * out from under us the way CartoDB's was.
 */
export const MAP_STYLES = {
  classic: {
    label: "Classic",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  clean: {
    label: "Clean",
    url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, tiles by <a href="https://www.hotosm.org">Humanitarian OSM Team</a>',
  },
  topo: {
    label: "Topo",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
  },
  dark: {
    label: "Dark",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    // Applied to the Leaflet tile pane only (markers live in a separate
    // pane, so they keep their real colors) — a plain CSS trick instead
    // of a dedicated dark tile server, so there's no key to lose.
    tileFilter: "invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9)",
  },
};
