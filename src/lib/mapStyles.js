/**
 * Map looks, all from OpenFreeMap: no key, no signup, no view limits.
 * Must never import "maplibre-gl": OurLocation renders on the server too.
 */
const base = "https://tiles.openfreemap.org/styles";

export const MAP_STYLES = {
  colorful: { label: "Colourful", url: `${base}/liberty` },
  bright: { label: "Bright", url: `${base}/bright` },
  soft: { label: "Soft", url: `${base}/positron` },
  dark: { label: "Night", url: `${base}/dark` },
};

/** Used automatically if OpenFreeMap can't be reached. */
export const FALLBACK_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#F7D9E3" } },
    { id: "osm", type: "raster", source: "osm" },
  ],
};
