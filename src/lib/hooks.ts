"use client";
import { useEffect, useState } from "react";
import type { TrainsPayload, LiveTrain } from "@/lib/feeds";
import type { WeatherPayload } from "@/app/api/weather/route";
import { complexOf, meters } from "@/lib/subway";

export type { LiveTrain };

export function useLiveTrains(enabled = true, everyMs = 20_000) {
  const [data, setData] = useState<TrainsPayload | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/trains");
        const json = (await res.json()) as TrainsPayload;
        if (alive && json.trains.length) {
          setData(json);
          setError(false);
        } else if (alive && !json.trains.length) setError(true);
      } catch {
        if (alive) setError(true);
      }
    };
    tick();
    const id = setInterval(tick, everyMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [enabled, everyMs]);
  return { trains: data?.trains ?? [], ts: data?.ts ?? 0, error };
}

export type { TransitPayload, TransitStop, TransitRow } from "@/lib/transit";
/** Ferries and buses near a point, refreshed every half minute (the point is rounded so a drifting GPS doesn't refetch). */
export function useTransitNearby(lat: number, lon: number, enabled = true, everyMs = 30_000) {
  const [data, setData] = useState<import("@/lib/transit").TransitPayload | null>(null);
  const la = lat.toFixed(3), lo = lon.toFixed(3);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch(`/api/transit?lat=${la}&lon=${lo}`);
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as import("@/lib/transit").TransitPayload;
        if (alive) setData(json);
      } catch {
        if (alive) setData((d) => d && { ...d, ferryOk: false, busOk: false });
      }
    };
    tick();
    const id = setInterval(tick, everyMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [enabled, everyMs, la, lo]);
  return data;
}

/** The live forecast, refreshed every ten minutes while the app stays open (the server caches it as long). */
export function useWeather() {
  const [w, setW] = useState<WeatherPayload | null>(null);
  useEffect(() => {
    const load = () =>
      fetch("/api/weather")
        .then((r) => r.json())
        .then(setW)
        .catch(() => {});
    load();
    const id = setInterval(load, 10 * 60_000);
    return () => clearInterval(id);
  }, []);
  return w;
}

/** Re-render every `ms`, returning Date.now(). */
export function useClock(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

const MIDTOWN = { lat: 40.754, lon: -73.984 };

export type Geo = { lat: number; lon: number; inNYC: boolean; acc: number } | null;

export type LocState = {
  status: "pending" | "ok" | "outside" | "denied" | "unavailable";
  lat?: number;
  lon?: number;
  /** meters; iPhones with Precise Location off report ~1–9 km */
  acc?: number;
  /** when the phone took this fix */
  at?: number;
};

/** Precise Location off (or a coarse cell/Wi-Fi guess): the dot can be blocks or miles off. */
export const ROUGH_FIX_M = 800;

const toLoc = (p: GeolocationPosition): LocState => {
  const { latitude: lat, longitude: lon, accuracy: acc } = p.coords;
  return { status: meters(lat, lon, MIDTOWN.lat, MIDTOWN.lon) < 40_000 ? "ok" : "outside", lat, lon, acc, at: p.timestamp };
};

/** What the phone last said about location — shown in the hidden diagnostics panel (triple-tap NEXT STOP). */
export const locDebug: { tries: string[] } = { tries: [] };
const note = (s: string) => {
  locDebug.tries = [...locDebug.tries.slice(-5), `${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })} ${s}`];
};
const ERR = ["", "denied", "unavailable", "timeout"];

function attempt(high: boolean, maxAge: number, timeout: number) {
  return new Promise<GeolocationPosition | GeolocationPositionError>((resolve) =>
    navigator.geolocation.getCurrentPosition(resolve, resolve, { enableHighAccuracy: high, maximumAge: maxAge, timeout }),
  );
}
const isFix = (r: GeolocationPosition | GeolocationPositionError): r is GeolocationPosition => "coords" in r;

/**
 * One fix, the way Maps does it: GPS first (precise, but slow indoors), and if that can't answer in time,
 * whatever the phone already knows from Wi-Fi/cell — a rough dot beats no dot.
 */
async function getFix(fresh: boolean): Promise<LocState> {
  if (!("geolocation" in navigator)) return { status: "unavailable" };
  let r = await attempt(true, fresh ? 0 : 15_000, 8000);
  if (!isFix(r) && r.code !== r.PERMISSION_DENIED) {
    note(`gps ${ERR[r.code]} → trying wifi/cell`);
    r = await attempt(false, 5 * 60_000, 10_000);
  }
  if (!isFix(r)) {
    note(`fix failed: ${ERR[r.code]} (${r.message})`);
    return { status: r.code === r.PERMISSION_DENIED ? "denied" : "unavailable" };
  }
  const l = toLoc(r);
  note(`fix ±${Math.round(l.acc!)} m${l.status === "outside" ? " (outside NYC)" : ""}`);
  return l;
}

/** Keep the better of two fixes: a fresh rough guess shouldn't replace a precise fix from a few seconds ago. */
const better = (prev: LocState, next: LocState) =>
  prev.status !== "ok" || next.status !== "ok" || (next.acc ?? 1e9) <= (prev.acc ?? 1e9) * 1.5 || (next.at ?? 0) - (prev.at ?? 0) > 30_000 ? next : prev;

export function useLocation() {
  const [loc, setLoc] = useState<LocState>({ status: "pending" });
  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setTimeout(() => setLoc({ status: "unavailable" }), 0);
      return;
    }
    let alive = true;
    // a quick first answer (cached or Wi-Fi) while GPS warms up
    getFix(false).then((l) => alive && setLoc((prev) => (prev.status === "pending" || l.status === "denied" ? l : better(prev, l))));
    const id = navigator.geolocation.watchPosition(
      (p) => setLoc((prev) => better(prev, toLoc(p))),
      // keep the last good fix through a brief signal drop (underground); only "denied" replaces it
      (e) => {
        note(`watch ${ERR[e.code]}`);
        setLoc((l) => (e.code === e.PERMISSION_DENIED ? { status: "denied" } : l.status === "pending" || l.status === "unavailable" ? { status: "unavailable" } : l));
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    );
    return () => {
      alive = false;
      navigator.geolocation.clearWatch(id);
    };
  }, []);
  /** A fresh fix right now (the ◎ button), not a cached one. */
  const refresh = async () => {
    const l = await getFix(true);
    setLoc((prev) => (l.status === "unavailable" && prev.status === "ok" ? prev : l));
    return l;
  };
  return { loc, refresh };
}

/** "Use mine" in setup: a fix, or why there isn't one. */
export async function requestLocation(): Promise<Geo | { error: "denied" | "unavailable" }> {
  const l = await getFix(false);
  if (l.status === "denied" || l.status === "unavailable" || l.status === "pending") return { error: l.status === "denied" ? "denied" : "unavailable" };
  return { lat: l.lat!, lon: l.lon!, inNYC: l.status === "ok", acc: l.acc! };
}

/** Arrivals at a station from the live feed, grouped by route+direction. Counts every platform in the
 *  complex (Canal St is 4 separate stops in the data — looking at one showed "no trains" at night). */
export function arrivalsAt(trains: LiveTrain[], station: string, nowSec: number) {
  const ids = new Set(complexOf(station));
  const groups = new Map<string, { route: string; dir: "N" | "S"; mins: number[] }>();
  for (const t of trains) {
    const u = t.upcoming.find((u) => ids.has(u.stop));
    if (!u || u.t < nowSec - 20) continue;
    const k = `${t.route}|${t.dir}`;
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { route: t.route, dir: t.dir, mins: [] }));
    g.mins.push(Math.max(0, Math.round((u.t - nowSec) / 60)));
  }
  return [...groups.values()]
    .map((g) => ({ ...g, mins: g.mins.sort((a, b) => a - b).slice(0, 3) }))
    .sort((a, b) => a.mins[0] - b.mins[0]);
}
