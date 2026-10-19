import type { CollectionId, Mood, Place } from "@/data/places";
import fall from "@/data/seasonal/fall.json";
import halloween from "@/data/seasonal/halloween.json";
import holidays from "@/data/seasonal/holidays.json";
import winter from "@/data/seasonal/winter.json";
import spring from "@/data/seasonal/spring.json";
import blossoms from "@/data/seasonal/blossoms.json";
import june from "@/data/seasonal/june.json";
import summer from "@/data/seasonal/summer.json";
import september from "@/data/seasonal/september.json";
import moments from "@/data/moments.json";

/** Seasonal collections: shown in PLAN and LIVE while `show` is on (MM-DD, may wrap the new year). Researched yearly. */
export const COLLECTIONS: { id: CollectionId; title: string; short: string; emoji: string; tagline: string; show: { from: string; to: string } }[] = [
  { id: "halloween", short: "Halloween", title: "Halloween in NYC", emoji: "🎃", tagline: "Parades, spooky walks and the best-decorated blocks", show: { from: "10-01", to: "11-01" } },
  { id: "fall", short: "Fall", title: "Fall in NYC", emoji: "🍂", tagline: "Peak leaves, the Marathon and Diwali", show: { from: "11-01", to: "11-14" } },
  { id: "holidays", short: "Holidays", title: "Holidays in NYC", emoji: "🎄", tagline: "Lights, markets, windows and the tree", show: { from: "11-15", to: "01-06" } },
  { id: "winter", short: "Winter", title: "Winter in NYC", emoji: "❄️", tagline: "Lunar New Year, rinks and Restaurant Week", show: { from: "01-07", to: "03-10" } },
  { id: "spring", short: "Spring", title: "Spring in NYC", emoji: "🌷", tagline: "St. Patrick's, Easter bonnets and the first blooms", show: { from: "03-11", to: "04-20" } },
  { id: "blossoms", short: "Blossoms", title: "Blossoms & Fleet Week", emoji: "🌸", tagline: "Cherry trees, sailors in town and Manhattanhenge", show: { from: "04-21", to: "05-31" } },
  { id: "june", short: "Pride", title: "Pride & early summer", emoji: "🏳️‍🌈", tagline: "The Pride March, the Mermaid Parade and long nights", show: { from: "06-01", to: "06-30" } },
  { id: "summer", short: "Summer", title: "Summer in the city", emoji: "☀️", tagline: "Fireworks, beaches, free concerts and movies outside", show: { from: "07-01", to: "08-31" } },
  { id: "september", short: "September", title: "September in NYC", emoji: "🎾", tagline: "Labor Day carnival, the US Open and San Gennaro", show: { from: "09-01", to: "09-30" } },
];

/** A celebration in the NYC calendar, with where to celebrate it (the seasonal items tagged with its id). */
export type Moment = { id: string; name: string; emoji: string; collection: CollectionId; from: string; to: string; blurb: string };
export const MOMENTS = moments as Moment[];

/** One researched seasonal item (src/data/seasonal/*.json). */
type Raw = {
  id: string; name: string; collection: CollectionId; kind: "event" | "spot"; hood: string; lat: number; lon: number;
  from: string; to: string; hours: [number, number] | null; days: number[] | null; dates: string[] | null;
  moods: Mood[]; price: 0 | 1 | 2 | 3; indoor: boolean; mins: number; audience: "visitor" | "local" | "both";
  blurb: string; tip: string; moment?: string; source?: string; confidence?: "high" | "medium" | "low"; note?: string;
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
    ...(r.moment ? { moment: r.moment } : {}),
    kind: r.kind,
    audience: r.audience,
    blurb: r.blurb,
    tip: r.tip,
    ...(r.source ? { checked: { on: "2026-10-18", confidence: r.confidence ?? "medium", source: r.source, ...(r.note ? { note: r.note } : {}) } } : {}),
  };
}

export const SEASONAL: Place[] = [fall, halloween, holidays, winter, spring, blossoms, june, summer, september].flatMap((list) => (list as unknown as Raw[]).map(toPlace));
