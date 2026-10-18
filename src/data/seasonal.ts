import type { CollectionId, Mood, Place } from "@/data/places";
import halloween from "@/data/seasonal/halloween.json";
import holidays from "@/data/seasonal/holidays.json";

/** Seasonal collections: shown in PLAN and LIVE while `show` is on (MM-DD, may wrap the new year). */
export const COLLECTIONS: { id: CollectionId; title: string; emoji: string; tagline: string; show: { from: string; to: string } }[] = [
  { id: "halloween", title: "Halloween in NYC", emoji: "🎃", tagline: "Parades, spooky walks and the best-decorated blocks", show: { from: "10-01", to: "11-01" } },
  { id: "holidays", title: "Holidays in NYC", emoji: "🎄", tagline: "Lights, markets, windows and the tree", show: { from: "11-15", to: "01-06" } },
];

/** One researched seasonal item (src/data/seasonal/*.json). */
type Raw = {
  id: string; name: string; collection: CollectionId; kind: "event" | "spot"; hood: string; lat: number; lon: number;
  from: string; to: string; hours: [number, number] | null; days: number[] | null; dates: string[] | null;
  moods: Mood[]; price: 0 | 1 | 2 | 3; indoor: boolean; mins: number; audience: "visitor" | "local" | "both";
  blurb: string; tip: string; source?: string; confidence?: "high" | "medium" | "low"; note?: string;
};

function toPlace(r: Raw): Place {
  const days = r.days ?? [0, 1, 2, 3, 4, 5, 6];
  return {
    id: r.id,
    name: r.name,
    hood: r.hood,
    lat: r.lat,
    lon: r.lon,
    moods: r.moods,
    price: r.price,
    indoor: r.indoor,
    mins: r.mins,
    ...(r.hours ? { week: [0, 1, 2, 3, 4, 5, 6].map((d) => (days.includes(d) ? r.hours : null)) } : {}),
    on: { from: r.from, to: r.to, ...(r.days ? { days: r.days } : {}), ...(r.dates?.length ? { dates: r.dates } : {}) },
    collection: r.collection,
    kind: r.kind,
    audience: r.audience,
    blurb: r.blurb,
    tip: r.tip,
    ...(r.source ? { checked: { on: "2026-10-18", confidence: r.confidence ?? "medium", source: r.source, ...(r.note ? { note: r.note } : {}) } } : {}),
  };
}

export const SEASONAL: Place[] = [...(halloween as unknown as Raw[]), ...(holidays as unknown as Raw[])].map(toPlace);
