import { getTransit } from "@/lib/transit";

/** Ferries and buses near ?lat=&lon= — live where the agencies publish it, the timetable where they don't. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat")), lon = Number(searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return Response.json({ error: "lat and lon required" }, { status: 400 });
  try {
    const data = await getTransit(lat, lon);
    return Response.json(data, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=20" } });
  } catch {
    return Response.json({ ts: Math.floor(Date.now() / 1000), ferries: [], buses: [], ferryOk: false, busOk: false }, { status: 502 });
  }
}
