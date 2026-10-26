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
  manhattan: { lat: 40.782, lon: -73.966, heading: 29, along: 5.0 / 10.5, across: 2.6 / 1.9 }, // across grew with the island (rx 2.4 → 3.0)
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

// Neighbourhood centres, so the "You" pill can say where you are on islands that are abstract shapes
const HOODS: [string, number, number][] = [
  ["Financial District", 40.7075, -74.0113], ["Tribeca", 40.7163, -74.0086], ["SoHo", 40.7233, -74.0030], ["Chinatown", 40.7158, -73.9970],
  ["Lower East Side", 40.7150, -73.9843], ["East Village", 40.7265, -73.9815], ["West Village", 40.7336, -74.0027], ["Chelsea", 40.7465, -74.0014],
  ["Flatiron", 40.7411, -73.9897], ["Midtown", 40.7549, -73.9840], ["Hell's Kitchen", 40.7638, -73.9918], ["Upper West Side", 40.7870, -73.9754],
  ["Upper East Side", 40.7736, -73.9566], ["Harlem", 40.8116, -73.9465], ["Washington Heights", 40.8417, -73.9393], ["Inwood", 40.8677, -73.9212],
  ["Roosevelt Island", 40.7614, -73.9499],
  ["DUMBO", 40.7033, -73.9903], ["Brooklyn Heights", 40.6960, -73.9936], ["Red Hook", 40.6760, -74.0090], ["Carroll Gardens", 40.6795, -73.9990],
  ["Park Slope", 40.6710, -73.9814], ["Prospect Heights", 40.6774, -73.9690], ["Williamsburg", 40.7142, -73.9614], ["Greenpoint", 40.7304, -73.9516],
  ["Bushwick", 40.6944, -73.9213], ["Bed-Stuy", 40.6872, -73.9418], ["Crown Heights", 40.6694, -73.9422], ["Sunset Park", 40.6453, -74.0121],
  ["Bay Ridge", 40.6260, -74.0300], ["Coney Island", 40.5745, -73.9805], ["Brighton Beach", 40.5776, -73.9614], ["Flatbush", 40.6409, -73.9617],
  ["Long Island City", 40.7447, -73.9485], ["Astoria", 40.7644, -73.9235], ["Jackson Heights", 40.7557, -73.8831], ["Flushing", 40.7596, -73.8301],
  ["Forest Hills", 40.7185, -73.8448], ["Jamaica", 40.7027, -73.7890], ["Rockaway Beach", 40.5832, -73.8156],
  ["South Bronx", 40.8160, -73.9195], ["Fordham", 40.8615, -73.8902], ["Riverdale", 40.8900, -73.9122], ["Pelham Bay", 40.8508, -73.8232],
  ["St. George", 40.6437, -74.0767], ["Tottenville", 40.5120, -74.2460],
];
const BOROUGH_NAME: Record<string, string> = { manhattan: "Manhattan", brooklyn: "Brooklyn", queens: "Queens", bronx: "The Bronx", staten: "Staten Island" };
/** The neighbourhood a real point is in: the nearest known centre within 2.5 km, else the borough. */
export function hoodOf(lat: number, lon: number): string {
  let best = BOROUGH_NAME[boroughOf(lat, lon)], bd = 2.5;
  for (const [name, hlat, hlon] of HOODS) {
    const d = Math.hypot((lat - hlat) * KZ, (lon - hlon) * KX);
    if (d < bd) { bd = d; best = name; }
  }
  return best;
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
  // A diorama's pull fades with distance: a phantom anchor with no offset and the weight of one 2 km away means
  // that near a diorama its offset applies in full, while a point far from every diorama (Red Hook, Bay Ridge)
  // keeps its plain map position instead of being dragged toward Prospect Park's or DUMBO's.
  let wx = 0, wz = 0, ws = 1 / (2 * 2 + 0.03);
  for (const a of anchorsOf(b, isl)) {
    const w = 1 / (((lat - a.lat) * KZ) ** 2 + ((lon - a.lon) * KX) ** 2 + 0.03);
    wx += w * a.dx; wz += w * a.dz; ws += w;
  }
  lx += wx / ws; lz += wz / ws;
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
