import { legStations, routeById, stationById, type Trip } from "@/lib/subway";
import type { RouteLine } from "@/components/MapView";

const pt = (id: string): [number, number] => {
  const s = stationById.get(id)!;
  return [s.lat, s.lon];
};

/** A door-to-door trip drawn for the map: walks dashed, each subway leg in its line color, station by station. */
export function tripRouteLines(from: { lat: number; lon: number }, to: { lat: number; lon: number }, trip: Trip, walkColor = "#ffffff"): RouteLine[] {
  const dest: [number, number] = [to.lat, to.lon];
  if (trip.walkOnly) return [{ pts: [[from.lat, from.lon], dest], color: walkColor, dashed: true }];
  const out: RouteLine[] = [];
  let here: [number, number] = [from.lat, from.lon];
  for (const l of trip.legs) {
    if (l.kind === "ride") {
      out.push({ pts: [here, pt(l.from)], color: walkColor, dashed: true });
      out.push({ pts: legStations(l.route, l.dir, l.from, l.to).map(pt), color: routeById.get(l.route)?.color ?? walkColor });
    } else {
      out.push({ pts: [pt(l.from), pt(l.to)], color: walkColor, dashed: true });
    }
    here = pt(l.to);
  }
  out.push({ pts: [here, dest], color: walkColor, dashed: true });
  return out;
}

/** Station-by-station line for a list of ride legs (used by ride mode). */
export function legsRouteLines(legs: { route: string; dir: "N" | "S"; from: string; to: string }[]): RouteLine[] {
  return legs.map((l) => ({ pts: legStations(l.route, l.dir, l.from, l.to).map(pt), color: routeById.get(l.route)?.color ?? "#fff" }));
}

export const stationPt = pt;
