// Builds src/data/ferry.json and src/data/bus-stops.json from the GTFS files downloaded to /tmp.
// NYC Ferry static GTFS: http://nycferry.connexionz.net/rtt/public/utility/gtfs.aspx (unzipped at /tmp/nycferry-gtfs)
// MTA bus static GTFS: http://web.mta.info/developers/data/nyct/bus/google_transit_<borough>.zip + gtfs_busco.zip (zips at /tmp/bus)
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

function csv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows[0].map((h) => h.replace(/^﻿/, "").trim());
  return rows.slice(1).filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}
const out = (p: string, v: unknown) => { const s = JSON.stringify(v); writeFileSync(p, s); console.log(p, (s.length / 1024).toFixed(0) + " KB"); };
const hm = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

// ── NYC Ferry ──
const F = "/tmp/nycferry-gtfs/";
const stops = csv(readFileSync(F + "stops.txt", "utf8")).map((s) => ({ id: s.stop_id, name: s.stop_name, lat: +s.stop_lat, lon: +s.stop_lon }));
const routes = Object.fromEntries(csv(readFileSync(F + "routes.txt", "utf8")).map((r) => [r.route_id, { name: r.route_long_name, color: "#" + r.route_color }]));
const services = Object.fromEntries(csv(readFileSync(F + "calendar.txt", "utf8")).map((c) => [c.service_id, {
  days: [c.sunday, c.monday, c.tuesday, c.wednesday, c.thursday, c.friday, c.saturday].map(Number), start: c.start_date, end: c.end_date, add: [] as string[], drop: [] as string[],
}]));
for (const e of csv(readFileSync(F + "calendar_dates.txt", "utf8"))) (e.exception_type === "1" ? services[e.service_id].add : services[e.service_id].drop).push(e.date);
const trips: Record<string, { r: string; h: string; s: string; t: [string, number][] }> = {};
for (const t of csv(readFileSync(F + "trips.txt", "utf8"))) trips[t.trip_id] = { r: t.route_id, h: t.trip_headsign, s: t.service_id, t: [] };
for (const st of csv(readFileSync(F + "stop_times.txt", "utf8"))) trips[st.trip_id]?.t.push([st.stop_id, hm(st.departure_time || st.arrival_time)]);
for (const t of Object.values(trips)) t.t.sort((a, b) => a[1] - b[1]);
out("src/data/ferry.json", { built: new Date().toISOString().slice(0, 10), stops, routes, services, trips });

// ── MTA buses: every stop, every route ──
const busStops = new Map<string, { id: string; name: string; lat: number; lon: number }>();
const busRoutes: Record<string, { name: string; long: string; color: string }> = {};
const title = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bAv\b/g, "Av").replace(/\bSt\b/g, "St");
for (const z of ["manhattan", "brooklyn", "queens", "bronx", "staten_island", "busco"]) {
  const dir = `/tmp/bus/x-${z}`;
  execSync(`rm -rf ${dir} && mkdir -p ${dir} && unzip -o -q -j /tmp/bus/${z}.zip stops.txt routes.txt -d ${dir}`);
  for (const s of csv(readFileSync(`${dir}/stops.txt`, "utf8"))) if (s.location_type !== "1") busStops.set(s.stop_id, { id: s.stop_id, name: title(s.stop_name), lat: +(+s.stop_lat).toFixed(5), lon: +(+s.stop_lon).toFixed(5) });
  for (const r of csv(readFileSync(`${dir}/routes.txt`, "utf8"))) busRoutes[r.route_id] = { name: r.route_short_name, long: r.route_long_name, color: r.route_color ? "#" + r.route_color : "#6d6e71" };
}
out("src/data/bus-stops.json", { built: new Date().toISOString().slice(0, 10), routes: busRoutes, stops: [...busStops.values()].sort((a, b) => a.lat - b.lat) });
console.log(`${stops.length} landings, ${Object.keys(trips).length} ferry trips; ${busStops.size} bus stops, ${Object.keys(busRoutes).length} bus routes`);
