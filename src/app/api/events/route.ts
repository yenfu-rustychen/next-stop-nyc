// Events for "Happening now": NYC Parks (free feed, with coordinates) + Ticketmaster (shows, concerts,
// comedy, games — needs TICKETMASTER_KEY) + the city's permitted parades, street fairs and greenmarkets.
// Today and the next 7 days, NYC time; cached for 30 minutes.
import { landOf } from "@/lib/land";
import { permits } from "@/lib/permits";

export type NycEvent = {
  id: string;
  title: string;
  source: "parks" | "ticketmaster" | "city";
  date: string; // YYYY-MM-DD, NYC
  start: number | null; // minutes since midnight, NYC
  end: number | null;
  lat: number;
  lon: number;
  venue: string;
  category: string;
  blurb: string;
  url: string;
  free: boolean;
  priceFrom: number | null;
  kids: boolean;
  halloween: boolean;
  /** when it runs several times that day (timed-entry exhibits, repeated shows): every start time, in minutes */
  times?: number[];
};

const PARKS = "https://www.nycgovparks.org/xml/events_300_rss.json";
const TM = "https://app.ticketmaster.com/discovery/v2/events.json";
const UA = "NextStopNYC (github.com/yenfu-rustychen/next-stop-nyc)";

// Parks lists a lot of classes and gym programs — fine for regulars, not "what's happening"
const SKIP = /fitness|exercise|shape up|recreation center|volunteer|dance classes|yoga|pilates|running|jogging|sports|swim|basketball|tennis|softball|baseball|soccer|clinic|league|lap|aquatic|senior|registration/i;

// calls for entries, applications and the like are listed as events but aren't somewhere to go
const NOT_AN_OUTING = /open call|call for|application|deadline|submission|registration|sign-?up|volunteer|auditions?/i;

// Ticketmaster also sells passes and add-ons that aren't something happening
const NOT_AN_EVENT = /admission|package|\bpass\b|flex|parking|voucher|gift card|upgrade|membership|season tickets?|suite|vip lounge|tour package/i;

const nycDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "7:30 pm" → 1170 */
function minutesOf(t?: string | null) {
  const m = t?.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (!m) return null;
  let h = +m[1] % 12;
  if (m[3].toLowerCase() === "pm") h += 12;
  return h * 60 + +m[2];
}

const clean = (html = "") =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#?\w+;/g, "")
    .replace(/\s+/g, " ")
    .trim();
const short = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…` : s);

type ParksRaw = {
  title: string; guid: string; link: string; description?: string; parknames?: string; location?: string;
  startdate: string; enddate: string; starttime?: string; endtime?: string; categories?: string; coordinates?: string;
};

async function parks(from: string, to: string): Promise<NycEvent[]> {
  const res = await fetch(PARKS, { headers: { "User-Agent": UA }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`parks ${res.status}`);
  const list = (await res.json()) as ParksRaw[];
  return list.flatMap((e) => {
    const [lat, lon] = (e.coordinates ?? "").split(",").map((x) => parseFloat(x));
    const cats = (e.categories ?? "").split("|").map((c) => c.trim()).filter(Boolean);
    if (!lat || !lon || e.startdate > to || e.enddate < from) return [];
    if (cats.length && cats.every((c) => SKIP.test(c))) return [];
    if (SKIP.test(e.title) || NOT_AN_OUTING.test(e.title)) return [];
    const start = minutesOf(e.starttime);
    return [
      {
        id: `parks-${e.guid}`,
        title: clean(e.title),
        source: "parks" as const,
        date: e.startdate < from ? from : e.startdate,
        start: start === 0 ? null : start, // "0:00 am" means all day
        end: minutesOf(e.endtime),
        lat,
        lon,
        venue: clean(e.parknames ?? e.location ?? ""),
        category: cats.find((c) => !SKIP.test(c)) ?? "Parks",
        blurb: short(clean(e.description)),
        url: e.link.replace(/^http:/, "https:"),
        free: true,
        priceFrom: 0,
        kids: cats.some((c) => /kids|family|children/i.test(c)),
        halloween: cats.some((c) => /halloween/i.test(c)) || /halloween|haunted|spooky|pumpkin|trick.or.treat/i.test(e.title),
      },
    ];
  });
}

type TmRaw = {
  id: string; name: string; url: string; info?: string; pleaseNote?: string;
  dates: { start: { localDate: string; localTime?: string; noSpecificTime?: boolean; timeTBA?: boolean } };
  classifications?: { segment?: { name: string }; genre?: { name: string } }[];
  priceRanges?: { min: number }[];
  _embedded?: { venues?: { name: string; location?: { latitude: string; longitude: string } }[] };
};

/** UTC instant of midnight in NYC on `date` (handles EDT/EST). */
function nycMidnightUtc(date: string) {
  const off = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((p) => p.type === "timeZoneName")?.value.match(/GMT([+-]\d+)/)?.[1];
  return `${date}T${String(-(Number(off ?? -4))).padStart(2, "0")}:00:00Z`;
}

/** One day of Ticketmaster listings (max 200 per request, so the week is fetched day by day). */
async function ticketmasterDay(key: string, day: string, page = 0): Promise<TmRaw[]> {
  const q = new URLSearchParams({
    apikey: key,
    latlong: "40.7306,-73.9866",
    radius: "14",
    unit: "miles",
    startDateTime: nycMidnightUtc(day),
    endDateTime: nycMidnightUtc(addDays(day, 1)),
    size: "200",
    page: String(page),
    sort: "date,asc",
  });
  const res = await fetch(`${TM}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`ticketmaster ${res.status}`);
  const json = (await res.json()) as { _embedded?: { events?: TmRaw[] }; page?: { totalPages: number } };
  const events = json._embedded?.events ?? [];
  // busy days (timed-entry slots) overflow one page — take a second so real events aren't crowded out
  if (page === 0 && (json.page?.totalPages ?? 1) > 1) {
    await new Promise((r) => setTimeout(r, 250));
    return [...events, ...(await ticketmasterDay(key, day, 1).catch(() => []))];
  }
  return events;
}

async function ticketmaster(from: string, to: string): Promise<NycEvent[]> {
  const key = process.env.TICKETMASTER_KEY;
  if (!key) return [];
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const raw: TmRaw[] = [];
  for (let i = 0; i < days.length; i += 2) {
    // 2 days at a time (up to 2 pages each) keeps us under Ticketmaster's 5 requests/second
    const got = await Promise.allSettled(days.slice(i, i + 2).map((d) => ticketmasterDay(key, d)));
    for (const g of got) if (g.status === "fulfilled") raw.push(...g.value);
    if (i + 2 < days.length) await new Promise((r) => setTimeout(r, 1100));
  }
  if (!raw.length) throw new Error("ticketmaster: no results");
  const json = { _embedded: { events: raw } };
  return (json._embedded?.events ?? []).flatMap((e) => {
    if (NOT_AN_EVENT.test(e.name) || e.dates.start.localDate < from) return [];
    const v = e._embedded?.venues?.[0];
    const lat = parseFloat(v?.location?.latitude ?? ""), lon = parseFloat(v?.location?.longitude ?? "");
    if (!lat || !lon || landOf(lat, lon) < 0) return []; // NYC only (the radius reaches New Jersey)
    const untimed = e.dates.start.noSpecificTime || e.dates.start.timeTBA || !e.dates.start.localTime;
    const [h, m] = untimed ? [NaN, NaN] : e.dates.start.localTime!.split(":").map(Number);
    const seg = e.classifications?.[0];
    const category = seg?.genre?.name && seg.genre.name !== "Undefined" ? seg.genre.name : seg?.segment?.name ?? "Event";
    const price = e.priceRanges?.[0]?.min ?? null;
    return [
      {
        id: `tm-${e.id}`,
        title: e.name,
        source: "ticketmaster" as const,
        date: e.dates.start.localDate,
        start: Number.isFinite(h) ? h * 60 + (m || 0) : null,
        end: untimed ? 18 * 60 : null, // untimed listings (venue tours) run in the daytime
        lat,
        lon,
        venue: v?.name ?? "",
        category,
        blurb: short(clean(e.info ?? e.pleaseNote ?? "")),
        url: e.url,
        free: price === 0,
        priceFrom: price,
        kids: /family|children|kids/i.test(`${seg?.genre?.name} ${seg?.segment?.name}`),
        halloween: /halloween|haunted|spooky/i.test(e.name),
      },
    ];
  });
}

/**
 * One item per event, venue and day. Timed-entry exhibits list every slot (the Balloon Museum has ~40 a day)
 * and some shows are sold under two listings ("Hamilton" / "Hamilton (NY)") — merge them, keeping the times.
 */
function mergeSlots(list: NycEvent[]): NycEvent[] {
  const norm = (x: string) => x.toLowerCase().replace(/\(.*?\)|[^a-z0-9]/g, "");
  const firstWord = (v: string) => v.toLowerCase().match(/[a-z0-9]+/)?.[0] ?? "";
  const km = (a: NycEvent, b: NycEvent) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 84);
  // Ticketmaster spells some venues two ways, with pins up to ~600 m apart ("Belasco Theatre" / "Belasco Theatre - NY"):
  // same venue = same first word or within 300 m, and always within 1.5 km
  const sameVenue = (a: NycEvent, b: NycEvent) => km(a, b) < 1.5 && (firstWord(a.venue) === firstWord(b.venue) || km(a, b) < 0.3);
  const byTitle = new Map<string, NycEvent[][]>();
  for (const e of list) {
    const k = `${norm(e.title)}|${e.date}`;
    const groups = byTitle.get(k) ?? [];
    const g = groups.find((x) => sameVenue(x[0], e));
    if (g) g.push(e);
    else groups.push([e]);
    byTitle.set(k, groups);
  }
  const groups = [...byTitle.values()].flat();
  return groups.flatMap((g) => {
    if (g.length === 1) return g;
    const times = [...new Set(g.map((e) => e.start).filter((t): t is number => t != null))].sort((a, b) => a - b);
    const first = [...g].sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999))[0];
    if (times.length < 2) return [first];
    // separate performances (a 2 PM matinee and an 8 PM show) stay separate — one per start time;
    // only frequent entry slots (an hour or less apart) are one visit you can make any time
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    if (Math.max(...gaps) > 60) return times.map((t) => g.find((e) => e.start === t)!);
    const last = times[times.length - 1];
    const prices = g.map((e) => e.priceFrom).filter((x): x is number => x != null);
    return [{ ...first, start: times[0], end: Math.max(last + 60, ...g.map((e) => e.end ?? 0)), times, priceFrom: prices.length ? Math.min(...prices) : first.priceFrom }];
  });
}

/** City permits → events. Parades, street fairs and markets are free and outdoors. */
async function city(from: string, to: string): Promise<NycEvent[]> {
  const list = await permits(from, to);
  return list.map((p) => {
    const kind = p.type === "Farmers Market" ? "Market" : p.type === "Parade" || p.type === "Religious Event" ? "Parade" : /festival|fair|bid/i.test(p.type) ? "Street fair" : "Street event";
    const blurb =
      kind === "Parade"
        ? `A permitted parade or procession — it starts on ${p.where}.`
        : kind === "Market"
          ? `Open-air market on ${p.where}.`
          : kind === "Street fair"
            ? `Street fair on ${p.where}: food stands, vendors, music.`
            : `Public event on ${p.where}.`;
    return {
      id: p.id,
      title: p.name,
      source: "city" as const,
      date: p.date,
      start: p.start,
      end: p.end ?? (p.start != null ? p.start + (kind === "Parade" ? 120 : 360) : 18 * 60),
      lat: p.lat,
      lon: p.lon,
      venue: p.where,
      category: kind,
      blurb,
      url: "",
      free: true,
      priceFrom: 0,
      kids: kind !== "Market",
      halloween: /halloween|haunted|spooky|pumpkin|trick.or.treat|boo\b/i.test(p.name),
    };
  });
}

let cache: { at: number; data: { events: NycEvent[]; sources: Record<string, number | string> } } | null = null;

/** ?date=YYYY-MM-DD returns just that day (what the app asks for); no date returns the whole week. */
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date");
  const pick = (d: NonNullable<typeof cache>["data"]) => (date ? { ...d, events: d.events.filter((e) => e.date === date) } : d);
  if (cache && Date.now() - cache.at < 30 * 60_000) return Response.json(pick(cache.data));
  const from = nycDate(), to = addDays(from, 7);
  const [p, t, c] = await Promise.allSettled([parks(from, to), ticketmaster(from, to), city(from, to)]);
  const events = mergeSlots([...(p.status === "fulfilled" ? p.value : []), ...(t.status === "fulfilled" ? t.value : []), ...(c.status === "fulfilled" ? c.value : [])]).sort(
    (a, b) => a.date.localeCompare(b.date) || (a.start ?? 0) - (b.start ?? 0),
  );
  const sources = {
    parks: p.status === "fulfilled" ? p.value.length : `error: ${String(p.reason).slice(0, 80)}`,
    city: c.status === "fulfilled" ? c.value.length : `error: ${String(c.reason).slice(0, 80)}`,
    ticketmaster: !process.env.TICKETMASTER_KEY ? "no key" : t.status === "fulfilled" ? t.value.length : `error: ${String(t.reason).slice(0, 80)}`,
  };
  const data = { events, sources };
  if (events.length) cache = { at: Date.now(), data };
  return Response.json(pick(data));
}
