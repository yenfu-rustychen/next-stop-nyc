/**
 * Your planned day on the clay city. The islands are abstract, so a real stop is placed by borough: its position
 * inside the real borough's footprint is mapped into that island's outline — Times Square's stop lands near the
 * Times Square diorama, a Coney Island stop at Brooklyn's south edge.
 */
import { ISLANDS, ISLETS, insideIsland, islandAt, type Island } from "@/lib/city3d-world";
import { LANDMARKS } from "@/lib/city3d-scenes";

export type PlanStop = { uid: string; placeId: string; name: string; hood: string; lat: number; lon: number; start: number; mins: number; blurb?: string; done?: boolean };

// Real borough frames: centre, the heading of the island's long axis in the real world (degrees east of north),
// and how many island units per km along and across that axis.
const FRAMES: Record<string, { lat: number; lon: number; heading: number; along: number; across: number }> = {
  manhattan: { lat: 40.782, lon: -73.966, heading: 29, along: 4.2 / 10.5, across: 1.7 / 1.9 },
  brooklyn: { lat: 40.645, lon: -73.95, heading: 0, along: 2.3 / 8, across: 3.2 / 8.5 },
  queens: { lat: 40.725, lon: -73.83, heading: 0, along: 2.2 / 9, across: 3.0 / 10 },
  bronx: { lat: 40.85, lon: -73.875, heading: 0, along: 1.9 / 5, across: 2.6 / 6 },
  staten: { lat: 40.58, lon: -74.15, heading: 0, along: 1.9 / 7, across: 2.6 / 8 },
};
const KX = 84.3, KZ = 111.32; // km per degree at NYC

/** Which borough a real point is in (a rough split; the islands are rough too). */
export function boroughOf(lat: number, lon: number): string {
  if (lat < 40.65 && lon < -74.04) return "staten";
  // the East River from the Brooklyn Bridge up to Hell Gate, then the Harlem River to Spuyten Duyvil
  const eastRiver = lat < 40.8 ? -73.995 + (lat - 40.7) * 0.65 : lat < 40.85 ? -73.934 : -73.934 + (lat - 40.85) * 0.5;
  if (lat >= 40.698 && lat <= 40.88 && lon >= -74.03 && lon < eastRiver) return "manhattan";
  if (lat > 40.8) return "bronx";
  // Brooklyn vs Queens: a line from Newtown Creek down to Jamaica Bay
  const side = (lon + 73.96) * (40.6 - 40.74) - (lat - 40.74) * (-73.85 + 73.96);
  return side > 0 ? "brooklyn" : "queens";
}
// the harbor islets are their own little plinths
const ISLETS_LL: { id: string; lat: number; lon: number }[] = [
  { id: "liberty", lat: 40.6892, lon: -74.0445 },
  { id: "ellis", lat: 40.6995, lon: -74.0396 },
  { id: "governors", lat: 40.6895, lon: -74.0168 },
  { id: "roosevelt", lat: 40.7614, lon: -73.9499 },
];

/** A real point in an island's own frame (before any nudging). */
function frameLocal(b: string, lat: number, lon: number): [number, number] {
  const fr = FRAMES[b];
  const ex = (lon - fr.lon) * KX, nz = (lat - fr.lat) * KZ; // km east, km north
  const h = (fr.heading * Math.PI) / 180;
  // along the borough's axis (north-ish) and across it (east-ish)
  const along = nz * Math.cos(h) + ex * Math.sin(h), across = ex * Math.cos(h) - nz * Math.sin(h);
  return [across * fr.across, -along * fr.along];
}
function toLocal(isl: Island, x: number, z: number): [number, number] {
  const dx = x - isl.x, dz = z - isl.z;
  const c = Math.cos(-isl.rot), s = Math.sin(-isl.rot);
  return [dx * c + dz * s, -dx * s + dz * c];
}
// The dioramas aren't where a plain map projection would put them, so each landmark records how far its real spot
// sits from its diorama; a point in between is nudged by its neighbours' offsets (inverse-distance weights).
// Midtown then lands by the Empire State, not down by Chinatown.
const anchorCache = new Map<string, { lat: number; lon: number; dx: number; dz: number }[]>();
function anchorsOf(b: string, isl: Island) {
  let a = anchorCache.get(b);
  if (!a) {
    a = LANDMARKS.filter((l) => l.borough === b && insideIsland(isl, l.x, l.z)).map((l) => {
      const [mx, mz] = frameLocal(b, l.lat, l.lon), [dx, dz] = toLocal(isl, l.x, l.z);
      return { lat: l.lat, lon: l.lon, dx: dx - mx, dz: dz - mz };
    });
    anchorCache.set(b, a);
  }
  return a;
}

/** World position for a real point, kept inside its island. */
export function stopToWorld(lat: number, lon: number): { x: number; z: number; borough: string } {
  for (const i of ISLETS_LL)
    if (Math.hypot((lat - i.lat) * KZ, (lon - i.lon) * KX) < 0.7) {
      const isl = ISLETS.find((x) => x.id === i.id)!;
      const [x, z] = islandAt(isl, 0, 0.2);
      return { x, z, borough: "manhattan" };
    }
  const b = boroughOf(lat, lon);
  const isl = ISLANDS.find((i) => i.id === b) as Island;
  let [lx, lz] = frameLocal(b, lat, lon);
  let wx = 0, wz = 0, ws = 0;
  for (const a of anchorsOf(b, isl)) {
    const w = 1 / (((lat - a.lat) * KZ) ** 2 + ((lon - a.lon) * KX) ** 2 + 0.03);
    wx += w * a.dx; wz += w * a.dz; ws += w;
  }
  if (ws) { lx += wx / ws; lz += wz / ws; }
  // pull anything that falls off the plinth back toward its centre
  for (let k = 0; k < 20; k++) {
    const [x, z] = islandAt(isl, lx, lz);
    if (insideIsland(isl, x, z, 0.3)) break;
    lx *= 0.92;
    lz *= 0.92;
  }
  const [x, z] = islandAt(isl, lx, lz);
  return { x, z, borough: b };
}
