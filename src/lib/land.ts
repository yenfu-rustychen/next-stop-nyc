import land from "@/data/land.json";

/** NYC land masses (Manhattan, Bronx, Brooklyn & Queens, Staten Island, Rockaway, …) so walks never cross water. */
type Ring = { pts: Float64Array; minLat: number; maxLat: number; minLon: number; maxLon: number };

const MASSES = (land as unknown as { masses: { name: string; rings: number[][] }[] }).masses.map((m) => ({
  name: m.name,
  rings: m.rings.map(decode),
}));

function decode(d: number[]): Ring {
  const pts = new Float64Array(d.length);
  let lat = 0, lon = 0;
  for (let i = 0; i < d.length; i += 2) {
    lat += d[i];
    lon += d[i + 1];
    pts[i] = lat / 1e5;
    pts[i + 1] = lon / 1e5;
  }
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (let i = 0; i < pts.length; i += 2) {
    minLat = Math.min(minLat, pts[i]); maxLat = Math.max(maxLat, pts[i]);
    minLon = Math.min(minLon, pts[i + 1]); maxLon = Math.max(maxLon, pts[i + 1]);
  }
  return { pts, minLat, maxLat, minLon, maxLon };
}

function inRing(lat: number, lon: number, r: Ring) {
  if (lat < r.minLat || lat > r.maxLat || lon < r.minLon || lon > r.maxLon) return false;
  const p = r.pts;
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i] > lat !== p[j] > lat && lon < ((p[j + 1] - p[i + 1]) * (lat - p[i])) / (p[j] - p[i]) + p[i + 1]) inside = !inside;
  }
  return inside;
}

/** Meters from a point to the nearest edge of a ring (flat-earth approximation, fine at city scale). */
function edgeMeters(lat: number, lon: number, r: Ring) {
  const KX = 84_300, KY = 111_320; // meters per degree of lon / lat at NYC
  const p = r.pts;
  let best = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = (p[j + 1] - lon) * KX, ay = (p[j] - lat) * KY;
    const bx = (p[i + 1] - lon) * KX, by = (p[i] - lat) * KY;
    const dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

const cache = new Map<string, number>();

/**
 * Which land mass a point is on (index into MASSES), or -1 if unknown.
 * Points just off the shoreline — piers, waterfront parks, GPS drift — snap to land within 150 m.
 */
export function landOf(lat: number, lon: number): number {
  const k = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  const hit = cache.get(k);
  if (hit !== undefined) return hit;
  let found = MASSES.findIndex((m) => m.rings.some((r) => inRing(lat, lon, r)));
  if (found < 0) {
    let best = 150;
    MASSES.forEach((m, i) =>
      m.rings.forEach((r) => {
        const d = edgeMeters(lat, lon, r);
        if (d < best) {
          best = d;
          found = i;
        }
      }),
    );
  }
  if (cache.size > 5000) cache.clear();
  cache.set(k, found);
  return found;
}

/** True unless both points are on known, different land masses. */
export const sameLand = (a: number, b: number) => a < 0 || b < 0 || a === b;

export const landName = (i: number) => MASSES[i]?.name ?? "unknown";

const flat = (aLat: number, aLon: number, bLat: number, bLon: number) => Math.hypot((aLon - bLon) * 84_300, (aLat - bLat) * 111_320);

/** Bridges with a sidewalk — the only way to walk between land masses. Ends are where you get on and off. */
const BRIDGES = (
  [
    ["Brooklyn Bridge", 40.7123, -74.0042, 40.6995, -73.9897],
    ["Manhattan Bridge", 40.7162, -73.9955, 40.6995, -73.987],
    ["Williamsburg Bridge", 40.718, -73.984, 40.7105, -73.961],
    ["Queensboro Bridge", 40.761, -73.964, 40.753, -73.942],
    ["Roosevelt Island Bridge", 40.7626, -73.9461, 40.7604, -73.9403],
    ["Willis Avenue Bridge", 40.7997, -73.9318, 40.8059, -73.9271],
    ["Third Avenue Bridge", 40.8055, -73.9325, 40.8086, -73.929],
    ["Madison Avenue Bridge", 40.8143, -73.9352, 40.8158, -73.9297],
    ["145th Street Bridge", 40.8203, -73.9372, 40.8199, -73.9311],
    ["Macombs Dam Bridge", 40.828, -73.9348, 40.8285, -73.93],
    ["High Bridge", 40.842, -73.931, 40.8422, -73.9268],
    ["Washington Bridge", 40.8466, -73.93, 40.8455, -73.925],
    ["University Heights Bridge", 40.8625, -73.915, 40.8619, -73.9106],
    ["Broadway Bridge", 40.8726, -73.9113, 40.8752, -73.9105],
  ] as const
)
  .map(([name, aLat, aLon, bLat, bLon]) => ({ name, a: { lat: aLat, lon: aLon, land: landOf(aLat, aLon) }, b: { lat: bLat, lon: bLon, land: landOf(bLat, bLon) } }))
  .filter((br) => br.a.land >= 0 && br.b.land >= 0 && br.a.land !== br.b.land);

/**
 * Walking distance in straight-line meters (before the grid detour factor).
 * Same land mass: as the crow flies. Different land masses: via the best walkable bridge, or Infinity.
 */
export function walkMeters(from: { lat: number; lon: number }, to: { lat: number; lon: number }, crow: number): number {
  const la = landOf(from.lat, from.lon), lb = landOf(to.lat, to.lon);
  if (sameLand(la, lb)) return crow;
  let best = Infinity;
  for (const br of BRIDGES) {
    for (const [p, q] of [[br.a, br.b], [br.b, br.a]] as const) {
      if (p.land !== la || q.land !== lb) continue;
      best = Math.min(best, flat(from.lat, from.lon, p.lat, p.lon) + flat(p.lat, p.lon, q.lat, q.lon) + flat(q.lat, q.lon, to.lat, to.lon));
    }
  }
  return best;
}
