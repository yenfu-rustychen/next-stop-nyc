"use client";
import type { LiveTrain } from "@/lib/hooks";
import { complexOf, type Dir, type Leg } from "@/lib/subway";
import { getTrip, setTrip } from "@/lib/store";

export type RideLeg = { route: string; dir: Dir; from: string; to: string };

export type Ride = {
  trainId: string;
  route: string;
  dir: Dir;
  from: string;
  /** where to get off; null = just riding, pick a stop on the way */
  to: string | null;
  /** final destination place, for exit guidance */
  placeId: string | null;
  /** remaining legs after this one (transfers) */
  legs: RideLeg[];
  /** last known upcoming stops, used when the train drops out of the feed underground */
  last: { stop: string; t: number }[];
  /** phases already announced, e.g. "A32:ready" */
  notified: string[];
  arrived: boolean;
};

export type Phase =
  | { kind: "board"; at: string; eta: number; arrived: boolean }
  | { kind: "stay"; next: string; nextEta: number; stopsLeft: number; targetEta: number }
  | { kind: "ready"; next: string; nextEta: number }
  | { kind: "off"; at: string }
  | { kind: "missed"; next: string | null }
  | { kind: "free"; next: string; nextEta: number };

/** The next live train on `route`/`dir` that reaches `station` at or after `after` (unix s). */
export function nextTrainAt(trains: LiveTrain[], route: string, dir: Dir, station: string, after: number) {
  const ids = new Set(complexOf(station));
  let best: { train: LiveTrain; t: number; stop: string } | null = null;
  for (const t of trains) {
    if (t.route !== route || t.dir !== dir) continue;
    const u = t.upcoming.find((u) => ids.has(u.stop));
    if (u && u.t >= after - 30 && (!best || u.t < best.t)) best = { train: t, t: u.t, stop: u.stop };
  }
  return best;
}

export const rideLegs = (legs: Leg[]) => legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride").map(({ route, dir, from, to }) => ({ route, dir, from, to }));

export function startRide(train: LiveTrain, leg: { from: string; to: string | null }, rest: RideLeg[], placeId: string | null) {
  setTrip({
    ride: {
      trainId: train.id,
      route: train.route,
      dir: train.dir,
      from: leg.from,
      to: leg.to,
      placeId,
      legs: rest,
      last: train.upcoming,
      notified: [],
      arrived: false,
    },
  });
}

export function updateRide(patch: Partial<Ride>) {
  const r = getTrip().ride;
  if (r) setTrip({ ride: { ...r, ...patch } });
}

export const endRide = () => setTrip({ ride: null });

/** Where the rider is relative to their stop, from the live train (or the last known schedule if it vanished). */
export function ridePhase(ride: Ride, train: LiveTrain | undefined, nowSec: number): Phase {
  const upcoming = (train?.upcoming ?? ride.last).filter((u) => u.t >= nowSec - 30);
  const atStation = train && train.status === "at" ? train.next : null;
  if (!upcoming.length) return ride.to && ride.arrived ? { kind: "off", at: ride.to } : { kind: "missed", next: null };
  const next = upcoming[0];
  // Still waiting on the platform for this train
  if (complexOf(ride.from).includes(next.stop) && (atStation === next.stop || next.t - nowSec > -20)) {
    return { kind: "board", at: next.stop, eta: next.t, arrived: atStation === next.stop || next.t - nowSec <= 20 };
  }
  if (!ride.to) return { kind: "free", next: next.stop, nextEta: next.t };
  const targets = new Set(complexOf(ride.to));
  const idx = upcoming.findIndex((u) => targets.has(u.stop));
  if (idx === -1) return ride.arrived ? { kind: "off", at: ride.to } : { kind: "missed", next: next.stop };
  if (idx === 0) {
    if (atStation === upcoming[0].stop || upcoming[0].t - nowSec <= 20) return { kind: "off", at: upcoming[0].stop };
    return { kind: "ready", next: next.stop, nextEta: next.t };
  }
  return { kind: "stay", next: next.stop, nextEta: next.t, stopsLeft: idx + 1, targetEta: upcoming[idx].t };
}

/** Buzz and (if allowed) show a system notification — works in the installed PWA via the service worker. */
export async function announce(title: string, body: string, strong = false) {
  try {
    navigator.vibrate?.(strong ? [400, 150, 400, 150, 400] : [200, 100, 200]);
  } catch {}
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag: "ride", icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" });
    else new Notification(title, { body, tag: "ride", icon: "/icons/icon-192.png" });
  } catch {}
}

export async function askNotifyPermission() {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
  } catch {}
}
