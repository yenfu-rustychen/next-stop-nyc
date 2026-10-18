"use client";
import { useSyncExternalStore } from "react";
import type { Cam } from "@/app/api/cams/route";
import { meters } from "@/lib/subway";

export type { Cam };

let cams: Cam[] = [];
let loading = false;
const listeners = new Set<() => void>();

function load() {
  if (loading) return;
  loading = true;
  fetch("/api/cams")
    .then((r) => r.json())
    .then((d: { cams: Cam[] }) => {
      cams = d.cams;
      listeners.forEach((l) => l());
    })
    .catch(() => (loading = false));
}

const EMPTY: Cam[] = [];
/** All online NYC DOT cameras (loaded once, lazily). */
export function useCams() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      load();
      return () => listeners.delete(l);
    },
    () => cams,
    () => EMPTY,
  );
}

/** Nearest camera within `maxM` meters, with its distance. */
export function nearestCam(all: Cam[], lat: number, lon: number, maxM = 350) {
  let best: { cam: Cam; m: number } | null = null;
  for (const c of all) {
    const m = meters(lat, lon, c.lat, c.lon);
    if (m <= maxM && (!best || m < best.m)) best = { cam: c, m };
  }
  return best;
}

export const camImage = (id: string, bust: number) => `https://webcams.nyctmc.org/api/cameras/${id}/image?t=${bust}`;
