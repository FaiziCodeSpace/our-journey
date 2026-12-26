const EARTH_RADIUS_M = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle distance between two {latitude, longitude} points, in
 * meters, via the Haversine formula. Returns null if either point is
 * missing rather than throwing — callers deal with "no distance yet"
 * constantly (one person hasn't shared a location).
 */
export function haversineDistanceMeters(a, b) {
  if (!a || !b) return null;
  if (
    typeof a.latitude !== "number" ||
    typeof a.longitude !== "number" ||
    typeof b.latitude !== "number" ||
    typeof b.longitude !== "number"
  ) {
    return null;
  }

  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Formats a distance in meters as "42 m", "3.2 km", "128 km", etc. */
export function formatDistance(meters) {
  if (meters == null || Number.isNaN(meters)) return "—";
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

/** Points along the shortest path over the globe, for drawing the line. */
export function greatCircle(a, b, steps = 96) {
  const [la1, lo1, la2, lo2] = [a.latitude, a.longitude, b.latitude, b.longitude].map(toRad);
  const d = 2 * Math.asin(
    Math.sqrt(Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2)
  );
  if (!(d > 1e-7)) return [[a.longitude, a.latitude], [b.longitude, b.latitude]];
  const out = [];
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(la1) * Math.cos(lo1) + B * Math.cos(la2) * Math.cos(lo2);
    const y = A * Math.cos(la1) * Math.sin(lo1) + B * Math.cos(la2) * Math.sin(lo2);
    const z = A * Math.sin(la1) + B * Math.sin(la2);
    let lon = (Math.atan2(y, x) * 180) / Math.PI;
    // keep the line continuous when it crosses the date line
    if (prev != null) lon += 360 * Math.round((prev - lon) / 360);
    prev = lon;
    out.push([lon, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI]);
  }
  return out;
}

/** A circle of a real-world radius, as a GeoJSON ring. */
export function circleRing(center, radiusM, steps = 48) {
  const dLat = ((radiusM / EARTH_RADIUS_M) * 180) / Math.PI;
  const dLon = dLat / Math.max(0.01, Math.cos(toRad(center.latitude)));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * 2 * Math.PI;
    return [center.longitude + dLon * Math.cos(t), center.latitude + dLat * Math.sin(t)];
  });
}
