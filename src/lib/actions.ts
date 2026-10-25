"use client";
import { styleLine, buildPlan, isOpen, placeById, reflow, travel, uid, type Prefs, type Stop, type Suggestion, type Where } from "@/lib/engine";
import { getTrip, setTrip, type TripState } from "@/lib/store";
import type { Place } from "@/data/places";
import { meters } from "@/lib/subway";
import { dowOf, fmtMin, nycNow } from "@/lib/time";
import type { SetupValue } from "@/components/TripSetup";

/** True when the trip is happening today in NYC. */
export const isToday = (s: TripState) => s.date === nycNow().date;

/** Time to offer "Your NYC Day": something's done today and the plan is finished or nearly over. */
export const wrapUpReady = (s: TripState, nowMin: number) =>
  isToday(s) && s.done.length > 0 && (s.stops.every((x) => s.done.includes(x.uid)) || nowMin >= s.end - 30);

/** Stops already finished (or underway) at NYC-now, for today's trip. */
export function splitByNow(s: TripState) {
  const now = nycNow().min;
  if (!isToday(s)) return { past: [] as Stop[], future: s.stops, now };
  const past = s.stops.filter((x) => x.start <= now);
  const future = s.stops.filter((x) => x.start > now);
  return { past, future, now };
}

/** Next Must-Do commitment after now (Protect My Plans). */
export function nextCommitment(s: TripState) {
  if (!isToday(s)) return null;
  const now = nycNow().min;
  const stop = s.stops.filter((x) => x.locked && x.start > now).sort((a, b) => a.start - b.start)[0];
  return stop ? { stop, place: placeById.get(stop.placeId)! } : null;
}

export function generatePlan(v: SetupValue) {
  const now = nycNow();
  // A plan for today can't start in the past
  if (v.date === now.date && v.start < now.min) v = { ...v, start: Math.ceil(now.min / 15) * 15, end: Math.max(v.end, Math.ceil(now.min / 15) * 15 + 60) };
  const stops = buildPlan({ prefs: v.prefs, origin: v.origin, date: v.date, dow: dowOf(v.date), start: v.start, end: v.end });
  const { mustSee = [], events = [], ...rest } = v;
  setTrip({ ...rest, stops, done: [], narration: null, changed: null, onboarded: true, mode: "plan", extras: [] });
  // picked in setup: seasonal one-offs and shows lock at their time; spots, trending, scene spots and
  // timed-entry exhibits go next to the nearest stop while open
  const closed: string[] = []; // picks with no open slot left in the day
  const dow = dowOf(v.date);
  const flexible = (p: Place) => {
    const h = p.week?.[dow];
    return !h || (h[1] - h[0]) * 60 > p.mins + 30;
  };
  const picks = [
    ...mustSee.map((id) => ({ p: placeById.get(id), live: false })),
    ...events.map((e) => ({ p: e as Place | undefined, live: true })),
  ].filter((x): x is { p: Place; live: boolean } => !!x.p);
  // timed things first (shows, parades), so flexible picks fit around them
  const timed = (x: { p: Place; live: boolean }) => !!x.p.timed || ((x.live || x.p.kind === "event") && !flexible(x.p));
  for (const x of [...picks.filter(timed), ...picks.filter((x) => !timed(x))]) {
    if (getTrip().stops.some((st) => st.placeId === x.p.id)) continue;
    if (x.live) addEvent(x.p, v.date, !timed(x));
    else if (timed(x)) addSeasonal(x.p, v.date);
    else if (!addToDay(x.p)) closed.push(x.p.name);
  }
  if (closed.length) setTrip({ changed: `Couldn't fit ${closed.join(" or ")} — not open in the time left. Try a longer day.` });
  narrate();
}

/** Replace the flexible part of the plan after prefs change; Must-Dos and past stops stay put. */
export function regenerate(prefs: Prefs, opts: { exclude?: string[]; message?: string } = {}) {
  const s = getTrip();
  const { past, future, now } = splitByNow(s);
  const keep = future.filter((x) => x.locked);
  const startFrom = past.length ? Math.max(now, past[past.length - 1].start + past[past.length - 1].mins) : Math.max(s.start, isToday(s) ? now : 0);
  const origin = past.length ? placeById.get(past[past.length - 1].placeId)! : s.origin;
  const rest = buildPlan({
    prefs,
    origin,
    date: s.date,
    dow: dowOf(s.date),
    start: startFrom,
    end: s.end,
    keep,
    exclude: [...past.map((p) => p.placeId), ...(opts.exclude ?? [])],
    after: past.length ? placeById.get(past[past.length - 1].placeId) : undefined,
  });
  setTrip({ prefs, stops: [...past, ...rest], narration: null, changed: opts.message ?? null });
  narrate();
}

/**
 * "Start my day here" (3D): the day begins from this place. A built plan is rebuilt from it — and a Must-Do the
 * new start can't reach in time slides later (it keeps its place in the day, not a time that's now impossible);
 * only a show or a parade, which happens when it happens, stays put. With no plan yet, setup opens from here.
 */
export function startDayFrom(origin: Where) {
  const s = getTrip();
  setTrip({ origin, mode: "plan" });
  if (!(s.onboarded && s.stops.length)) return;
  const { past, future, now } = splitByNow(s);
  if (!past.length) {
    const dow = dowOf(s.date);
    let here: { lat: number; lon: number } = origin, t = Math.max(s.start, isToday(s) ? now : 0);
    const stops = future.map((x) => {
      if (!x.locked) return x;
      const p = placeById.get(x.placeId)!;
      const h = p.week?.[dow];
      const fixed = !!p.timed || (p.kind === "event" && !!h && (h[1] - h[0]) * 60 <= p.mins + 30);
      const arrive = t + travel(here, p).min;
      const next = !fixed && arrive > x.start + 5 ? { ...x, start: Math.ceil(arrive / 5) * 5 } : x;
      here = p;
      t = next.start + next.mins;
      return next;
    });
    const end = Math.max(s.end, ...stops.filter((x) => x.locked).map((x) => x.start + x.mins + 30));
    setTrip({ stops: [...past, ...stops].sort((a, b) => a.start - b.start), end });
  }
  regenerate(s.prefs, { message: `Starting from ${origin.label}` });
}

/** Apply a manual edit (reorder / delete / add / duration) and re-time the flexible stops. */
export function editStops(stops: Stop[]) {
  const s = getTrip();
  const { stops: out } = reflow(stops, s.origin, s.start, s.prefs.walk);
  setTrip({ stops: out });
  // Locking or re-timing keeps the copy; a new set/order of places gets fresh copy
  if (s.narration?.key !== out.map((x) => x.placeId).join(",")) narrate();
}

export function extendDay(deltaMin: number) {
  const s = getTrip();
  const end = Math.min(26 * 60, Math.max(s.start + 60, s.end + deltaMin));
  if (deltaMin < 0) {
    const stops = s.stops.filter((x) => x.locked || x.start + x.mins <= end);
    setTrip({ end, stops });
    return;
  }
  const lockedIds = new Set(s.stops.filter((x) => x.locked).map((x) => x.uid));
  const filled = buildPlan({
    prefs: s.prefs,
    origin: s.origin,
    date: s.date,
    dow: dowOf(s.date),
    start: s.start,
    end,
    keep: s.stops.map((x) => ({ ...x, locked: true })),
  }).map((x) => (s.stops.some((o) => o.uid === x.uid) ? { ...x, locked: lockedIds.has(x.uid) } : x));
  setTrip({ end, stops: filled, narration: null });
  narrate();
}

/**
 * LIVE → PLAN: commit to a suggestion. With `rebuild` (Change My Mind) only the
 * rest of the day is regenerated; otherwise flexible stops are re-timed after it.
 */
export function commitLive(sug: Suggestion, origin: { lat: number; lon: number; label: string }, rebuild: boolean) {
  // live events aren't in the curated list — save them with the plan so PLAN and the recap can find them
  if (sug.place.url && !getTrip().extras.some((e) => e.id === sug.place.id)) setTrip({ extras: [...getTrip().extras, sug.place] });
  const s = getTrip();
  const today = nycNow();
  const newStop: Stop = { uid: uid(), placeId: sug.place.id, start: sug.arrive, mins: sug.leave - sug.arrive, locked: false, spontaneous: true };
  const message = `Detour: ${sug.place.name} at ${fmtMin(sug.arrive)}`;

  if (!isToday(s) || !s.stops.length) {
    setTrip({
      onboarded: true,
      date: today.date,
      origin: { ...origin },
      start: today.min,
      end: Math.max(s.end, sug.leave + 60),
      stops: [newStop],
      narration: null,
      changed: message,
    });
    narrate();
    return;
  }
  const past = s.stops.filter((x) => x.start <= today.min);
  const future = s.stops.filter((x) => x.start > today.min);
  const locked = future.filter((x) => x.locked && x.start >= sug.leave);
  let rest: Stop[];
  if (rebuild) {
    rest = buildPlan({
      prefs: s.prefs,
      origin: sug.place,
      date: s.date,
      dow: dowOf(s.date),
      start: sug.leave,
      end: s.end,
      keep: locked,
      exclude: [...past, newStop].map((x) => x.placeId),
      after: sug.place,
    });
  } else {
    // keep flexible stops that still fit before the end of the day
    const flexible = future.filter((x) => !x.locked && x.placeId !== sug.place.id);
    rest = [...flexible, ...locked].sort((a, b) => a.start - b.start);
  }
  // re-time from right now and where you are — past stops keep their times (re-timing the whole day from its
  // start could drop the detour into the past, and LIVE would think you were already there)
  const { stops: ahead } = reflow([newStop, ...rest], origin, today.min, s.prefs.walk);
  const stops = [...past, ...ahead];
  const trimmed = stops.filter((x) => x.locked || x.spontaneous || x.start + x.mins <= s.end + 15 || x.start <= today.min);
  const end = Math.max(s.end, ...trimmed.filter((x) => x.spontaneous).map((x) => x.start + x.mins));
  setTrip({ stops: trimmed, end, narration: null, changed: message });
  narrate();
}

let narrateSeq = 0;
/** Ask Claude for a title, intro and one line per stop. Silent no-op on failure. */
/** Ask Claude to write up the plan — debounced, so a burst of rebuilds (several picks at once) sends one request. */
let narrateTimer: ReturnType<typeof setTimeout> | null = null;
export function narrate() {
  if (narrateTimer) clearTimeout(narrateTimer);
  narrateTimer = setTimeout(() => void narrateNow(), 300);
}

async function narrateNow() {
  const s = getTrip();
  if (!s.stops.length) return;
  const key = s.stops.map((x) => x.placeId).join(",");
  const seq = ++narrateSeq;
  try {
    const res = await fetch("/api/ai/narrate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: "plan",
        context: `${new Date(`${s.date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })}, starting at ${s.origin.label} ${fmtMin(s.start)}–${fmtMin(s.end)}. Group: ${s.prefs.who}. ${styleLine(s.prefs)} Into: ${s.prefs.moods.join(", ")}${s.prefs.tags?.length ? ` (especially ${s.prefs.tags.join(", ")})` : ""}.`,
        stops: s.stops.map((x) => {
          const p = placeById.get(x.placeId)!;
          return { name: p.name, hood: p.hood, time: fmtMin(x.start), tip: p.tip, seen: p.screen?.map((s) => `${s.title} (${s.year}): ${s.scene}`).join("; ") };
        }),
      }),
    });
    if (!res.ok || seq !== narrateSeq) return;
    const n = await res.json();
    if (getTrip().stops.map((x) => x.placeId).join(",") === key) setTrip({ narration: { ...n, key } });
  } catch {}
}

/** The stop you're at right now (today, started, not marked done). */
export function currentStop(s: TripState) {
  if (!isToday(s)) return null;
  const now = nycNow().min;
  return s.stops.find((x) => !s.done.includes(x.uid) && x.start <= now + 10 && now < x.start + x.mins + 30) ?? null;
}

/** The next stop after `uid` (or after now). */
export function nextStopAfter(s: TripState, uidOrNull: string | null) {
  const i = uidOrNull ? s.stops.findIndex((x) => x.uid === uidOrNull) : -1;
  const now = nycNow().min;
  return s.stops.find((x, k) => (i >= 0 ? k > i : x.start > now) && !s.done.includes(x.uid)) ?? null;
}

/** "Done here" — record it and ask LIVE to offer One More Stop. */
export function markDone(stopUid: string, offerOneMore = true) {
  const s = getTrip();
  if (s.done.includes(stopUid)) return;
  setTrip({ done: [...s.done, stopUid], doneAt: { ...s.doneAt, [stopUid]: nycNow().min }, prompt: offerOneMore ? "onemore" : s.prompt });
}

/** Mark the plan stop for a place done (used when a ride arrives). */
export function markPlaceDone(placeId: string) {
  const s = getTrip();
  const stop = s.stops.find((x) => x.placeId === placeId && !s.done.includes(x.uid));
  if (stop) markDone(stop.uid);
  else setTrip({ prompt: "onemore" });
}

/**
 * Add a seasonal event/spot to the day as a Must-Do at its start time, then rebuild the flexible
 * stops around it. If it's on another day, switch the plan to that day (keeping prefs and start point).
 */
export function addSeasonal(place: Place, date: string, startAt?: number) {
  const s = getTrip();
  // no published hours: evening things go at 7 PM, the rest at the start of the day
  const opens = place.week?.[dowOf(date)]?.[0] ?? (place.moods.includes("night") ? 19 : undefined);
  const sameDay = s.date === date && s.stops.length > 0;
  let start = sameDay ? s.start : 11 * 60;
  let end = sameDay ? s.end : 19 * 60;
  const at = startAt ?? Math.max(opens != null ? Math.round(opens * 60) : start, date === nycNow().date ? Math.ceil(nycNow().min / 15) * 15 : 0);
  start = Math.min(start, at);
  end = Math.max(end, at + place.mins);
  const stop: Stop = { uid: uid(), placeId: place.id, start: at, mins: place.mins, locked: true };
  const kept = sameDay ? s.stops.filter((x) => x.placeId !== place.id) : [];
  setTrip({ date, start, end, stops: [...kept, stop].sort((a, b) => a.start - b.start), ...(sameDay ? {} : { done: [], doneAt: {} }), onboarded: true });
  regenerate(getTrip().prefs, { message: `Added ${place.name}` });
}

/** Add a live event (Ticketmaster / NYC Parks) to the day: save it with the plan, then lock it at its time. */
export function addEvent(place: Place, date: string, flexible = false) {
  const s = getTrip();
  const inPlan = new Set(s.stops.map((x) => x.placeId));
  setTrip({ extras: [...s.extras.filter((e) => inPlan.has(e.id) && e.id !== place.id), place] });
  if (flexible && addToDay(place)) return;
  addSeasonal(place, date);
}

/**
 * Add a place with no set time (e.g. a trending spot) to the day: slot it next to the planned stop that's
 * closest on the map, at a time it's open, then lock it and rebuild around it. Returns false if it's
 * closed for the whole day.
 */
export function addToDay(place: Place) {
  const s = getTrip();
  // a plan left over from an earlier day starts fresh today
  const today = nycNow().date;
  const date = s.date && s.date >= today ? s.date : today;
  const live = date === today;
  const dow = dowOf(date);
  const from = live ? Math.max(s.start, Math.ceil(nycNow().min / 15) * 15) : s.start;
  const flex = s.stops.filter((x) => !x.locked && !s.done.includes(x.uid) && x.start >= from);
  const dist = (id: string) => {
    const p = placeById.get(id);
    return p ? meters(p.lat, p.lon, place.lat, place.lon) : Infinity;
  };
  const aim = [...flex].sort((a, b) => dist(a.placeId) - dist(b.placeId))[0]?.start ?? from;
  // keep clear of Must-Dos already in the day (shows, parades), with ~20 min to get between them
  const locked = s.stops.filter((x) => x.locked);
  const clashes = (t: number) => locked.some((x) => t < x.start + x.mins + 20 && x.start < t + place.mins + 20);
  let best: number | null = null;
  // look through the rest of the evening too, not just up to the day's planned end (the day stretches to fit)
  const until = Math.max(s.end, 23 * 60 + 30, from + place.mins);
  for (let t = from; t + place.mins <= until; t += 15)
    if (isOpen(place, dow, t, t + place.mins, date) && !clashes(t) && (best == null || Math.abs(t - aim) < Math.abs(best - aim))) best = t;
  if (best == null) return false;
  addSeasonal(place, date, best);
  return true;
}
