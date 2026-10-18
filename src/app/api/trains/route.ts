import { getTrains } from "@/lib/feeds";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const routes = searchParams.get("routes")?.split(",").filter(Boolean);
  try {
    const data = await getTrains();
    const trains = routes?.length ? data.trains.filter((t) => routes.includes(t.route)) : data.trains;
    return Response.json(
      { ...data, trains },
      { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=15" } },
    );
  } catch {
    return Response.json({ ts: Math.floor(Date.now() / 1000), trains: [], feedsOk: 0 }, { status: 502 });
  }
}
