// NYC DOT traffic cameras (public): ~1,000 street cams with near-live still images.
const LIST = "https://webcams.nyctmc.org/api/cameras";

export type Cam = { id: string; name: string; lat: number; lon: number };

/** "C4-WST-07-Med_at_W.23rd_St" → "Med at W.23rd St" */
const tidy = (name: string) =>
  name
    .replace(/^[A-Z]\d+-[A-Z]+-\d+-/, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

let cache: { at: number; cams: Cam[] } | null = null;

export async function GET() {
  if (!cache || Date.now() - cache.at > 6 * 3600_000) {
    try {
      const res = await fetch(LIST, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(String(res.status));
      const raw = (await res.json()) as { id: string; name: string; latitude: number; longitude: number; isOnline: string | boolean }[];
      cache = {
        at: Date.now(),
        cams: raw
          .filter((c) => String(c.isOnline) === "true" && c.latitude && c.longitude)
          .map((c) => ({ id: c.id, name: tidy(c.name), lat: Math.round(c.latitude * 1e5) / 1e5, lon: Math.round(c.longitude * 1e5) / 1e5 })),
      };
    } catch {
      if (!cache) return Response.json({ cams: [] }, { status: 502 });
    }
  }
  return Response.json({ cams: cache.cams }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
