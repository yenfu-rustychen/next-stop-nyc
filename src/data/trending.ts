import type { Mood, Place } from "@/data/places";
import trending from "@/data/trending.json";

/** One researched trending spot (src/data/trending.json). */
type Raw = {
  id: string; name: string; hood: string; lat: number; lon: number; moods: Mood[]; price: 0 | 1 | 2 | 3; indoor: boolean; mins: number;
  week: ([number, number] | null)[]; blurb: string; tip: string; why: string; since: string;
  source?: string; confidence?: "high" | "medium" | "low"; note?: string;
};

/** What NYC is talking about right now: new openings, viral spots, buzzy exhibitions (researched Oct 2026). */
export const TRENDING: Place[] = (trending as unknown as Raw[]).map((r) => ({
  id: r.id,
  name: r.name,
  hood: r.hood,
  lat: r.lat,
  lon: r.lon,
  moods: r.moods,
  price: r.price,
  indoor: r.indoor,
  mins: r.mins,
  week: r.week,
  blurb: r.blurb,
  tip: r.tip,
  trend: { since: r.since, why: r.why },
  ...(r.source ? { checked: { on: "2026-10-18", confidence: r.confidence ?? "medium", source: r.source, ...(r.note ? { note: r.note } : {}) } } : {}),
}));
