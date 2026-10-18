// National Weather Service hourly forecast for Midtown Manhattan (free, needs a User-Agent).
const HOURLY = "https://api.weather.gov/gridpoints/OKX/34,44/forecast/hourly";
const UA = "NextStopNYC (github.com/yenfuchen-dev)";

export type WeatherHour = { t: string; temp: number; pop: number; short: string; isDay: boolean };
export type WeatherPayload = { now: WeatherHour | null; hours: WeatherHour[]; rainAt: string | null };

let cache: { at: number; data: WeatherPayload } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.at < 10 * 60_000) return Response.json(cache.data);
  try {
    const res = await fetch(HOURLY, {
      headers: { "User-Agent": UA, Accept: "application/geo+json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    const hours: WeatherHour[] = json.properties.periods.slice(0, 18).map(
      (p: { startTime: string; temperature: number; probabilityOfPrecipitation?: { value: number | null }; shortForecast: string; isDaytime: boolean }) => ({
        t: p.startTime,
        temp: p.temperature,
        pop: p.probabilityOfPrecipitation?.value ?? 0,
        short: p.shortForecast,
        isDay: p.isDaytime,
      }),
    );
    const rain = hours.find((h) => h.pop >= 50 || /rain|shower|storm|snow/i.test(h.short));
    const data: WeatherPayload = { now: hours[0] ?? null, hours, rainAt: rain?.t ?? null };
    cache = { at: Date.now(), data };
    return Response.json(data);
  } catch {
    return Response.json({ now: null, hours: [], rainAt: null } satisfies WeatherPayload, { status: 502 });
  }
}
