# Next Stop NYC

**What should we do next?** A mobile-first PWA for exploring New York, built around the subway.

- **PLAN**: build a day from your trip context (start, time, interests, budget, walking, who, classics ↔ local). Add, delete, reorder, replace and resize stops. Mark stops **Must Do** or **Flexible**. Tweak the plan with quick chips or plain English (Claude). Switch between Timeline and Map.
- **LIVE**: a live subway map (MTA GTFS-Realtime, every train interpolated between stations), arrival boards, weather and sunset context. Includes **Take Me Somewhere**, Mystery mode, mood picks, **Change My Mind** (rebuilds only the rest of the day) and **Protect My Plans** (every suggestion still gets you to your next Must Do).
- PLAN ⇄ LIVE share one trip. Detours from LIVE land in the PLAN timeline as *spontaneous* stops.

## Run

```bash
npm install
npm run dev        # http://localhost:3100  (phone on same Wi-Fi: http://<mac-ip>:3100)
```

`.env.local` needs `ANTHROPIC_API_KEY` for the AI copy and tweaks. Everything else works without it.

## Data

| Source | Use |
| --- | --- |
| MTA GTFS static → `scripts/build-subway.ts` → `src/data/subway.json` | stations, lines, routing graph |
| MTA GTFS-Realtime (no key) via `/api/trains` | live trains & arrivals |
| National Weather Service via `/api/weather` | rain-aware picks |
| `src/data/places.ts` | curated places + local tips (the personality layer) |
| Claude (`/api/ai/*`) | itinerary copy, live pitches, natural-language plan edits |
| Esri canvas basemaps + Leaflet | map |

Refresh subway data:

```bash
curl -L -o data/raw/gtfs.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip
unzip -o data/raw/gtfs.zip -d data/raw/gtfs && npx tsx scripts/build-subway.ts
```

## Deploy

Pushes to `main` on `yenfu-rustychen/next-stop-nyc` auto-deploy to https://next-stop-nyc.vercel.app.
Vercel (Hobby) only builds commits whose author is linked to the Vercel account, so this repo's
local git author is set to the `yenfu-rustychen` GitHub identity. `ANTHROPIC_API_KEY` lives in the
Vercel project's environment variables.
