import data from "@/data/exits.json";
import { complexOf, meters, stationById, walkMin } from "@/lib/subway";

type Exit = [number, number, string];
const EXITS = data as unknown as Record<string, Exit[]>;
const KIND: Record<string, string> = { S: "stairs", E: "elevator", X: "escalator", R: "ramp", O: "exit" };
const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

export type ExitHint = { lat: number; lon: number; side: string; kind: string; walk: number; elevator: boolean };

/** The station exit closest to where you're headed, e.g. "northeast exit (stairs), 3 min walk". */
export function bestExit(stationId: string, to: { lat: number; lon: number }): ExitHint | null {
  const st = stationById.get(stationId);
  if (!st) return null;
  const exits = complexOf(stationId).flatMap((id) => EXITS[id] ?? []);
  if (!exits.length) return null;
  const pick = (list: Exit[]) => list.reduce((b, e) => (meters(e[0], e[1], to.lat, to.lon) < meters(b[0], b[1], to.lat, to.lon) ? e : b));
  const best = pick(exits);
  const dy = best[0] - st.lat;
  const dx = (best[1] - st.lon) * Math.cos((st.lat * Math.PI) / 180);
  // Exits within ~25 m of the station point don't have a meaningful "side"
  const side = Math.hypot(dy, dx) * 111_000 < 25 ? "" : COMPASS[(Math.round((Math.atan2(dx, dy) * 180) / Math.PI / 45) + 8) % 8];
  return {
    lat: best[0],
    lon: best[1],
    side,
    kind: KIND[best[2]] ?? "exit",
    walk: walkMin(meters(best[0], best[1], to.lat, to.lon)),
    elevator: exits.some((e) => e[2] === "E"),
  };
}
