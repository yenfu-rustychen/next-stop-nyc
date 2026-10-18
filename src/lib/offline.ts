"use client";
import { useSyncExternalStore } from "react";
import { PLACES } from "@/data/places";
import { placeById, travel } from "@/lib/engine";
import { tripRouteLines } from "@/lib/routeLines";
import { meters } from "@/lib/subway";
import type { TripState } from "@/lib/store";

/**
 * Underground mode: when LIVE starts, download what today's plan needs so it keeps working
 * with no signal — the app code already loaded, art for the stops (and places near them),
 * and dark map tiles around each stop and along every train line on the way.
 */

const LIVE_TILES = ["World_Dark_Gray_Base", "World_Dark_Gray_Reference"]; // must match MapView's dark theme
const tileUrl = (layer: string, z: number, x: number, y: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${layer}/MapServer/tile/${z}/${y}/${x}`;

function tileXY(lat: number, lon: number, z: number) {
  const n = 2 ** z, r = (lat * Math.PI) / 180;
  return { x: Math.floor(((lon + 180) / 360) * n), y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n) };
}

/** Every URL today's plan needs offline (tiles, art, code). */
export function offlineUrls(trip: TripState, withTiles = true): string[] {
  const stops = trip.stops.map((s) => placeById.get(s.placeId)).filter((p): p is NonNullable<typeof p> => !!p);
  const urls = new Set<string>();

  // code + styles this session already loaded (so a cold start offline still boots)
  for (const e of performance.getEntriesByType("resource")) {
    const u = new URL(e.name);
    if (u.origin === location.origin && u.pathname.startsWith("/_next/static/")) urls.add(u.pathname);
  }

  // art: the plan's stops and anything nearby that One More Stop / Change My Mind might suggest
  for (const p of PLACES) if (stops.some((s) => meters(s.lat, s.lon, p.lat, p.lon) < 1200)) urls.add(`/art/places/${p.id}.webp`);

  if (withTiles) {
    const tiles = new Set<string>();
    const add = (lat: number, lon: number, z: number, r: number) => {
      const { x, y } = tileXY(lat, lon, z);
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) tiles.add(`${z}/${x + dx}/${y + dy}`);
    };
    // around each stop (and the start): street level
    for (const p of [trip.origin, ...stops]) for (const [z, r] of [[13, 1], [14, 1], [15, 1], [16, 1]] as const) add(p.lat, p.lon, z, r);
    // along each leg — the map follows your train at these zooms
    let from: { lat: number; lon: number } = trip.origin;
    for (const p of stops) {
      for (const line of tripRouteLines(from, p, travel(from, p))) {
        for (let i = 1; i < line.pts.length; i++) {
          const [a, b] = [line.pts[i - 1], line.pts[i]];
          const steps = Math.max(1, Math.ceil(meters(a[0], a[1], b[0], b[1]) / 250));
          for (let k = 0; k <= steps; k++) {
            const lat = a[0] + ((b[0] - a[0]) * k) / steps, lon = a[1] + ((b[1] - a[1]) * k) / steps;
            for (const z of [13, 14, 15]) add(lat, lon, z, 0);
          }
        }
      }
      from = p;
    }
    for (const t of tiles) {
      const [z, x, y] = t.split("/").map(Number);
      for (const layer of LIVE_TILES) urls.add(tileUrl(layer, z, x, y));
    }
  }
  return [...urls];
}

// ── status, for the LIVE info panel
type Status = { state: "saving" | "ready"; added: number; total: number } | null;
let status: Status = null;
const listeners = new Set<() => void>();
const set = (s: Status) => {
  status = s;
  listeners.forEach((l) => l());
};
export const useOfflineStatus = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => status,
    () => null,
  );

let lastKey = "";

/** Ask the service worker to download today's plan for no-signal use (once per plan). */
export async function prepareOffline(trip: TripState) {
  const sw = typeof navigator !== "undefined" ? navigator.serviceWorker?.controller : null;
  if (!sw || !trip.stops.length) return;
  const key = `${trip.date}|${trip.stops.map((s) => s.placeId).join(",")}`;
  if (key === lastKey) return;
  lastKey = key;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const urls = offlineUrls(trip, !saveData);
  set({ state: "saving", added: 0, total: urls.length });
  const ch = new MessageChannel();
  const done = new Promise<{ added: number; total: number }>((ok) => (ch.port1.onmessage = (e) => ok(e.data)));
  sw.postMessage({ type: "prefetch", urls }, [ch.port2]);
  const r = await done;
  set({ state: "ready", ...r });
}
