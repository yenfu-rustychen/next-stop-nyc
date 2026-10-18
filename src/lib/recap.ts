"use client";
import type { Place } from "@/data/places";
import { placeById, travel } from "@/lib/engine";
import { legStations, meters, stationById } from "@/lib/subway";
import { tripRouteLines } from "@/lib/routeLines";
import type { RouteLine } from "@/components/MapView";
import type { TripState } from "@/lib/store";
import { nycNow } from "@/lib/time";

export type Recap = {
  planned: boolean;
  places: { place: Place; start: number }[];
  rides: number;
  routes: string[];
  miles: number;
  steps: number;
  hoods: string[];
  scenes: Place[];
  lines: RouteLine[];
  points: [number, number][];
};

// inverse of walkMin(): minutes → meters at ~80 m/min with a 1.3 grid detour factor
const walkMeters = (min: number) => (min * 80) / 1.3;

/** Everything "Your NYC Day" shows: what you did (or planned), how you moved, how far. */
export function buildRecap(s: TripState): Recap {
  const now = nycNow();
  const past = s.date < now.date;
  const visited = s.stops.filter((x) => s.done.includes(x.uid) || past || (s.date === now.date && x.start + x.mins <= now.min));
  const planned = visited.length === 0;
  const stops = planned ? s.stops : visited;
  const places = stops.map((x) => ({ place: placeById.get(x.placeId)!, start: x.start })).filter((x) => x.place);

  let walkM = 0, subwayM = 0, rideLegs = 0;
  const routes = new Set<string>();
  const lines: RouteLine[] = [];
  places.forEach(({ place }, i) => {
    const from = i ? places[i - 1].place : s.origin;
    const t = travel(from, place);
    lines.push(...tripRouteLines(from, place, t, "#ffffff"));
    walkM += t.walkOnly ? walkMeters(t.min) : walkMeters(t.walkStartMin + t.walkEndMin);
    for (const l of t.legs) {
      if (l.kind !== "ride") continue;
      rideLegs++;
      routes.add(l.route);
      const st = legStations(l.route, l.dir, l.from, l.to).map((id) => stationById.get(id)!);
      for (let k = 1; k < st.length; k++) subwayM += meters(st[k - 1].lat, st[k - 1].lon, st[k].lat, st[k].lon);
    }
  });
  for (const r of s.rides ?? []) routes.add(r.route);

  return {
    planned,
    places,
    rides: Math.max(rideLegs, (s.rides ?? []).length),
    routes: [...routes],
    miles: Math.round(((walkM + subwayM) / 1609) * 10) / 10,
    steps: Math.round(walkM / 0.762 / 100) * 100,
    hoods: [...new Set(places.map((p) => p.place.hood))],
    scenes: places.map((p) => p.place).filter((p) => p.screen),
    lines,
    points: [[s.origin.lat, s.origin.lon], ...places.map((p) => [p.place.lat, p.place.lon] as [number, number])],
  };
}
