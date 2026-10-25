import { busRouteList, busRouteView, busStopAt, busStopsIn, getTransit, landingAt, vehiclesIn } from "@/lib/transit";

/**
 * Ferries and buses — live where the agencies publish it, the timetable where they don't.
 *   ?lat=&lon=            the landings and stops near a point
 *   ?stop=<id>&lat&lon    one bus stop's board (lat/lon optional, for the walk time)
 *   ?landing=<id>&lat&lon one ferry landing's board
 *   ?bbox=minLat,minLon,maxLat,maxLon   bus stops inside a map view
 *   ?vehicles=bus&bbox=…  the buses inside a map view; ?vehicles=ferry  every ferry on the water
 */
const cache = { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=20" } };
const live = { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=10" } };
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const lat = Number(q.get("lat")), lon = Number(q.get("lon"));
  const from = Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined;
  try {
    const stop = q.get("stop"), landing = q.get("landing"), bbox = q.get("bbox"), vehicles = q.get("vehicles"), route = q.get("route");
    if (q.get("routes") === "bus") return Response.json(busRouteList(), { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400" } });
    if (route) {
      const v = await busRouteView(route);
      return v ? Response.json(v, live) : Response.json({ error: "no such route" }, { status: 404 });
    }
    if (vehicles === "ferry") return Response.json(await vehiclesIn("ferry"), live);
    if (vehicles === "bus") {
      const [a, b, c, d] = (bbox ?? "").split(",").map(Number);
      if (![a, b, c, d].every(Number.isFinite) || c - a > 0.25 || d - b > 0.3) return Response.json({ error: "bbox required, at most a borough" }, { status: 400 });
      return Response.json(await vehiclesIn("bus", [a, b, c, d]), live);
    }
    if (stop) {
      const s = await busStopAt(stop, from);
      return s ? Response.json(s, cache) : Response.json({ error: "no such stop" }, { status: 404 });
    }
    if (landing) {
      const s = await landingAt(landing, from);
      return s ? Response.json(s, cache) : Response.json({ error: "no such landing" }, { status: 404 });
    }
    if (bbox) {
      const [a, b, c, d] = bbox.split(",").map(Number);
      if (![a, b, c, d].every(Number.isFinite) || c - a > 0.08 || d - b > 0.1) return Response.json({ error: "bbox too big" }, { status: 400 });
      return Response.json(await busStopsIn(a, b, c, d), cache);
    }
    if (!from) return Response.json({ error: "lat and lon required" }, { status: 400 });
    return Response.json(await getTransit(lat, lon), cache);
  } catch {
    return Response.json({ ts: Math.floor(Date.now() / 1000), ferries: [], buses: [], ferryOk: false, busOk: false }, { status: 502 });
  }
}
