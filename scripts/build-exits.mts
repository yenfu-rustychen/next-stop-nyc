/**
 * Subway exits from NY Open Data ("MTA Subway Entrances and Exits: 2024") → src/data/exits.json
 *   npx tsx scripts/build-exits.mts
 * Shape: { [gtfsStationId]: [lat, lon, type][] } where type is S stair, E elevator, X escalator, R ramp, O other.
 */
import { writeFileSync } from "node:fs";

type Row = {
  gtfs_stop_id: string;
  entrance_type: string;
  exit_allowed: string;
  entrance_latitude: string;
  entrance_longitude: string;
};

const TYPE: Record<string, string> = { Stair: "S", Elevator: "E", Escalator: "X", Ramp: "R", Walkway: "R" };
const r5 = (n: number) => Math.round(n * 1e5) / 1e5;

const res = await fetch("https://data.ny.gov/resource/i9wp-a4ja.json?$limit=5000");
const rows = (await res.json()) as Row[];
const out: Record<string, [number, number, string][]> = {};
for (const r of rows) {
  if (r.exit_allowed !== "YES" || !r.gtfs_stop_id) continue;
  (out[r.gtfs_stop_id] ??= []).push([r5(+r.entrance_latitude), r5(+r.entrance_longitude), TYPE[r.entrance_type] ?? "O"]);
}
writeFileSync("src/data/exits.json", JSON.stringify(out));
console.log(`stations ${Object.keys(out).length}, exits ${Object.values(out).reduce((n, l) => n + l.length, 0)}`);
