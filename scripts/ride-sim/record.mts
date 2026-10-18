// Usage: npx tsx scripts/ride-sim/record.mts <out.jsonl>   (needs the dev server on :3100)
// Poll the live MTA feed every 20 s for ~22 min and save snapshots (for the ride-mode replay).
import { appendFileSync } from "node:fs";
const OUT = process.argv[2];
const ROUTES = ["Q", "1", "7", "A", "L", "6"];
const end = Date.now() + 22 * 60_000;
let n = 0;
while (Date.now() < end) {
  try {
    // same endpoint the app polls
    const d = (await fetch(`http://localhost:3100/api/trains?routes=${ROUTES.join(",")}`).then((r) => r.json())) as { ts: number; trains: unknown[] };
    const trains = d.trains;
    appendFileSync(OUT, JSON.stringify({ ts: Math.floor(Date.now() / 1000), feedTs: d.ts, trains }) + "\n");
    n++;
    if (n % 6 === 1) console.log(new Date().toISOString(), "snapshot", n, trains.length, "trains");
  } catch (e) {
    console.log("error", String(e).slice(0, 120));
  }
  await new Promise((r) => setTimeout(r, 20_000));
}
console.log("done", n);
