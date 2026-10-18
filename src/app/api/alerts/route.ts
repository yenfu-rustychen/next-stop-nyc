import { getAlerts } from "@/lib/alerts";

export async function GET() {
  try {
    return Response.json(await getAlerts(), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } });
  } catch {
    return Response.json({ ts: Math.floor(Date.now() / 1000), alerts: [], conditions: { blocked: {}, penalty: {}, suspended: [] } }, { status: 502 });
  }
}
