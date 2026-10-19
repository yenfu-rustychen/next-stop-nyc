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

export function useWeather() {
  const [w, setW] = useState<WeatherPayload | null>(null);
  useEffect(() => {
    fetch("/api/weather")
      .then((r) => r.json())
      .then(setW)
      .catch(() => {});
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

export type Geo = { lat: number; lon: number; inNYC: boolean } | null;

/** Your location while LIVE is open: followed as you move. status says why there's no fix, if there isn't one. */
export type LocState = { status: "pending" | "ok" | "outside" | "denied" | "unavailable"; lat?: number; lon?: number; acc?: number };

const toLoc = (p: GeolocationPosition): LocState => {
  const { latitude: lat, longitude: lon, accuracy: acc } = p.coords;
  return { status: meters(lat, lon, MIDTOWN.lat, MIDTOWN.lon) < 40_000 ? "ok" : "outside", lat, lon, acc };
};

export function useLocation() {
  const [loc, setLoc] = useState<LocState>({ status: "pending" });
  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setTimeout(() => setLoc({ status: "unavailable" }), 0);
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => setLoc(toLoc(p)),
      // keep the last good fix through a brief signal drop (underground); only "denied" replaces it
      (e) => setLoc((l) => (e.code === e.PERMISSION_DENIED ? { status: "denied" } : l.status === "ok" ? l : { status: "unavailable" })),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);
  /** A fresh fix right now (the ◎ button), not a cached one. */
  const refresh = () =>
    new Promise<LocState>((resolve) => {
      if (!("geolocation" in navigator)) return resolve({ status: "unavailable" });
      navigator.geolocation.getCurrentPosition(
        (p) => {
          const l = toLoc(p);
          setLoc(l);
          resolve(l);
        },
        (e) => {
          const l: LocState = { status: e.code === e.PERMISSION_DENIED ? "denied" : "unavailable" };
          setLoc((prev) => (l.status === "unavailable" && prev.status === "ok" ? prev : l));
          resolve(l);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 },
      );
    });
  return { loc, refresh };
}

export function requestLocation(): Promise<Geo> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lon } = p.coords;
        resolve({ lat, lon, inNYC: meters(lat, lon, MIDTOWN.lat, MIDTOWN.lon) < 40_000 });
      },
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  });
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
