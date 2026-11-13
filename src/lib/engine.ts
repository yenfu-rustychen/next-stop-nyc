import { MOOD_OF } from "@/data/tags";
import { PLACES, type CollectionId, type Mood, type Place } from "@/data/places";
import { COLLECTIONS } from "@/data/seasonal";
import { planTrip, setNetworkConditions, type NetworkConditions, type Trip } from "@/lib/subway";
import { dowOf, nycNow } from "@/lib/time";

export type LatLon = { lat: number; lon: number };
export type Where = LatLon & { label: string };
export type Walk = "less" | "some" | "lots";
export type Who = "solo" | "couple" | "friends" | "family";

/** vibe: 0 = tourist classics … 1 = local discoveries (setup shows it as "What kind of day?") */
/** tags: sub-types picked under an interest ("chinese" under Food, "vintage" under Shop) — see src/data/tags.ts */
export type Prefs = { moods: Mood[]; budget: 0 | 1 | 2 | 3; walk: Walk; who: Who; vibe: number; tags?: string[] };

export const DEFAULT_PREFS: Prefs = { moods: ["food", "art", "hidden"], budget: 2, walk: "some", who: "solo", vibe: 0.5 };

/** The kind of day, from vibe: the classics, a mix, or local finds. Asks about the day, not who you are. */
export type DayStyle = "classics" | "mix" | "local";
export const dayStyle = (vibe: number): DayStyle => (vibe <= 0.33 ? "classics" : vibe >= 0.67 ? "local" : "mix");
export const STYLE_VIBE: Record<DayStyle, number> = { classics: 0.2, mix: 0.5, local: 0.85 };

/** One line for the AI write-ups so the tone fits the kind of day. */
export const styleLine = (prefs: Prefs) =>
  ({
    classics: "They want the NYC classics: friendly, a quick how-to where useful.",
    mix: "A mix of classics and local finds.",
    local: "They want local finds, not the postcard spots: skip the basics, talk like a friend who knows the city.",
  })[dayStyle(prefs.vibe)];

/** In the 🔥 Trending now list: the buzz started within the last 4 months (stale trends stop being promoted). */
export const isTrending = (p: Place, date = nycToday()) => !!p.trend && p.trend.since >= addDaysISO(date, -120) && p.trend.since <= date;
const addDaysISO = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Opened within the last year (places carry `since: "YYYY-MM"`). */
export const isNew = (p: Place) => !!p.since && p.since >= addMonths(nycToday().slice(0, 7), -12);
function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** LIVE "Change my mind" reasons */
export type Mindset = "tired" | "hungry" | "indoors" | "closer" | "weird" | "surprise";

export type Stop = {
  uid: string;
  placeId: string;
  /** minutes since midnight of the trip date */
  start: number;
  mins: number;
  locked: boolean;
  spontaneous?: boolean;
};

export const placeById = new Map(PLACES.map((p) => [p.id, p]));

/** Places that aren't in the curated list but are part of a plan (live events added to the day). */
export function registerPlace(p: Place) {
  if (!placeById.has(p.id)) placeById.set(p.id, p);
}

// NYC date, refreshed at most once a minute (isOpen runs in tight loops)
let todayCache = { at: 0, date: "" };
function nycToday() {
  if (Date.now() - todayCache.at > 60_000) todayCache = { at: Date.now(), date: nycNow().date };
  return todayCache.date;
}

/** Temporarily closed (renovation, relocation) — skip it everywhere until it reopens. */
export const isTemporarilyClosed = (p: Place, date = nycToday()) => !!p.closedUntil && (p.closedUntil === "TBD" || p.closedUntil > date);

/** The weekly hours that apply on `date` (YYYY-MM-DD): a matching season, else the regular week. */
export function weekOn(p: Place, date = nycToday()) {
  const md = date.slice(5);
  const s = p.seasons?.find((x) => (x.from <= x.to ? md >= x.from && md <= x.to : md >= x.from || md <= x.to));
  return s?.week ?? p.week;
}

/** Is a seasonal collection being featured on `date` (its show window, MM-DD)? */
export function inSeason(id: CollectionId, date = nycToday()) {
  const w = COLLECTIONS.find((c) => c.id === id)?.show;
  const md = date.slice(5);
  return !!w && (w.from <= w.to ? md >= w.from && md <= w.to : md >= w.from || md <= w.to);
}

/** Dated events / seasonal spots: is it on that day at all? (Everything else is always "on".) */
export function onDate(p: Place, date = nycToday()) {
  if (!p.on) return true;
  if (p.on.dates) return p.on.dates.includes(date);
  return date >= p.on.from && date <= p.on.to && (!p.on.days || p.on.days.includes(dowOf(date)));
}

/** `date` (YYYY-MM-DD) picks seasonal hours; it defaults to today in NYC. */
export function isOpen(p: Place, dow: number, fromMin: number, toMin: number, date?: string) {
  if (isTemporarilyClosed(p, date)) return false;
  if (!onDate(p, date)) return false;
  if (p.kind === "event" && !p.week) return false; // a one-off with no published time: list it, don't auto-schedule it
  const week = weekOn(p, date);
  if (week) {
    // late-night spill-over from the previous day (e.g. open until 2 AM)
    const prev = week[(dow + 6) % 7];
    if (prev && prev[1] > 24 && toMin <= (prev[1] - 24) * 60) return true;
    const today = week[dow];
    // a show: you just have to be there for curtain
    if (p.timed) return !!today && fromMin >= today[0] * 60 && fromMin <= today[1] * 60;
    return !!today && fromMin >= today[0] * 60 && toMin <= today[1] * 60;
  }
  if (p.closed?.includes(dow)) return false;
  if (!p.hours) return true;
  const [o, c] = p.hours;
  return fromMin >= o * 60 && toMin <= c * 60;
}

/** Human hours for a day, e.g. "10 AM–6 PM", "Closed today", "Open 24 hours". */
export function hoursLabel(p: Place, dow: number, date?: string) {
  const week = weekOn(p, date);
  const h = week ? week[dow] : p.closed?.includes(dow) ? null : p.hours ?? "always";
  if (h === "always") return "Open any time";
  if (!h) return "Closed today";
  const f = (x: number) => {
    const m = Math.round((x % 24) * 60), hh = Math.floor(m / 60), mm = m % 60;
    return `${hh % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${hh < 12 ? "AM" : "PM"}`;
  };
  return p.timed ? `Curtain ${f(h[0])}` : `${f(h[0])}–${f(h[1])}`;
}

const tripCache = new Map<string, Trip>();

/** Apply live MTA service changes to every trip estimate (clears cached trips when they change). */
export function applyNetworkConditions(c: NetworkConditions) {
  if (setNetworkConditions(c)) tripCache.clear();
}
export function travel(a: LatLon, b: LatLon): Trip {
  const k = `${a.lat.toFixed(4)},${a.lon.toFixed(4)}>${b.lat.toFixed(4)},${b.lon.toFixed(4)}`;
  let t = tripCache.get(k);
  if (!t) {
    t = planTrip(a, b);
    if (tripCache.size > 2000) tripCache.clear();
    tripCache.set(k, t);
  }
  return t;
}

const MEAL_WINDOWS = [
  [11.5 * 60, 14 * 60],
  [18 * 60, 21 * 60],
];

type Ctx = {
  prefs: Prefs;
  dow: number;
  /** YYYY-MM-DD, for seasonal hours (defaults to today) */
  date?: string;
  raining?: boolean;
  used: Set<string>;
  lastMoods?: Mood[];
  hadFoodRecently?: boolean;
  jitter: number;
  mindset?: Mindset;
};

function score(p: Place, t: number, travelMin: number, c: Ctx) {
  const { prefs } = c;
  const hits = p.moods.filter((m) => prefs.moods.includes(m)).length;
  let s = prefs.moods.length ? hits * 4 - (hits === 0 ? 3 : 0) : 2;
  // sub-types: "Food → Chinese" means Chinese food, not just any food — a strong pull toward a match,
  // a push away from other places of that interest (other food), and nothing for unrelated stops
  if (prefs.tags?.length) {
    const wanted = prefs.tags.filter((t) => prefs.moods.includes(MOOD_OF[t]));
    if (p.tags?.some((t) => wanted.includes(t))) s += 7;
    else if (wanted.some((t) => p.moods.includes(MOOD_OF[t]))) s -= 5;
  }
  if (prefs.who === "family") s += p.moods.includes("kids") ? 3 : p.moods.includes("night") ? -6 : 0;
  if (prefs.who === "couple" && p.moods.includes("night") && t >= 18 * 60) s += 2;
  if (c.raining) s += p.indoor ? 3 : -4;
  s += (prefs.vibe - 0.5) * (p.moods.includes("hidden") ? 6 : 0) - (prefs.vibe - 0.5) * (p.moods.includes("iconic") ? 6 : 0);
  // seasonal things only happen now — and lean toward the kind of day they suit
  const style = dayStyle(prefs.vibe);
  const suits = { classics: "visitor", local: "local", mix: null }[style];
  if (p.collection && inSeason(p.collection, c.date)) s += 4 + (p.audience && p.audience === suits ? 2 : 0);
  // local finds: skip the postcard spots (unless asked for) and favor what's new; classics: favor the famous ones
  if (style === "local") s += (p.moods.includes("iconic") && !prefs.moods.includes("iconic") ? -4 : 0) + (isNew(p) ? 4 : 0);
  else if (style === "classics") s += p.moods.includes("iconic") ? 2 : 0;
  else s += isNew(p) ? 2 : 0;
  // what everyone's talking about: a big pull for local-finds days, a nudge for the rest
  if (isTrending(p, c.date)) s += style === "local" ? 4 : style === "mix" ? 3 : 1;
  switch (c.mindset) {
    case "tired": s += (p.indoor ? 2 : 0) + (p.moods.includes("coffee") || p.moods.includes("food") ? 3 : 0) - p.mins / 40; break;
    case "hungry": s += p.moods.includes("food") ? 10 : -6; break;
    case "weird": s += p.moods.includes("weird") ? 8 : p.moods.includes("hidden") ? 4 : -2; break;
  }
  const meal = MEAL_WINDOWS.some(([a, b]) => t >= a && t <= b);
  if (p.moods.includes("food") && c.mindset !== "hungry") s += meal && !c.hadFoodRecently ? 5 : c.hadFoodRecently ? -4 : 0;
  if (p.moods.includes("night")) s += t >= 19 * 60 ? 3 : -5;
  if (p.moods.includes("coffee") && t >= 17 * 60) s -= 3;
  if (c.lastMoods?.some((m) => p.moods[0] === m)) s -= 1.5;
  const walkCost = { less: 0.35, some: 0.2, lots: 0.12 }[prefs.walk] * (c.mindset === "tired" ? 2 : 1);
  s -= travelMin * walkCost + Math.max(0, travelMin - 22) * 0.3; // long schleps break the day's flow
  s += Math.random() * c.jitter;
  return s;
}

const GAP: Record<Walk, number> = { less: 20, some: 10, lots: 5 };

/** Today's curtain time for a timed place (minutes), or null when it's dark tonight. */
function curtainAt(p: Place, dow: number, date?: string) {
  const h = weekOn(p, date)?.[dow];
  return h ? Math.round(h[0] * 60) : null;
}

/**
 * Fill [from, until) starting at `origin`. If `then` is set, every pick must still
 * leave time to reach it by `until` (that's how locked commitments are respected).
 */
function fillGap(
  origin: LatLon,
  from: number,
  until: number,
  then: LatLon | null,
  c: Ctx,
  maxStops: number,
): Stop[] {
  const out: Stop[] = [];
  let here = origin, t = from;
  while (out.length < maxStops) {
    let best: { p: Place; s: number; arrive: number } | null = null;
    for (const p of PLACES) {
      if (c.used.has(p.id) || p.price > c.prefs.budget) continue;
      const go = travel(here, p).min;
      let arrive = t + go;
      // shows start at curtain: get there up to an hour early and wait (the score below pays for it)
      const curtain = p.timed ? curtainAt(p, c.dow, c.date) : null;
      if (curtain != null && arrive < curtain && curtain - arrive <= 60) arrive = curtain;
      const leave = arrive + p.mins;
      const back = then ? travel(p, then).min : 0;
      if (leave + back > until) continue;
      if (!isOpen(p, c.dow, arrive, leave, c.date)) continue;
      const s = score(p, arrive, go, c) - (curtain != null ? (arrive - t - go) * 0.05 : 0);
      if (!best || s > best.s) best = { p, s, arrive };
    }
    if (!best) break;
    out.push({ uid: uid(), placeId: best.p.id, start: Math.round(best.arrive / 5) * 5, mins: best.p.mins, locked: false });
    c.used.add(best.p.id);
    c.lastMoods = best.p.moods;
    c.hadFoodRecently = best.p.moods.includes("food");
    here = best.p;
    t = best.arrive + best.p.mins + GAP[c.prefs.walk];
  }
  return out;
}

export const uid = () => Math.random().toString(36).slice(2, 9);

/** Build (or rebuild around locked stops) a day plan. */
export function buildPlan(opts: {
  prefs: Prefs;
  origin: LatLon;
  date: string;
  dow: number;
  start: number;
  end: number;
  keep?: Stop[];
  exclude?: string[];
  /** the place just visited, so we don't schedule lunch right after lunch */
  after?: Place;
}): Stop[] {
  const keep = [...(opts.keep ?? [])].sort((a, b) => a.start - b.start);
  const c: Ctx = {
    prefs: opts.prefs,
    dow: opts.dow,
    date: opts.date,
    used: new Set([...(opts.exclude ?? []), ...keep.map((k) => k.placeId)]),
    jitter: 1.2,
    lastMoods: opts.after?.moods,
    hadFoodRecently: opts.after?.moods.includes("food"),
  };
  const perHour = { less: 1 / 1.7, some: 1 / 1.3, lots: 1 / 1.0 }[opts.prefs.walk];
  const out: Stop[] = [];
  let here: LatLon = opts.origin, t = opts.start;
  for (const anchor of [...keep, null]) {
    const anchorPlace = anchor ? placeById.get(anchor.placeId)! : null;
    const until = anchor ? anchor.start : opts.end;
    const budgetStops = Math.max(0, Math.ceil(((until - t) / 60) * perHour));
    out.push(...fillGap(here, t, until, anchorPlace, c, budgetStops));
    if (anchor && anchorPlace) {
      out.push(anchor);
      here = anchorPlace;
      t = anchor.start + anchor.mins;
    }
  }
  return out;
}

export type Suggestion = {
  place: Place;
  trip: Trip;
  arrive: number;
  leave: number;
  /** time to head back to the next commitment, if any */
  backBy?: number;
};

/** LIVE: what can I do right now with `available` minutes? */
export function suggest(opts: {
  origin: LatLon;
  now: number;
  dow: number;
  /** YYYY-MM-DD, for seasonal hours (defaults to today) */
  date?: string;
  available: number;
  prefs: Prefs;
  raining: boolean;
  anchor?: { place: Place; start: number } | null;
  exclude?: string[];
  mindset?: Mindset;
  /** override the user's interests for this one ask (LIVE mood chips) */
  moods?: Mood[];
  freeOnly?: boolean;
}): Suggestion[] {
  const surprise = opts.mindset === "surprise";
  // a mood asked for this time (LIVE's Eat, Coffee, Shows… chips) wins over "surprise": surprise only adds variety, it
  // must not wipe the mood, or Pick for me under Eat offers a museum
  const asked = opts.moods?.length ? opts.moods : null;
  const c: Ctx = {
    prefs: { ...opts.prefs, moods: asked ?? (surprise ? [] : opts.prefs.moods), budget: opts.freeOnly ? 0 : opts.prefs.budget },
    dow: opts.dow,
    date: opts.date,
    raining: opts.raining || opts.mindset === "indoors",
    used: new Set(opts.exclude ?? []),
    jitter: surprise ? 8 : 2,
    mindset: opts.mindset,
  };
  const until = opts.now + opts.available;
  const ranked: (Suggestion & { s: number })[] = [];
  for (const p of PLACES) {
    if (c.used.has(p.id) || p.price > c.prefs.budget) continue;
    if (asked && !p.moods.some((m) => asked.includes(m))) continue; // a mood pick only offers places with that mood
    if (opts.mindset === "indoors" && !p.indoor) continue;
    const trip = travel(opts.origin, p);
    if (trip.min < 4) continue; // already here
    if (opts.mindset === "closer" && trip.min > 15) continue;
    if (opts.mindset === "tired" && trip.min > 25) continue;
    const arrive = opts.now + trip.min;
    const mins = Math.min(p.mins, Math.max(20, until - arrive));
    const leave = arrive + mins;
    const back = opts.anchor ? travel(p, opts.anchor.place).min : 0;
    if (leave + back > until) continue;
    if (!isOpen(p, opts.dow, arrive, Math.min(leave, arrive + 20), opts.date)) continue;
    // Spontaneous mode favors the subway ride: a short hop beats a long schlep, but zero-ride is boring
    let s = score(p, arrive, trip.min, c);
    if (!trip.walkOnly) s += 1;
    ranked.push({ place: p, trip, arrive, leave, backBy: opts.anchor ? opts.anchor.start - back : undefined, s });
  }
  ranked.sort((a, b) => b.s - a.s);
  return ranked.slice(0, 6).map((r) => ({ place: r.place, trip: r.trip, arrive: r.arrive, leave: r.leave, backBy: r.backBy })); // six picks to step through with "Another"
}

/**
 * Re-time a list after edits: flexible stops flow one after another (travel included);
 * Must-Do stops keep their time. Returns stops plus which ones are now too tight.
 */
export function reflow(stops: Stop[], origin: LatLon, start: number, walk: Walk = "some") {
  let here: LatLon = origin, t = start;
  const tight = new Set<string>();
  const out = stops.map((s) => {
    const p = placeById.get(s.placeId)!;
    const arrive = t + travel(here, p).min;
    let next: Stop;
    if (s.locked) {
      if (arrive > s.start + 5) tight.add(s.uid);
      next = s;
    } else {
      next = { ...s, start: Math.round(arrive / 5) * 5 };
    }
    here = p;
    t = next.start + next.mins + (s.locked ? 0 : GAP[walk]);
    return next;
  });
  return { stops: out, tight };
}

/** Alternatives that fit a stop's slot (for Replace / Add). */
export function alternatives(opts: {
  from: LatLon;
  at: number;
  dow: number;
  /** YYYY-MM-DD, for seasonal hours (defaults to today) */
  date?: string;
  prefs: Prefs;
  exclude: string[];
  n?: number;
}): Place[] {
  const c: Ctx = { prefs: opts.prefs, dow: opts.dow, date: opts.date, used: new Set(opts.exclude), jitter: 0.5 };
  return PLACES.filter((p) => !c.used.has(p.id) && p.price <= opts.prefs.budget)
    .map((p) => {
      const go = travel(opts.from, p).min;
      const arrive = opts.at + go;
      return { p, ok: isOpen(p, opts.dow, arrive, arrive + p.mins, opts.date), s: score(p, arrive, go, c) };
    })
    .filter((x) => x.ok)
    .sort((a, b) => b.s - a.s)
    .slice(0, opts.n ?? 5)
    .map((x) => x.p);
}

/** Places within `m` meters of a station, best-first by the user's interests. */
export function nearStation(lat: number, lon: number, prefs?: Prefs, m = 700) {
  return PLACES.filter((p) => !isTemporarilyClosed(p))
    .map((p) => ({ p, d: Math.hypot((p.lat - lat) * 111_000, (p.lon - lon) * 84_000) }))
    .filter((x) => x.d <= m)
    .sort((a, b) => {
      const ha = prefs ? a.p.moods.filter((x) => prefs.moods.includes(x)).length : 0;
      const hb = prefs ? b.p.moods.filter((x) => prefs.moods.includes(x)).length : 0;
      return hb - ha || a.d - b.d;
    })
    .map((x) => x.p);
}

/** Count stations ridden on a trip (0 for walking). */
export const stopsRidden = (t: Trip) => t.legs.reduce((n, l) => n + (l.kind === "ride" ? l.stops : 0), 0);

/**
 * One More Stop: a short hop (a stop or two on the train, or a short walk) that
 * fits before the next plan — you still make `next` on time.
 */
export function oneMoreStop(opts: {
  from: LatLon;
  now: number;
  dow: number;
  /** YYYY-MM-DD, for seasonal hours (defaults to today) */
  date?: string;
  /** when you need to be at `next` */
  until: number;
  next: LatLon | null;
  prefs: Prefs;
  raining: boolean;
  exclude: string[];
}): Suggestion[] {
  const c: Ctx = { prefs: opts.prefs, dow: opts.dow, date: opts.date, raining: opts.raining, used: new Set(opts.exclude), jitter: 1.5 };
  const out: (Suggestion & { s: number })[] = [];
  for (const p of PLACES) {
    if (c.used.has(p.id) || p.price > opts.prefs.budget) continue;
    const trip = travel(opts.from, p);
    const hop = trip.walkOnly ? trip.min <= 14 : stopsRidden(trip) <= 3 && trip.min <= 22;
    if (!hop || trip.min < 4) continue;
    const arrive = opts.now + trip.min;
    const back = opts.next ? travel(p, opts.next).min : 0;
    const room = opts.until - back - arrive;
    if (room < 20) continue;
    const mins = Math.min(p.mins, room);
    if (!isOpen(p, opts.dow, arrive, arrive + Math.min(mins, 30), opts.date)) continue;
    // the brand move: literally one more stop on the train
    const s = score(p, arrive, trip.min, c) + (stopsRidden(trip) === 1 ? 3 : 0);
    out.push({ place: p, trip, arrive, leave: arrive + mins, backBy: opts.next ? opts.until - back : undefined, s });
  }
  out.sort((a, b) => b.s - a.s);
  return out.slice(0, 3).map((r) => ({ place: r.place, trip: r.trip, arrive: r.arrive, leave: r.leave, backBy: r.backBy }));
}
