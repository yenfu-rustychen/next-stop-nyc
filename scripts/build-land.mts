/**
 * NYC shoreline → land masses (src/data/land.json), so walks never cross water.
 * Borough polygons (clipped to shoreline) are split into islands, then pieces that touch
 * are merged (Brooklyn + Queens = Long Island; Marble Hill joins the Bronx mainland).
 *   curl -o boroughs.geojson "https://data.cityofnewyork.us/resource/gthc-hcne.geojson?$limit=10"
 *   npx tsx scripts/build-land.mts boroughs.geojson
 */
import { readFileSync, writeFileSync } from "node:fs";
import subway from "../src/data/subway.json" with { type: "json" };

type Ring = [number, number][]; // [lat, lon]
type GeoJSON = { features: { properties: { boroname: string }; geometry: { type: string; coordinates: number[][][][] | number[][][] } }[] };

const g = JSON.parse(readFileSync(process.argv[2], "utf8")) as GeoJSON;
const pieces: { boro: string; ring: Ring; area: number }[] = [];
for (const f of g.features) {
  const polys = (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]) as number[][][][];
  for (const p of polys) {
    const ring = p[0].map(([lon, lat]) => [lat, lon] as [number, number]); // outer ring only; lakes count as land
    pieces.push({ boro: f.properties.boroname, ring, area: Math.abs(areaKm2(ring)) });
  }
}

// union pieces that share boundary vertices (~1 m)
const parent = pieces.map((_, i) => i);
const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
const seen = new Map<string, number>();
pieces.forEach((p, i) => {
  for (const [lat, lon] of p.ring) {
    const k = `${lat.toFixed(5)},${lon.toFixed(5)}`;
    const j = seen.get(k);
    if (j === undefined) seen.set(k, i);
    else if (find(j) !== find(i)) parent[find(j)] = find(i);
  }
});

const groups = new Map<number, number[]>();
pieces.forEach((_, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), i]));

const stations = (subway as unknown as { stations: { id: string; lat: number; lon: number }[] }).stations;
const masses = [...groups.values()]
  .map((idx) => {
    const area = idx.reduce((a, i) => a + pieces[i].area, 0);
    const boros = [...new Set(idx.map((i) => pieces[i].boro))];
    return { idx, area, boros };
  })
  // only land with stations matters for routing; anything else counts as "unknown" (no restriction)
  .filter((m) => stations.some((s) => m.idx.some((i) => inRing(s.lat, s.lon, pieces[i].ring))))
  .sort((a, b) => b.area - a.area)
  .map((m) => ({
    name: name(m.boros, m.idx.map((i) => pieces[i].ring)),
    area: +m.area.toFixed(2),
    rings: m.idx.filter((i) => pieces[i].area > 0.05).map((i) => simplify(pieces[i].ring, 0.00015)),
  }));

// rings as flat delta-encoded integers (1e-5°): [lat0, lon0, dLat1, dLon1, ...]
const enc = (r: Ring) => r.flatMap(([a, b], i) => (i ? [Math.round(a * 1e5) - Math.round(r[i - 1][0] * 1e5), Math.round(b * 1e5) - Math.round(r[i - 1][1] * 1e5)] : [Math.round(a * 1e5), Math.round(b * 1e5)]));
const out = { masses: masses.map(({ name, rings }) => ({ name, rings: rings.map(enc) })) };
writeFileSync("src/data/land.json", JSON.stringify(out));
for (const m of masses) console.log(`${m.name.padEnd(22)} ${String(m.area).padStart(7)} km²  rings ${m.rings.length}  pts ${m.rings.reduce((a, r) => a + r.length, 0)}`);
console.log(`land.json ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);

function name(boros: string[], rings: Ring[]) {
  const has = (lat: number, lon: number) => rings.some((r) => inRing(lat, lon, r));
  if (has(40.7128, -74.006)) return "Manhattan";
  if (has(40.7615, -73.9505)) return "Roosevelt Island";
  if (has(40.6895, -74.0168)) return "Governors Island";
  if (has(40.585, -73.815)) return "Rockaway";
  if (has(40.6085, -73.8195)) return "Broad Channel";
  if (has(40.8467, -73.786)) return "City Island";
  if (has(40.7932, -73.921)) return "Randalls Island";
  if (has(40.6501, -73.9496)) return "Brooklyn & Queens";
  if (boros.includes("Bronx") && rings.some((r) => r.length > 1000)) return "Bronx";
  return boros.join(" & ");
}

function inRing(lat: number, lon: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i], [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function areaKm2(ring: Ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][1] - ring[i][1]) * (ring[j][0] + ring[i][0]);
  return (a / 2) * 111.32 * 84.3; // deg² → km² at NYC latitude
}

/** Douglas–Peucker in degrees (tolerance 0.00015° ≈ 13–17 m). */
function simplify(ring: Ring, tol: number): Ring {
  if (ring.length < 4) return ring;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let best = -1, bestD = tol;
    for (let i = s + 1; i < e; i++) {
      const d = segDist(ring[i], ring[s], ring[e]);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([s, best], [best, e]);
    }
  }
  return ring.filter((_, i) => keep[i]);
}

function segDist(p: [number, number], a: [number, number], b: [number, number]) {
  const dx = b[1] - a[1], dy = b[0] - a[0];
  const t = dx || dy ? Math.max(0, Math.min(1, ((p[1] - a[1]) * dx + (p[0] - a[0]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p[1] - (a[1] + t * dx), p[0] - (a[0] + t * dy));
}
