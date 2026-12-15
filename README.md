<div align="center">

<a href="https://next-stop-nyc.vercel.app"><img src="readme/banner.png" width="100%" alt="Next Stop NYC: what should we do next? A subway-first day planner for New York, shown beside the app's 3D clay model of the five boroughs."></a>

<h3><a href="https://next-stop-nyc.vercel.app">Open the app&nbsp;→</a></h3>

<a href="https://next-stop-nyc.vercel.app/plan">Plan</a> &nbsp;·&nbsp;
<a href="https://next-stop-nyc.vercel.app/live">Live</a> &nbsp;·&nbsp;
<a href="https://next-stop-nyc.vercel.app/3d">3D city</a> &nbsp;·&nbsp;
<a href="https://rustychen.com/playground/next_stop_nyc/">Case study and film</a>

<sub>Free, in the browser. Install it on your phone from the share menu: it works like an app.</sub>

</div>

<br>

## Plan around the train in front of you, not the landmark on the list

Most New York days are planned around landmarks, then lost to transfers, long walks and doors that are already shut. Next Stop NYC puts the subway at the centre: every stop comes with the train that gets you there, and when the day changes, the plan changes with it.

It's built for two people at once: the visitor who wants the classics without the wasted hours, and the local who wants the next train and somewhere new to eat. One slider, from **classics** to **local finds**, sets the kind of day.

<p align="center">
  <img src="readme/phones.png" width="100%" alt="Three phone screens. PLAN: a timed day with the 2 train to New York Historical. LIVE: subway lines on a dark map with the next trains at Times Square. What's on: the NYC calendar with Halloween parades and Día de los Muertos.">
</p>

## Three ways in

| | What it does |
| --- | --- |
| 🟢 **PLAN** | Tell it where you start, when, what you like, your budget, pace and who's coming. You get a timed day with every train leg. Reorder, swap and resize stops, mark them **Must Do** or **Flexible**, or just type what to change: *"add something my kids would like"*. Timeline or map. |
| 🟠 **LIVE** | Every subway train moving on the map, arrival boards, buses and ferries, service alerts, weather and sunset. **Take Me Somewhere**, Mystery mode and mood picks fill the time you have. **Change My Mind** rebuilds the rest of the day; **Protect My Plans** keeps every suggestion on course for your next Must Do. |
| 🔵 **3D** | The five boroughs as a little clay city you can spin, from 6 AM to night. Pick a borough, then a place: what it is, the local tips, and what to eat, see and buy around it. |

PLAN and LIVE share one trip. Detours you take in LIVE land back in the PLAN timeline as *spontaneous* stops. The NYC calendar (parades, street fairs, markets, holidays) is a tap away from both.

<p align="center">
  <a href="https://next-stop-nyc.vercel.app/3d"><img src="readme/clay-city.jpg" width="100%" alt="The 3D clay model of New York: Manhattan's towers, the bridges, Coney Island's wheel in Brooklyn, Citi Field and the Unisphere in Queens, and Staten Island's houses."></a>
</p>

## Where the data comes from

| Source | What it powers |
| --- | --- |
| MTA GTFS static | Stations, lines and the routing graph |
| MTA GTFS-Realtime | Live trains and arrival times |
| MTA bus and NYC Ferry feeds | Bus and ferry boards: live where published, timetable where not |
| National Weather Service | Rain-aware picks and the forecast |
| NYC Parks, city permits and Ticketmaster | Parades, street fairs, greenmarkets and shows, today and the next week |
| NYC DOT traffic cameras | Near-live street views in LIVE |
| Curated places and local tips | The personality layer |
| Claude (Anthropic) | Itinerary copy, live pitches and plain-English plan edits |
| Esri basemaps, Leaflet and three.js | The maps and the 3D city |

## Built with

Next.js, React, Tailwind CSS, Leaflet, three.js and the Claude API, as an installable web app (PWA), deployed on Vercel. Concept, art direction, design and code by [Yenfu (Rusty) Chen](https://rustychen.com).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3100  (a phone on the same Wi-Fi: http://<your-ip>:3100)
```

Put `ANTHROPIC_API_KEY` in `.env.local` for the AI copy and plain-English edits, and `TICKETMASTER_KEY` for shows. Everything else works without keys.

Refresh the subway data:

```bash
curl -L -o data/raw/gtfs.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip
unzip -o data/raw/gtfs.zip -d data/raw/gtfs && npx tsx scripts/build-subway.ts
```

<br>

<sub>An independent personal project, not affiliated with the MTA or the City of New York. Train times and events come from public feeds and can be wrong: check before you travel.</sub>
