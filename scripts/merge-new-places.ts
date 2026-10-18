/**
 * Merge researched places (scratchpad new-places.json) into src/data/places-researched.ts.
 * Keeps only places that are open, not duplicates, and within walking distance of a
 * subway / Staten Island Railway station (the app routes by rail).
 *   npx tsx scripts/merge-new-places.ts <new-places.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PLACES } from "@/data/places";
import { nearestStations } from "@/lib/subway";

type Raw = {
  id: string; name: string; hood: string; borough?: string; lat: number; lon: number;
  moods: string[]; price: 0 | 1 | 2 | 3; indoor: boolean; mins: number;
  always?: boolean; week?: ([number, number | null] | null)[] | null;
  blurb: string; tip: string; screen?: { title: string; year: string; kind: "film" | "tv"; scene: string }[];
  why?: string; source?: string; status?: string; confidence?: string;
};

const MOODS = new Set(["food", "coffee", "art", "outdoors", "shopping", "hidden", "iconic", "night", "photo", "kids", "weird", "architecture", "film"]);
const raw = JSON.parse(readFileSync(process.argv[2], "utf8")) as Raw[];
const have = new Set(PLACES.map((p) => p.id));
const haveNames = new Set(PLACES.map((p) => p.name.toLowerCase()));
const kept: string[] = [], dropped: string[] = [];

const out = raw.flatMap((r) => {
  const why = (m: string) => (dropped.push(`${r.name}: ${m}`), []);
  if (have.has(r.id) || haveNames.has(r.name.toLowerCase())) return why("duplicate");
  if (r.status && !/open|operat/i.test(r.status)) return why(`status ${r.status}`);
  const near = nearestStations(r.lat, r.lon, 1, 1500)[0];
  if (!near) return why("no rail station within 1.5 km");
  const week = r.week?.map((d) => (d && d[1] != null ? ([d[0], d[1]] as [number, number]) : d ? ([d[0], 23] as [number, number]) : null));
  kept.push(`${r.name} (${r.borough ?? r.hood}) — ${near.s.name}, ${Math.round(near.m)} m`);
  return [{
    id: r.id, name: r.name, hood: r.hood, lat: +r.lat.toFixed(5), lon: +r.lon.toFixed(5),
    moods: r.moods.filter((m) => MOODS.has(m)).slice(0, 4), price: r.price, indoor: r.indoor, mins: r.mins,
    ...(r.always || !week ? {} : { week }),
    blurb: r.blurb, tip: r.tip,
    ...(r.screen?.length ? { screen: r.screen } : {}),
    checked: { on: "2026-10-18", confidence: (r.confidence as "high" | "medium" | "low") ?? "medium", ...(r.source ? { source: r.source } : {}) },
  }];
});

writeFileSync(
  "src/data/places-researched.ts",
  `// Researched additions (Oct 2026): popular, new and missing favorites, hours checked at add time.\nimport type { Place } from "@/data/places";\n\nexport const RESEARCHED: Place[] = ${JSON.stringify(out, null, 1)};\n`,
);
console.log(`kept ${kept.length}\n  ${kept.join("\n  ")}\ndropped ${dropped.length}\n  ${dropped.join("\n  ")}`);
