import "server-only";
import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import ferryData from "@/data/ferry.json";
import busData from "@/data/bus-stops.json";

/**
 * Ferries and buses near a point: NYC Ferry (its public GTFS + GTFS-RT trip updates), the Staten Island Ferry
 * (a fixed timetable — it has no feed) and MTA buses (the MTA's GTFS-RT trip updates, no key needed).
 * The static data in src/data was built from the agencies' GTFS by tools/build-transit.mts (rerun it when the
 * ferry timetable changes, a few times a year); the real-time feeds are fetched at most every 30 s and shared by
 * every request.
 */
export type TransitRow = { route: string; name: string; color: string; to: string; mins: number[]; sched?: boolean };
export type TransitStop = { id: string; name: string; lat: number; lon: number; m: number; rows: TransitRow[] };
export type TransitPayload = { ts: number; ferries: TransitStop[]; buses: TransitStop[]; ferryOk: boolean; busOk: boolean };
export type BusStopPin = { id: string; name: string; lat: number; lon: number; routes: string[] };
/** A bus or ferry on the move: where it is now, what it is, where it's going. */
export type Vehicle = { id: string; kind: "bus" | "ferry"; route: string; name: string; color: string; lat: number; lon: number; bearing: number | null; to: string; ts: number };

const { FeedMessage } = GtfsRealtimeBindings.transit_realtime;
const FERRY_RT = "http://nycferry.connexionz.net/rtt/public/utility/gtfsrealtime.aspx/tripupdate";
const FERRY_VP = "http://nycferry.connexionz.net/rtt/public/utility/gtfsrealtime.aspx/vehicleposition";
const BUS_RT = "https://gtfsrt.prod.obanyc.com/tripUpdates";
const BUS_VP = "https://gtfsrt.prod.obanyc.com/vehiclePositions";
const KX = 84300, KZ = 111320; // metres per degree at NYC
const meters = (aLat: number, aLon: number, bLat: number, bLon: number) => Math.hypot((aLat - bLat) * KZ, (aLon - bLon) * KX);

type FerryTrip = { r: string; h: string; s: string; t: [string, number][] };
type Landing = { id: string; name: string; lat: number; lon: number };
const ferry = ferryData as unknown as {
  stops: Landing[];
  routes: Record<string, { name: string; color: string }>;
  services: Record<string, { days: number[]; start: string; end: string; add: string[]; drop: string[] }>;
  trips: Record<string, FerryTrip>;
};
const bus = busData as unknown as { routes: Record<string, { name: string; long: string; color: string }>; stops: Landing[] };
const busStopById = new Map(bus.stops.map((s) => [s.id, s]));
const landingById = new Map(ferry.stops.map((s) => [s.id, s]));
const busRoute = (id: string) => bus.routes[id] ?? bus.routes[id.replace(/^X/, "")];

// The Staten Island Ferry: free, Whitehall ↔ St. George, every 30 minutes with 15-minute rush-hour service on weekdays
const SIF = { route: "SIF", name: "Staten Island Ferry", color: "#ff6319" };
const SIF_STOPS: (Landing & { to: string })[] = [
  { id: "sif-whitehall", name: "Whitehall Terminal", lat: 40.701, lon: -74.0132, to: "St. George" },
  { id: "sif-stgeorge", name: "St. George Terminal", lat: 40.6437, lon: -74.0723, to: "Whitehall" },
];
function sifDepartures(dow: number) {
  const out: number[] = [];
  for (let m = 0; m < 24 * 60; m += 30) out.push(m);
  if (dow > 0 && dow < 6) for (let m = 6 * 60; m < 24 * 60; m += 30) if ((m >= 6 * 60 && m < 9.5 * 60) || (m >= 15.5 * 60 && m < 20 * 60)) out.push(m + 15);
  return out.sort((a, b) => a - b);
}

/** The clock in New York: yyyymmdd, day of week and minutes since midnight. */
function nycClock(ms = Date.now()) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" }).formatToParts(new Date(ms));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "0";
  return { date: `${g("year")}${g("month")}${g("day")}`, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday")), min: (Number(g("hour")) % 24) * 60 + Number(g("minute")) };
}
type Clock = ReturnType<typeof nycClock>;
function ferryServiceOn(id: string, date: string, dow: number) {
  const s = ferry.services[id];
  if (!s) return false;
  if (s.add.includes(date)) return true;
  if (s.drop.includes(date)) return false;
  return s.days[dow] === 1 && date >= s.start && date <= s.end;
}
/** A ferry headsign without its pattern suffix — "East 34th Street (E R A)" → "East 34th Street" — and with one spelling of "St". */
const headsign = (h: string) => h.replace(/\s*\([^)]*\)\s*$/, "").replace(/St\./g, "St").trim();

// ── the real-time feeds, cached for 30 s ──
type Arrival = { trip: string; route: string; t: number; last: string; lastId: string };
type Feed = { at: number; ok: boolean; byStop: Map<string, Arrival[]>; lastByTrip: Map<string, string>; trips: Map<string, { route: string; dir: number; stops: string[] }> };
const feeds: Record<"ferry" | "bus", { cache: Feed | null; inflight: Promise<Feed> | null }> = { ferry: { cache: null, inflight: null }, bus: { cache: null, inflight: null } };

async function fetchFeed(kind: "ferry" | "bus"): Promise<Feed> {
  const byStop = new Map<string, Arrival[]>(), lastByTrip = new Map<string, string>(), trips = new Map<string, { route: string; dir: number; stops: string[] }>();
  try {
    const res = await fetch(kind === "ferry" ? FERRY_RT : BUS_RT, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (!res.ok) throw new Error(String(res.status));
    const fm = FeedMessage.decode(new Uint8Array(await res.arrayBuffer()));
    for (const e of fm.entity) {
      const tu = e.tripUpdate;
      if (!tu?.trip?.tripId) continue;
      const stus = tu.stopTimeUpdate ?? [];
      if (!stus.length) continue;
      const route = kind === "ferry" ? ferry.trips[tu.trip.tripId]?.r ?? "" : tu.trip.routeId ?? "";
      if (!route) continue;
      // where the trip ends: buses list every remaining stop, the ferry feed only the next one or two, so its
      // terminus comes from the timetable
      const ft = kind === "ferry" ? ferry.trips[tu.trip.tripId] : undefined;
      const lastId = ft ? ft.t[ft.t.length - 1][0] : stus[stus.length - 1].stopId ?? "";
      const last = kind === "ferry" ? headsign(ft?.h ?? "") : busStopById.get(lastId)?.name ?? "";
      lastByTrip.set(tu.trip.tripId, last);
      trips.set(tu.trip.tripId, { route, dir: tu.trip.directionId ?? 0, stops: stus.map((s) => s.stopId ?? "").filter(Boolean) });
      for (const s of stus) {
        const t = Number(s.departure?.time ?? s.arrival?.time ?? 0);
        if (!s.stopId || !t || s.stopId === lastId) continue; // a trip that ends here doesn't leave from here
        let l = byStop.get(s.stopId);
        if (!l) byStop.set(s.stopId, (l = []));
        l.push({ trip: tu.trip.tripId, route, t, last, lastId });
      }
    }
    return { at: Date.now(), ok: true, byStop, lastByTrip, trips };
  } catch {
    return { at: Date.now(), ok: false, byStop, lastByTrip, trips };
  }
}

/** Every bus route, for the picker. */
export function busRouteList() {
  return Object.entries(bus.routes)
    .map(([id, r]) => ({ id, name: r.name, long: r.long, color: r.color }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
export type BusRouteView = { id: string; name: string; long: string; color: string; stops: BusStopPin[]; path: [number, number][][]; vehicles: Vehicle[] };
/** One bus route to follow: its stops and line drawn from the trips running right now, and every bus on it. */
export async function busRouteView(id: string): Promise<BusRouteView | null> {
  const r = busRoute(id);
  if (!r) return null;
  const [tu, fleet] = await Promise.all([feed("bus"), vehiclesIn("bus")]);
  const stopIds = new Set<string>();
  const longest: Record<number, string[]> = {};
  for (const t of tu.trips.values()) {
    if (t.route !== id && busRoute(t.route)?.name !== r.name) continue;
    for (const s of t.stops) stopIds.add(s);
    if (!longest[t.dir] || t.stops.length > longest[t.dir].length) longest[t.dir] = t.stops;
  }
  const stops = [...stopIds].map((s) => busStopById.get(s)).filter((s): s is Landing => !!s).map((s) => ({ ...s, routes: [r.name] }));
  const path = Object.values(longest).map((ids) => ids.map((s) => busStopById.get(s)).filter((s): s is Landing => !!s).map((s): [number, number] => [s.lat, s.lon])).filter((p) => p.length > 1);
  return { id, name: r.name, long: r.long, color: r.color, stops, path, vehicles: fleet.filter((v) => v.route === r.name) };
}
async function feed(kind: "ferry" | "bus"): Promise<Feed> {
  const f = feeds[kind];
  if (f.cache && Date.now() - f.cache.at < 30_000) return f.cache;
  if (!f.inflight) f.inflight = fetchFeed(kind).then((r) => { f.cache = r.ok || !f.cache ? r : f.cache; f.inflight = null; return f.cache; });
  return f.inflight;
}

// ── where every bus and ferry is right now, cached for 15 s ──
const fleets: Record<"ferry" | "bus", { cache: { at: number; list: Vehicle[] } | null; inflight: Promise<Vehicle[]> | null }> = { ferry: { cache: null, inflight: null }, bus: { cache: null, inflight: null } };
async function fetchFleet(kind: "ferry" | "bus"): Promise<Vehicle[]> {
  const out: Vehicle[] = [];
  try {
    const [res, tu] = await Promise.all([fetch(kind === "ferry" ? FERRY_VP : BUS_VP, { cache: "no-store", signal: AbortSignal.timeout(12_000) }), feed(kind)]);
    if (!res.ok) throw new Error(String(res.status));
    const fm = FeedMessage.decode(new Uint8Array(await res.arrayBuffer()));
    for (const e of fm.entity) {
      const v = e.vehicle;
      if (!v?.position || v.position.latitude == null || v.position.longitude == null) continue;
      const trip = v.trip?.tripId ?? "";
      const routeId = kind === "ferry" ? ferry.trips[trip]?.r ?? "" : v.trip?.routeId ?? "";
      const r = kind === "ferry" ? ferry.routes[routeId] : busRoute(routeId);
      if (!r) continue;
      const to = kind === "ferry" ? headsign(ferry.trips[trip]?.h ?? "") : tu.lastByTrip.get(trip) ?? busStopById.get(v.stopId ?? "")?.name ?? "";
      out.push({
        id: `${kind}:${v.vehicle?.id ?? e.id}`, kind, route: kind === "ferry" ? routeId : r.name, name: kind === "ferry" ? `${r.name} ferry` : r.name, color: r.color,
        lat: +v.position.latitude.toFixed(5), lon: +v.position.longitude.toFixed(5), bearing: v.position.bearing && v.position.bearing > 0 ? Math.round(v.position.bearing) : null, to, ts: Number(v.timestamp ?? 0),
      });
    }
  } catch {}
  return out;
}
/** Buses inside a map view (capped), or the whole ferry fleet. */
export async function vehiclesIn(kind: "ferry" | "bus", bbox?: [number, number, number, number]): Promise<Vehicle[]> {
  const f = fleets[kind];
  let list: Vehicle[];
  if (f.cache && Date.now() - f.cache.at < 15_000) list = f.cache.list;
  else {
    if (!f.inflight) f.inflight = fetchFleet(kind).then((l) => { if (l.length || !f.cache) f.cache = { at: Date.now(), list: l }; f.inflight = null; return f.cache!.list; });
    list = await f.inflight;
  }
  if (!bbox) return list;
  const [a, b, c, d] = bbox;
  return list.filter((v) => v.lat >= a && v.lat <= c && v.lon >= b && v.lon <= d).slice(0, 300);
}

const mins = (ts: number, now: number) => Math.max(0, Math.round((ts - now) / 60));
/** Group a stop's arrivals into rows: one per route and destination, the next three times. */
function rows(list: Arrival[], now: number, label: (route: string) => { name: string; color: string } | undefined, maxMin = 90) {
  const g = new Map<string, TransitRow>();
  for (const a of list.sort((a, b) => a.t - b.t)) {
    if (a.t < now - 60 || a.t > now + maxMin * 60) continue;
    const r = label(a.route);
    if (!r) continue;
    const k = `${a.route}|${a.last}`;
    let row = g.get(k);
    if (!row) g.set(k, (row = { route: a.route, name: r.name, color: r.color, to: a.last, mins: [] }));
    if (row.mins.length < 3) row.mins.push(mins(a.t, now));
  }
  return [...g.values()].sort((a, b) => a.mins[0] - b.mins[0]);
}

/** A ferry landing's board: live times first, the timetable where the feed has none. */
function landingRows(s: Landing, now: number, clock: Clock, fr: Feed): TransitRow[] {
  const sif = SIF_STOPS.find((x) => x.id === s.id);
  if (sif) {
    const next = sifDepartures(clock.dow).map((d) => d - clock.min).filter((d) => d >= -1 && d <= 90).slice(0, 3).map((d) => Math.max(0, d));
    return next.length ? [{ route: SIF.route, name: SIF.name, color: SIF.color, to: sif.to, mins: next, sched: true }] : [];
  }
  const live = rows(fr.byStop.get(s.id) ?? [], now, (r) => ferry.routes[r]);
  const seen = new Set((fr.byStop.get(s.id) ?? []).map((a) => a.trip));
  const sched: Arrival[] = [];
  for (const [id, t] of Object.entries(ferry.trips)) {
    if (seen.has(id) || !ferryServiceOn(t.s, clock.date, clock.dow)) continue;
    const st = t.t.find(([stop]) => stop === s.id);
    if (!st || st === t.t[t.t.length - 1]) continue; // a trip that ends here doesn't leave from here
    const dm = st[1] - clock.min;
    if (dm < -1 || dm > 90) continue;
    sched.push({ trip: id, route: t.r, t: now + dm * 60, last: headsign(t.h), lastId: t.t[t.t.length - 1][0] });
  }
  const timetable = rows(sched, now, (r) => ferry.routes[r]).map((r) => ({ ...r, sched: true })).filter((r) => !live.some((l) => l.route === r.route && l.to === r.to));
  return [...live, ...timetable].sort((a, b) => a.mins[0] - b.mins[0]);
}
const stopOf = (s: Landing, m: number, rowsOf: TransitRow[]): TransitStop => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, m: Math.round(m), rows: rowsOf });

/** One landing's board (tapped on the map or in the sheet). */
export async function landingAt(id: string, from?: { lat: number; lon: number }): Promise<TransitStop | null> {
  const s = landingById.get(id) ?? SIF_STOPS.find((x) => x.id === id);
  if (!s) return null;
  const fr = await feed("ferry");
  return stopOf(s, from ? meters(from.lat, from.lon, s.lat, s.lon) : 0, landingRows(s, Math.floor(Date.now() / 1000), nycClock(), fr));
}
/** One bus stop's board, with its twin across the street folded in (the other direction). */
export async function busStopAt(id: string, from?: { lat: number; lon: number }): Promise<TransitStop | null> {
  const s = busStopById.get(id);
  if (!s) return null;
  const br = await feed("bus"), now = Math.floor(Date.now() / 1000);
  const out = stopOf(s, from ? meters(from.lat, from.lon, s.lat, s.lon) : 0, rows(br.byStop.get(s.id) ?? [], now, busRoute, 60));
  for (const t of bus.stops) {
    if (t.id === s.id || t.name !== s.name || meters(s.lat, s.lon, t.lat, t.lon) > 120) continue;
    for (const row of rows(br.byStop.get(t.id) ?? [], now, busRoute, 60)) if (!out.rows.some((x) => x.route === row.route && x.to === row.to)) out.rows.push(row);
  }
  out.rows.sort((a, b) => a.mins[0] - b.mins[0]);
  return out;
}
/** Bus stops inside a map view, with the routes that have something coming (for the map's Bus layer). */
export async function busStopsIn(minLat: number, minLon: number, maxLat: number, maxLon: number): Promise<BusStopPin[]> {
  const br = await feed("bus");
  const out: BusStopPin[] = [];
  for (const s of bus.stops) {
    if (s.lat < minLat || s.lat > maxLat || s.lon < minLon || s.lon > maxLon) continue;
    const routes = [...new Set((br.byStop.get(s.id) ?? []).map((a) => busRoute(a.route)?.name ?? a.route))];
    out.push({ ...s, routes });
    if (out.length >= 400) break;
  }
  return out;
}

export async function getTransit(lat: number, lon: number): Promise<TransitPayload> {
  const now = Math.floor(Date.now() / 1000);
  const clock = nycClock();
  const [fr, br] = await Promise.all([feed("ferry"), feed("bus")]);

  // ferries: the nearest landings within a 20-minute walk
  const ferries: TransitStop[] = [];
  const near = [...ferry.stops, ...SIF_STOPS].map((s) => ({ s, m: meters(lat, lon, s.lat, s.lon) })).filter((x) => x.m < 1200).sort((a, b) => a.m - b.m).slice(0, 3);
  for (const { s, m } of near) {
    const r = landingRows(s, now, clock, fr);
    if (r.length) ferries.push(stopOf(s, m, r));
  }

  // buses: the nearest stops within a 6-minute walk that have something coming
  const buses: TransitStop[] = [];
  const stops = bus.stops.filter((s) => Math.abs(s.lat - lat) < 0.006 && Math.abs(s.lon - lon) < 0.008).map((s) => ({ s, m: meters(lat, lon, s.lat, s.lon) })).filter((x) => x.m < 500).sort((a, b) => a.m - b.m);
  for (const { s, m } of stops) {
    const r = rows(br.byStop.get(s.id) ?? [], now, busRoute, 60);
    if (!r.length) continue;
    // the two sides of a street share a name: one block, both directions
    const twin = buses.find((b) => b.name === s.name);
    if (twin) {
      for (const row of r) if (!twin.rows.some((x) => x.route === row.route && x.to === row.to)) twin.rows.push(row);
      twin.rows.sort((a, b) => a.mins[0] - b.mins[0]);
      continue;
    }
    buses.push(stopOf(s, m, r));
    if (buses.length >= 3) break;
  }
  for (const b of buses) b.rows = b.rows.slice(0, 5);
  return { ts: now, ferries, buses, ferryOk: fr.ok, busOk: br.ok };
}
