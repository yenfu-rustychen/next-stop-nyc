/**
 * Preprocess MTA GTFS static (data/raw/gtfs) into a compact JSON the app ships with.
 *
 *   curl -L -o data/raw/gtfs.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip
 *   unzip -o data/raw/gtfs.zip -d data/raw/gtfs
 *   npx tsx scripts/build-subway.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

const DIR = "data/raw/gtfs";
const read = (f: string) =>
  parse(readFileSync(`${DIR}/${f}`), { columns: true, skip_empty_lines: true }) as Record<string, string>[];

const toSec = (t: string) => {
  const [h, m, s] = t.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};
const r5 = (n: number) => Math.round(n * 1e5) / 1e5;

// ---- routes
const routes = read("routes.txt")
  .filter((r) => !["FX", "5X", "6X", "7X"].includes(r.route_id)) // express variants share the base bullet
  .map((r) => ({
    id: r.route_id,
    name: r.route_long_name,
    color: `#${r.route_color || "808183"}`,
    text: `#${r.route_text_color || "FFFFFF"}`,
    sort: Number(r.route_sort_order || 99),
  }))
  .sort((a, b) => a.sort - b.sort);
const routeIds = new Set(routes.map((r) => r.id));
const baseRoute = (id: string) => (id.endsWith("X") && routeIds.has(id.slice(0, -1)) ? id.slice(0, -1) : id);

// ---- stations (parent stops)
const stopRows = read("stops.txt");
const parentOf = new Map<string, string>();
const stations = new Map<string, { id: string; name: string; lat: number; lon: number; routes: Set<string> }>();
for (const s of stopRows) {
  if (s.location_type === "1") {
    stations.set(s.stop_id, { id: s.stop_id, name: s.stop_name, lat: r5(+s.stop_lat), lon: r5(+s.stop_lon), routes: new Set() });
  } else if (s.parent_station) {
    parentOf.set(s.stop_id, s.parent_station);
  }
}

// ---- trips: keep weekday service for representative timing
const trips = read("trips.txt");
const tripInfo = new Map<string, { route: string; shape: string; service: string }>();
for (const t of trips) tripInfo.set(t.trip_id, { route: baseRoute(t.route_id), shape: t.shape_id, service: t.service_id });

// ---- stop_times: walk each trip, record consecutive station pairs (edges)
type EdgeAgg = { times: number[] };
const edges = new Map<string, EdgeAgg>(); // key route|dir|from|to
const tripStops = new Map<string, { st: string; sec: number; seq: number; dir: string }[]>();
for (const row of read("stop_times.txt")) {
  const info = tripInfo.get(row.trip_id);
  if (!info || !routeIds.has(info.route)) continue;
  const parent = parentOf.get(row.stop_id) ?? row.stop_id;
  const dir = row.stop_id.slice(-1); // N or S
  let list = tripStops.get(row.trip_id);
  if (!list) tripStops.set(row.trip_id, (list = []));
  list.push({ st: parent, sec: toSec(row.arrival_time), seq: +row.stop_sequence, dir });
}

// Longest weekday trip per route+dir -> canonical stop pattern
const patterns = new Map<string, { trip: string; stops: string[] }>();
for (const [tripId, list] of tripStops) {
  list.sort((a, b) => a.seq - b.seq);
  const info = tripInfo.get(tripId)!;
  const dir = list[0].dir;
  // Only weekday daytime trips define the network; late-night local runs would
  // otherwise make express lines look like they stop everywhere.
  const daytime = /Weekday/i.test(info.service) && list[0].sec >= 6 * 3600 && list[0].sec <= 21 * 3600;
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    const k = `${daytime ? "D" : "X"}|${info.route}|${dir}|${a.st}|${b.st}`;
    let e = edges.get(k);
    if (!e) edges.set(k, (e = { times: [] }));
    if (e.times.length < 40) e.times.push(Math.max(30, b.sec - a.sec));
    stations.get(a.st)?.routes.add(info.route);
    stations.get(b.st)?.routes.add(info.route);
  }
  if (!/Weekday/i.test(info.service)) continue;
  const pk = `${info.route}|${dir}`;
  const cur = patterns.get(pk);
  if (!cur || list.length > cur.stops.length) patterns.set(pk, { trip: tripId, stops: list.map((x) => x.st) });
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

// Compact edge list: [route, dir, from, to, seconds]
// Daytime edges, plus off-hours edges only for routes with no daytime service (e.g. none today, but safe)
const edgeList: [string, string, string, string, number][] = [];
const dayRoutes = new Set<string>();
for (const k of edges.keys()) if (k.startsWith("D|")) dayRoutes.add(k.split("|")[1]);
for (const [k, v] of edges) {
  const [kind, route, dir, from, to] = k.split("|");
  if (kind === "X" && dayRoutes.has(route)) continue;
  edgeList.push([route, dir, from, to, median(v.times)]);
}

// ---- transfers between distinct stations (station complexes)
const transfers: [string, string, number][] = [];
for (const t of read("transfers.txt")) {
  const a = parentOf.get(t.from_stop_id) ?? t.from_stop_id;
  const b = parentOf.get(t.to_stop_id) ?? t.to_stop_id;
  if (a !== b && stations.has(a) && stations.has(b)) transfers.push([a, b, +t.min_transfer_time || 180]);
}

// ---- shapes: one simplified polyline per route+dir pattern (N only, lines are symmetric enough)
const shapePts = new Map<string, [number, number, number][]>();
for (const p of read("shapes.txt")) {
  let l = shapePts.get(p.shape_id);
  if (!l) shapePts.set(p.shape_id, (l = []));
  l.push([+p.shape_pt_sequence, +p.shape_pt_lat, +p.shape_pt_lon]);
}

function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let max = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const dx = b[1] - a[1], dy = b[0] - a[0];
    const d = Math.abs(dy * p[1] - dx * p[0] + b[1] * a[0] - b[0] * a[1]) / (Math.hypot(dx, dy) || 1e-9);
    if (d > max) { max = d; idx = i; }
  }
  if (max <= tol) return [a, b];
  return [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)];
}

const shapes: Record<string, [number, number][]> = {};
for (const r of routes) {
  // Prefer the N pattern's own shape; fall back to the station sequence
  const pat = patterns.get(`${r.id}|N`) ?? patterns.get(`${r.id}|S`);
  if (!pat) continue;
  const shapeId = tripInfo.get(pat.trip)?.shape;
  const raw = shapeId ? shapePts.get(shapeId) : undefined;
  let line: [number, number][];
  if (raw && raw.length > 1) {
    line = raw.sort((a, b) => a[0] - b[0]).map(([, la, lo]) => [la, lo]);
  } else {
    line = pat.stops.map((id) => stations.get(id)!).filter(Boolean).map((s) => [s.lat, s.lon]);
  }
  shapes[r.id] = simplify(line, 0.00008).map(([la, lo]) => [r5(la), r5(lo)]);
}

const out = {
  generated: new Date().toISOString().slice(0, 10),
  routes: routes.map(({ sort: _s, ...r }) => r),
  stations: [...stations.values()]
    .filter((s) => s.routes.size > 0)
    .map((s) => ({ ...s, routes: [...s.routes].sort((a, b) => routes.findIndex((r) => r.id === a) - routes.findIndex((r) => r.id === b)) })),
  patterns: Object.fromEntries([...patterns].map(([k, v]) => [k, v.stops])),
  edges: edgeList,
  transfers,
  shapes,
};
writeFileSync("src/data/subway.json", JSON.stringify(out));
console.log(
  `routes ${out.routes.length}, stations ${out.stations.length}, patterns ${Object.keys(out.patterns).length}, edges ${edgeList.length}, transfers ${transfers.length}, shape pts ${Object.values(shapes).reduce((n, s) => n + s.length, 0)}`,
);
