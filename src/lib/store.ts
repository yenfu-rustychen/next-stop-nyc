"use client";
import { useSyncExternalStore } from "react";
import { DEFAULT_PREFS, registerPlace, type Prefs, type Stop, type Where } from "@/lib/engine";
import type { Place } from "@/data/places";
import type { Narration } from "@/app/api/ai/narrate/route";
import type { Ride } from "@/lib/ride";

export type Mode = "plan" | "live" | "3d";

export type TripState = {
  onboarded: boolean;
  mode: Mode;
  prefs: Prefs;
  origin: Where;
  date: string;
  /** minutes since midnight */
  start: number;
  end: number;
  stops: Stop[];
  done: string[];
  narration: (Narration & { key: string }) | null;
  /** last thing LIVE changed, shown as a banner in PLAN */
  changed: string | null;
  /** Get Off Here: the train you're riding right now */
  ride: Ride | null;
  /** when each stop was marked done (uid → minutes since midnight) */
  doneAt: Record<string, number>;
  /** subway legs actually ridden with Get Off Here */
  rides: { route: string; from: string; to: string; at: number }[];
  /** something LIVE should open next (e.g. after "Done here") */
  prompt: "onemore" | null;
  /** "Your NYC Day" recap is showing */
  recapOpen: boolean;
  /** date LIVE last offered the recap at the end of the day (offered once per day) */
  recapOffered: string;
  /** live events added to the plan — saved with it, since they aren't in the curated place list */
  extras: Place[];
};

const KEY = "nextstop:v1";
export const TIMES_SQ: Where = { lat: 40.75529, lon: -73.98749, label: "Times Sq-42 St" };

const initial: TripState = {
  onboarded: false,
  mode: "3d", // the app opens on the city; PLAN holds the setup until a day is built
  prefs: DEFAULT_PREFS,
  origin: TIMES_SQ,
  date: "",
  start: 11 * 60,
  end: 19 * 60,
  stops: [],
  done: [],
  narration: null,
  changed: null,
  ride: null,
  doneAt: {},
  rides: [],
  prompt: null,
  recapOpen: false,
  recapOffered: "",
  extras: [],
};

let state: TripState = initial;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...initial, ...JSON.parse(raw) };
    state.extras.forEach(registerPlace);
  } catch {}
}

export function setTrip(patch: Partial<TripState> | ((s: TripState) => Partial<TripState>)) {
  load();
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  state.extras.forEach(registerPlace);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((l) => l());
}

export const getTrip = () => (load(), state);

/** Start over: forget the day, its stops, prefs and start point, and open PLAN on a blank setup. */
export function resetTrip() {
  load();
  state = { ...initial, mode: "plan" };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTrip() {
  return useSyncExternalStore(subscribe, getTrip, () => initial);
}
