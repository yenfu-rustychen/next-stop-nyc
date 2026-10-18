import "server-only";
import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import { prevStop, routeById, type Dir } from "@/lib/subway";

const FEEDS = ["", "-ace", "-bdfm", "-g", "-jz", "-l", "-nqrw", "-si"].map(
  (s) => `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs${s}`,
);

export type LiveTrain = {
  id: string;
  route: string;
  dir: Dir;
  /** at = stopped at `next`; moving = between `prev` and `next` */
  status: "at" | "moving";
  prev: string | null;
  next: string;
  /** unix seconds the train reaches `next` */
  eta: number;
  /** typical run seconds prev → next, for client-side interpolation */
  run: number;
  upcoming: { stop: string; t: number }[];
};

export type TrainsPayload = { ts: number; trains: LiveTrain[]; feedsOk: number };

const { FeedMessage, VehiclePosition } = GtfsRealtimeBindings.transit_realtime;
const Status = VehiclePosition.VehicleStopStatus;

let cache: { at: number; data: TrainsPayload } | null = null;
let inflight: Promise<TrainsPayload> | null = null;

const toNum = (v: unknown) => (v == null ? 0 : Number(v));
const parentOf = (stopId: string) => stopId.replace(/[NS]$/, "");
const baseRoute = (r: string) => (r.endsWith("X") && routeById.has(r.slice(0, -1)) ? r.slice(0, -1) : r);

async function fetchFeed(url: string) {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return FeedMessage.decode(new Uint8Array(await res.arrayBuffer()));
}

async function load(): Promise<TrainsPayload> {
  const now = Math.floor(Date.now() / 1000);
  const results = await Promise.allSettled(FEEDS.map(fetchFeed));
  const trains: LiveTrain[] = [];
  let feedsOk = 0;
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    feedsOk++;
    const vehicles = new Map<string, { stop: string; status: number }>();
    for (const e of r.value.entity) {
      const v = e.vehicle;
      if (v?.trip?.tripId && v.stopId) vehicles.set(v.trip.tripId, { stop: v.stopId, status: v.currentStatus ?? 2 });
    }
    for (const e of r.value.entity) {
      const tu = e.tripUpdate;
      if (!tu?.trip?.tripId || !tu.trip.routeId) continue;
      const route = baseRoute(tu.trip.routeId);
      if (!routeById.has(route)) continue;
      const stus = (tu.stopTimeUpdate ?? [])
        .map((s) => ({ stop: s.stopId ?? "", t: toNum(s.arrival?.time) || toNum(s.departure?.time) }))
        .filter((s) => s.stop && s.t);
      if (!stus.length) continue;
      const dir = stus[0].stop.slice(-1) as Dir;
      if (dir !== "N" && dir !== "S") continue;
      // Drop stops already well behind us
      const upcoming = stus.filter((s) => s.t >= now - 30).map((s) => ({ stop: parentOf(s.stop), t: s.t }));
      if (!upcoming.length) continue;
      // Trips that haven't left their terminal yet are noise on the map
      if (upcoming[0].t - now > 20 * 60) continue;

      const veh = vehicles.get(tu.trip.tripId);
      const next = upcoming[0];
      const stopped = veh && veh.status === Status.STOPPED_AT && parentOf(veh.stop) === next.stop;
      const p = prevStop(route, dir, next.stop);
      trains.push({
        id: tu.trip.tripId,
        route,
        dir,
        status: stopped || !p ? "at" : "moving",
        prev: p?.from ?? null,
        next: next.stop,
        eta: next.t,
        run: p?.sec ?? 90,
        upcoming: upcoming.slice(0, 14),
      });
    }
  }
  return { ts: now, trains, feedsOk };
}

/** All live subway trains, cached for 15s across requests. */
export async function getTrains(): Promise<TrainsPayload> {
  if (cache && Date.now() - cache.at < 15_000) return cache.data;
  if (!inflight) {
    inflight = load()
      .then((data) => {
        if (data.feedsOk > 0) cache = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}
