import data from "@/data/subway.json";
import { landOf, sameLand, walkMeters } from "@/lib/land";

export type Route = { id: string; name: string; color: string; text: string };
export type Station = { id: string; name: string; lat: number; lon: number; routes: string[] };
export type Dir = "N" | "S";

// The Staten Island Ferry isn't in the subway GTFS, but it's how you reach Staten Island:
// model it as a two-stop "line" between South Ferry and St. George (25 min ride).
const FERRY: Route = { id: "FERRY", name: "Staten Island Ferry", color: "#ff6319", text: "#ffffff" };
const FERRY_SEC = 25 * 60;
/** extra average wait for a boat (runs every 15–30 min) on top of the usual boarding wait */
const FERRY_WAIT = 10 * 60;

export const ROUTES = [...(data.routes as Route[]), FERRY];
export const STATIONS = data.stations as Station[];
export const SHAPES: Record<string, [number, number][]> = {
  ...(data.shapes as unknown as Record<string, [number, number][]>),
  FERRY: [[40.7013, -74.013], [40.6905, -74.0305], [40.6655, -74.0525], [40.6437, -74.0723]] as [number, number][],
};
const PATTERNS: Record<string, string[]> = { ...(data.patterns as Record<string, string[]>), "FERRY|S": ["142", "S31"], "FERRY|N": ["S31", "142"] };
const EDGES = [
  ...(data.edges as unknown as [string, Dir, string, string, number][]),
  ["FERRY", "S", "142", "S31", FERRY_SEC],
  ["FERRY", "N", "S31", "142", FERRY_SEC],
] as [string, Dir, string, string, number][];
const TRANSFERS = data.transfers as unknown as [string, string, number][];

export const routeById = new Map(ROUTES.map((r) => [r.id, r]));
export const stationById = new Map(STATIONS.map((s) => [s.id, s]));

/** Line chips shown in the UI, one per service (shuttles grouped as S). */
export const LINE_CHIPS = ROUTES.filter((r) => !["FS", "H", "SI", "FERRY"].includes(r.id));

export const routeLabel = (id: string) => (["GS", "FS", "H"].includes(id) ? "S" : id === "SI" ? "SIR" : id === "FERRY" ? "⛴" : id);

// ── geometry
export function meters(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
/** Walking minutes, with a 1.3 Manhattan-grid detour factor at ~80 m/min. */
export const walkMin = (m: number) => Math.max(1, Math.round((m * 1.3) / 80));

/** Nearest stations you can walk to — never across water (unless the point's land has none in range). */
export function nearestStations(lat: number, lon: number, n = 3, maxM = 1600) {
  const all = STATIONS.map((s) => ({ s, m: meters(lat, lon, s.lat, s.lon) })).filter((x) => x.m <= maxM);
  const here = landOf(lat, lon);
  const dry = all.filter((x) => sameLand(here, stationLand(x.s)));
  return (dry.length ? dry : all).sort((a, b) => a.m - b.m).slice(0, n);
}

const stationLandCache = new Map<string, number>();
const stationLand = (s: Station) => {
  let l = stationLandCache.get(s.id);
  if (l === undefined) stationLandCache.set(s.id, (l = landOf(s.lat, s.lon)));
  return l;
};

// ── headsigns & previous stops (for live train position interpolation)
export function terminalName(route: string, dir: Dir) {
  const p = PATTERNS[`${route}|${dir}`];
  return p ? stationById.get(p[p.length - 1])?.name ?? "" : "";
}

// Lines where N/S doesn't read as uptown/downtown to a rider
const CROSSTOWN = new Set(["L", "G", "7", "J", "Z", "GS", "FS", "H", "SI", "FERRY"]);

/** Rider-facing direction, e.g. "Downtown · to Whitehall St" or "to Flushing-Main St". */
export function directionLabel(route: string, dir: Dir) {
  const t = terminalName(route, dir);
  if (CROSSTOWN.has(route)) return t ? `to ${t}` : dir === "N" ? "Northbound" : "Southbound";
  return `${dir === "N" ? "Uptown" : "Downtown"}${t ? ` · to ${t}` : ""}`;
}

const prevMap = new Map<string, { from: string; sec: number }>();
const nextMap = new Map<string, { to: string; sec: number }>();
for (const [route, dir, from, to, sec] of EDGES) {
  const pk = `${route}|${dir}|${to}`;
  if (!prevMap.has(pk) || prevMap.get(pk)!.sec > sec) prevMap.set(pk, { from, sec });
  const nk = `${route}|${dir}|${from}`;
  if (!nextMap.has(nk) || nextMap.get(nk)!.sec > sec) nextMap.set(nk, { to, sec });
}
export const prevStop = (route: string, dir: Dir, station: string) => prevMap.get(`${route}|${dir}|${station}`);

/** Stations along a route pattern starting after `from`, in travel order. */
export function stopsAfter(route: string, dir: Dir, from: string, count = 10) {
  const out: { id: string; sec: number }[] = [];
  let cur = from, t = 0;
  for (let i = 0; i < count; i++) {
    const n = nextMap.get(`${route}|${dir}|${cur}`);
    if (!n) break;
    t += n.sec;
    out.push({ id: n.to, sec: t });
    cur = n.to;
  }
  return out;
}

// ── routing graph: nodes are station|route, plus station|walk for transfers
type Adj = { to: string; route: string | null; dir: Dir | null; sec: number }[];
const graph = new Map<string, Adj>();
const add = (from: string, e: Adj[number]) => {
  let l = graph.get(from);
  if (!l) graph.set(from, (l = []));
  l.push(e);
};
for (const [route, dir, from, to, sec] of EDGES) add(from, { to, route, dir, sec });
for (const [a, b, sec] of TRANSFERS) add(a, { to: b, route: null, dir: null, sec });

export type Leg =
  | { kind: "ride"; route: string; dir: Dir; from: string; to: string; stops: number; sec: number }
  | { kind: "transfer"; from: string; to: string; sec: number };

export type Path = { sec: number; legs: Leg[] };

const BOARD_WAIT = 240; // avg wait when boarding / switching lines
const TRANSFER_EXTRA = 60;

class Heap {
  a: [number, string][] = [];
  push(x: [number, string]) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

type Prev = { node: string; route: string | null; dir: Dir | null; sec: number };

/**
 * Multi-source Dijkstra over (station, current line). Origins carry an initial
 * cost (walking time). Returns best seconds to every station plus a path builder.
 */
export function shortestFrom(origins: { station: string; sec: number }[]) {
  const dist = new Map<string, number>();
  const prev = new Map<string, Prev | null>();
  const h = new Heap();
  for (const o of origins) {
    const k = `${o.station}|`;
    if ((dist.get(k) ?? Infinity) > o.sec) {
      dist.set(k, o.sec);
      prev.set(k, null);
      h.push([o.sec, k]);
    }
  }
  const best = new Map<string, { sec: number; node: string }>();
  while (h.size) {
    const [d, k] = h.pop();
    if (d > (dist.get(k) ?? Infinity)) continue;
    const [st, cur] = k.split("|");
    if (!best.has(st) || best.get(st)!.sec > d) best.set(st, { sec: d, node: k });
    for (const e of graph.get(st) ?? []) {
      let nk: string, nd: number;
      if (e.route === null) {
        nk = `${e.to}|`;
        nd = d + e.sec + TRANSFER_EXTRA;
      } else {
        if (!edgeOpen(e.route, st, e.to)) continue;
        nk = `${e.to}|${e.route}`;
        nd = d + e.sec + (cur === e.route ? 0 : BOARD_WAIT + (e.route === "FERRY" ? FERRY_WAIT : 0) + (conditions.penalty.get(e.route) ?? 0));
      }
      if (nd < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nd);
        prev.set(nk, { node: k, route: e.route, dir: e.dir, sec: e.sec });
        h.push([nd, nk]);
      }
    }
  }

  function pathTo(station: string): Path | null {
    const b = best.get(station);
    if (!b) return null;
    const steps: { from: string; to: string; route: string | null; dir: Dir | null; sec: number }[] = [];
    let k = b.node;
    while (prev.get(k)) {
      const p = prev.get(k)!;
      steps.push({ from: p.node.split("|")[0], to: k.split("|")[0], route: p.route, dir: p.dir, sec: p.sec });
      k = p.node;
    }
    steps.reverse();
    const legs: Leg[] = [];
    for (const s of steps) {
      const last = legs[legs.length - 1];
      if (s.route === null) {
        legs.push({ kind: "transfer", from: s.from, to: s.to, sec: s.sec });
      } else if (last && last.kind === "ride" && last.route === s.route && last.dir === s.dir) {
        last.to = s.to;
        last.stops += 1;
        last.sec += s.sec;
      } else {
        legs.push({ kind: "ride", route: s.route, dir: s.dir!, from: s.from, to: s.to, stops: 1, sec: s.sec });
      }
    }
    return { sec: b.sec, legs };
  }

  return { best, pathTo };
}

export type Trip = {
  /** total door-to-door minutes */
  min: number;
  walkOnly: boolean;
  walkStartMin: number;
  walkEndMin: number;
  board?: Station;
  alight?: Station;
  legs: Leg[];
};

/** Door-to-door estimate between two coordinates using walking + subway. */
export function planTrip(from: { lat: number; lon: number }, to: { lat: number; lon: number }): Trip {
  // walking between land masses goes over a bridge with a sidewalk (or isn't possible)
  const direct = walkMeters(from, to, meters(from.lat, from.lon, to.lat, to.lon));
  const walkDirect = Number.isFinite(direct) ? walkMin(direct) : 9999;
  // stations within ~20 min on foot; out-of-the-way places (e.g. Snug Harbor) reach further
  const near = (p: { lat: number; lon: number }) => {
    const list = nearestStations(p.lat, p.lon, 4);
    return list.length ? list : nearestStations(p.lat, p.lon, 2, 3500);
  };
  const origins = near(from).map(({ s, m }) => ({ station: s.id, sec: walkMin(m) * 60 }));
  const dests = near(to);
  let bestTrip: Trip = { min: walkDirect, walkOnly: true, walkStartMin: walkDirect, walkEndMin: 0, legs: [] };
  if (walkDirect <= 12) return bestTrip;
  const sp = origins.length && dests.length ? searchFrom(origins) : null;
  for (const { s, m } of sp ? dests : []) {
    const p = sp!.pathTo(s.id);
    if (!p || !p.legs.some((l) => l.kind === "ride")) continue;
    const endWalk = walkMin(m);
    const total = Math.round(p.sec / 60) + endWalk;
    if (total < bestTrip.min) {
      const firstRide = p.legs.find((l) => l.kind === "ride")!;
      const lastRide = [...p.legs].reverse().find((l) => l.kind === "ride")!;
      const startStation = stationById.get(firstRide.from)!;
      bestTrip = {
        min: total,
        walkOnly: false,
        walkStartMin: walkMin(meters(from.lat, from.lon, startStation.lat, startStation.lon)),
        walkEndMin: endWalk,
        board: startStation,
        alight: stationById.get(lastRide.to),
        legs: p.legs,
      };
    }
  }
  // no train and no bridge (shouldn't happen inside the city): fall back to the straight-line walk
  if (bestTrip.min >= 9999) {
    const crow = walkMin(meters(from.lat, from.lon, to.lat, to.lon));
    return { ...bestTrip, min: crow, walkStartMin: crow };
  }
  return bestTrip;
}

/**
 * Route searches cover the whole network, so reuse one per set of starting stations:
 * planning a day scores ~180 places from the same spot. Cleared when service changes.
 */
const searchCache = new Map<string, ReturnType<typeof shortestFrom>>();
function searchFrom(origins: { station: string; sec: number }[]) {
  const k = `${conditions.key}#${origins.map((o) => `${o.station}:${o.sec}`).join(",")}`;
  let sp = searchCache.get(k);
  if (!sp) {
    if (searchCache.size >= 48) searchCache.delete(searchCache.keys().next().value!);
    searchCache.set(k, (sp = shortestFrom(origins)));
  }
  return sp;
}

// ── service changes (from MTA alerts): applied to every route search
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Stations on `route` between two named stations (inclusive), using the route's pattern order. */
export function stationsBetween(route: string, aName: string, bName: string): string[] | null {
  for (const dir of ["N", "S"] as const) {
    const pat = PATTERNS[`${route}|${dir}`];
    if (!pat) continue;
    const find = (name: string) => {
      const n = norm(name);
      const exact = pat.findIndex((id) => norm(stationById.get(id)?.name ?? "") === n);
      return exact >= 0 ? exact : pat.findIndex((id) => norm(stationById.get(id)?.name ?? "").startsWith(n) || n.startsWith(norm(stationById.get(id)?.name ?? "") || "#"));
    };
    const i = find(aName), j = find(bName);
    if (i >= 0 && j >= 0) return pat.slice(Math.min(i, j), Math.max(i, j) + 1);
  }
  return null;
}

export type NetworkConditions = {
  /** route → stations with no service between them */
  blocked: Record<string, string[]>;
  /** route → extra seconds when boarding (delays) */
  penalty: Record<string, number>;
  /** routes with no service at all */
  suspended: string[];
};

let conditions: { blocked: Map<string, Set<string>>; penalty: Map<string, number>; suspended: Set<string>; key: string } = {
  blocked: new Map(),
  penalty: new Map(),
  suspended: new Set(),
  key: "",
};

export function setNetworkConditions(c: NetworkConditions) {
  const key = JSON.stringify(c);
  if (key === conditions.key) return false;
  conditions = {
    blocked: new Map(Object.entries(c.blocked).map(([r, s]) => [r, new Set(s)])),
    penalty: new Map(Object.entries(c.penalty)),
    suspended: new Set(c.suspended),
    key,
  };
  return true;
}
export const conditionsKey = () => conditions.key;

function edgeOpen(route: string, from: string, to: string) {
  if (conditions.suspended.has(route)) return false;
  const b = conditions.blocked.get(route);
  return !(b && b.has(from) && b.has(to));
}

/** Stations linked to `id` by in-system transfers (same complex). */
export function complexOf(id: string) {
  const out = new Set([id]);
  for (const [a, b] of TRANSFERS) {
    if (a === id) out.add(b);
    if (b === id) out.add(a);
  }
  return [...out];
}

/** Station-by-station path of one ride leg (for drawing it on the map). */
export function legStations(route: string, dir: Dir, from: string, to: string): string[] {
  const out = [from];
  let cur = from;
  for (let i = 0; i < 80 && cur !== to; i++) {
    const n = nextMap.get(`${route}|${dir}|${cur}`);
    if (!n) break;
    cur = n.to;
    out.push(cur);
  }
  return cur === to ? out : [from, to];
}

// ── train positions along the track: interpolate on the route's drawn shape, not in a straight line
// (straight lines cut across curves, so zoomed in a train floated off its line)
const shapeIndex = new Map<string, { pts: [number, number][]; cum: number[] }>();
const projCache = new Map<string, { d: number; off: number } | null>();

function shapeOf(route: string) {
  let s = shapeIndex.get(route);
  if (!s) {
    const pts = SHAPES[route];
    if (!pts?.length) return null;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + meters(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    shapeIndex.set(route, (s = { pts, cum }));
  }
  return s;
}

/** Where a station sits along a route's shape: distance from the start, and how far off the line it is. */
function project(route: string, st: { id: string; lat: number; lon: number }) {
  const key = `${route}|${st.id}`;
  if (projCache.has(key)) return projCache.get(key)!;
  const s = shapeOf(route);
  let best: { d: number; off: number } | null = null;
  if (s) {
    const KX = 84_300, KY = 111_320;
    for (let i = 1; i < s.pts.length; i++) {
      const [a, b] = [s.pts[i - 1], s.pts[i]];
      const ax = (a[1] - st.lon) * KX, ay = (a[0] - st.lat) * KY, bx = (b[1] - st.lon) * KX, by = (b[0] - st.lat) * KY;
      const dx = bx - ax, dy = by - ay;
      const t = dx || dy ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
      const off = Math.hypot(ax + t * dx, ay + t * dy);
      if (!best || off < best.off) best = { d: s.cum[i - 1] + t * (s.cum[i] - s.cum[i - 1]), off };
    }
  }
  projCache.set(key, best);
  return best;
}

/** A point `progress` (0–1) of the way from station a to b, following the route's track; null if the shape doesn't fit. */
export function alongTrack(route: string, a: Station, b: Station, progress: number): [number, number] | null {
  const s = shapeOf(route);
  const pa = project(route, a), pb = project(route, b);
  // branches the single drawn shape doesn't cover, or stations far apart along it: fall back to a straight line
  if (!s || !pa || !pb || pa.off > 150 || pb.off > 150 || Math.abs(pb.d - pa.d) > 4 * meters(a.lat, a.lon, b.lat, b.lon) + 500) return null;
  const target = pa.d + (pb.d - pa.d) * progress;
  let i = 1;
  while (i < s.cum.length - 1 && s.cum[i] < target) i++;
  const seg = s.cum[i] - s.cum[i - 1] || 1;
  const f = Math.max(0, Math.min(1, (target - s.cum[i - 1]) / seg));
  const [p, q] = [s.pts[i - 1], s.pts[i]];
  return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
}

/** Where a live train is right now: at its station, or partway along the track to the next one. */
export function trainLatLon(t: { status: "at" | "moving"; prev: string | null; next: string; eta: number; run: number; route: string }, nowSec: number): [number, number] | null {
  const next = stationById.get(t.next);
  if (!next) return null;
  const prev = t.prev ? stationById.get(t.prev) : null;
  if (t.status === "at" || !prev) return [next.lat, next.lon];
  const progress = Math.min(1, Math.max(0, 1 - (t.eta - nowSec) / Math.max(30, t.run)));
  return alongTrack(t.route, prev, next, progress) ?? [prev.lat + (next.lat - prev.lat) * progress, prev.lon + (next.lon - prev.lon) * progress];
}
