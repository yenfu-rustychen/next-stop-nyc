"use client";
import { useEffect, useState } from "react";
import type { Place } from "@/data/places";
import type { NycEvent } from "@/app/api/events/route";
import { meters } from "@/lib/subway";
import { dowOf } from "@/lib/time";

/** Live events (NYC Parks + Ticketmaster) for one day, refreshed every 30 min while the app is open. */
const cache = new Map<string, { at: number; events: NycEvent[] }>();
const listeners = new Map<string, Set<(e: NycEvent[]) => void>>();
const inflight = new Set<string>();

function load(date: string) {
  const hit = cache.get(date);
  if (inflight.has(date) || (hit && Date.now() - hit.at < 30 * 60_000)) return;
  inflight.add(date);
  fetch(`/api/events?date=${date}`)
    .then((r) => r.json())
    .then((d: { events?: NycEvent[] }) => {
      if (!d.events) return;
      cache.set(date, { at: Date.now(), events: d.events });
      listeners.get(date)?.forEach((l) => l(d.events!));
    })
    .catch(() => {})
    .finally(() => inflight.delete(date));
}

/** Events on `date` (YYYY-MM-DD, NYC). */
export function useEvents(date: string) {
  const [events, setEvents] = useState<NycEvent[]>(() => cache.get(date)?.events ?? []);
  useEffect(() => {
    const set = listeners.get(date) ?? new Set();
    listeners.set(date, set);
    set.add(setEvents);
    setTimeout(() => setEvents(cache.get(date)?.events ?? []), 0);
    load(date);
    const t = setInterval(() => load(date), 5 * 60_000);
    return () => {
      set.delete(setEvents);
      clearInterval(t);
    };
  }, [date]);
  return events;
}

/** Category → poster art in /art/events/. */
export function eventArt(e: NycEvent) {
  const c = `${e.category} ${e.title}`.toLowerCase();
  if (e.halloween) return "/art/events/halloween.webp";
  if (e.source === "city" || /parade|street fair|greenmarket|farmers market/.test(c))
    return e.category === "Market" || /market/.test(c) ? "/art/events/market.webp" : /parade|procession/.test(c) ? "/art/events/parade.webp" : "/art/events/fair.webp";
  if (/concert|music|jazz|rock|pop|hip-hop|r&b|classical|country|latin|alternative|band|dj/.test(c)) return "/art/events/music.webp";
  if (/theat|broadway|comedy|musical|opera|ballet|dance|perform/.test(c)) return "/art/events/show.webp";
  if (/film|movie|cinema/.test(c)) return "/art/events/film.webp";
  if (/basketball|baseball|football|hockey|soccer|sport/.test(c)) return "/art/events/sports.webp";
  if (/nature|bird|garden|ranger|waterfront|canoe|kayak|hike/.test(c)) return "/art/events/nature.webp";
  if (/history|tour|walk|monument|house/.test(c)) return "/art/events/history.webp";
  if (e.kids || /kids|craft|family|puppet/.test(c)) return "/art/events/kids.webp";
  if (/art|exhibit|gallery|workshop/.test(c)) return "/art/events/art.webp";
  return "/art/events/generic.webp";
}

// team names alone are risky ("Urban Park Rangers" are nature guides), so those need the full team name
const SPORT = /baseball|basketball|hockey|soccer|football|tennis|yankees|new york mets|knicks|brooklyn nets|new york liberty|new york rangers|islanders|nycfc|cyclones/i;
/** Which sport a game is, from Ticketmaster's genre or the team in the title. */
function sportOf(e: NycEvent) {
  const c = `${e.category} ${e.title}`;
  if (!SPORT.test(c) || /park rangers|celebration|watch party/i.test(c)) return null;
  if (/baseball|yankees|mets|cyclones/i.test(c)) return "baseball";
  if (/basketball|knicks|nets|liberty/i.test(c)) return "basketball";
  if (/hockey|rangers|islanders/i.test(c)) return "hockey";
  if (/soccer|nycfc/i.test(c)) return "soccer";
  if (/tennis/i.test(c)) return "tennis";
  return null;
}

/** An event as a Place, so "Take me there", routing and cards work unchanged. */
export function eventPlace(e: NycEvent): Place {
  const start = e.start ?? 10 * 60, end = e.end && e.end > start ? e.end : start + 120;
  const week: ([number, number] | null)[] = [0, 1, 2, 3, 4, 5, 6].map((d) => (d === dowOf(e.date) ? [start / 60, end / 60] : null));
  return {
    id: e.id,
    name: e.title,
    hood: e.venue || (e.source === "parks" ? "NYC Parks" : "Venue"),
    lat: e.lat,
    lon: e.lon,
    moods: [
      ...(e.kids ? (["kids"] as const) : []),
      ...(/music|concert|show|comedy|theat/i.test(e.category) ? (["night"] as const) : []),
      ...(/theat|musical|broadway|comedy|opera|ballet|dance|jazz|concert|music|perform/i.test(e.category) ? (["shows"] as const) : []),
      ...(sportOf(e) ? (["sports"] as const) : []),
    ],
    ...(sportOf(e) ? { tags: [sportOf(e)!] } : /musical|broadway|theat/i.test(`${e.category} ${e.venue}`) ? { tags: ["broadway"] } : /comedy/i.test(e.category) ? { tags: ["comedy"] } : /opera|ballet|dance/i.test(e.category) ? { tags: ["opera-dance"] } : /jazz|music|concert/i.test(e.category) ? { tags: ["live-music"] } : {}),
    price: e.free ? 0 : e.priceFrom == null ? 2 : e.priceFrom < 15 ? 1 : e.priceFrom < 40 ? 2 : 3,
    indoor: e.source === "ticketmaster",
    mins: e.times && e.times.length > 1 ? 75 : Math.min(150, Math.max(30, end - start)),
    week,
    on: { from: e.date, to: e.date },
    blurb: e.blurb || `${e.category} at ${e.venue}.`,
    tip:
      e.source === "parks"
        ? "Free NYC Parks event — check the listing for sign-up details."
        : e.source === "city"
          ? "Free and open to all — it's on the city's permit list. Times can shift a little, and nearby streets close for it."
          : "Tickets on Ticketmaster; prices change by seat.",
    ...(e.url ? { url: e.url } : {}),
    art: eventArt(e),
  };
}

export type NearEvent = { e: NycEvent; m: number; status: "now" | "soon" };

/**
 * What's on near `here` right now (started, not ended) or starting within `soonMin` minutes, closest first.
 * Items with no start time count as on from midnight until their end time.
 */
export function eventsNear(events: NycEvent[], here: { lat: number; lon: number }, date: string, nowMin: number, radiusM = 2500, soonMin = 150): NearEvent[] {
  return events
    .filter((e) => e.date === date)
    .map((e) => {
      const start = e.start, end = e.end ?? (start != null ? start + 120 : 24 * 60);
      const status: "now" | "soon" | null =
        (start ?? 0) <= nowMin && nowMin < end ? "now" : start != null && start > nowMin && start - nowMin <= soonMin ? "soon" : null;
      return { e, m: meters(here.lat, here.lon, e.lat, e.lon), status };
    })
    .filter((x): x is NearEvent => !!x.status && x.m <= radiusM)
    .sort((a, b) => (a.status === b.status ? a.m - b.m : a.status === "now" ? -1 : 1));
}
