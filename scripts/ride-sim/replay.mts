// Usage: npx tsx scripts/ride-sim/replay.mts <recording.jsonl>
// Replay recorded MTA snapshots through ride mode (ridePhase + the RideSheet alert rules) and score the timing.
import { readFileSync } from "node:fs";
import { ridePhase, type Ride } from "@/lib/ride";
import { stationById } from "@/lib/subway";
import type { LiveTrain } from "@/lib/feeds";

type Snap = { ts: number; trains: LiveTrain[] };
const snaps: Snap[] = readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => JSON.parse(l));
const name = (id: string) => stationById.get(id)?.name ?? id;
const hm = (t: number) => new Date(t * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", second: "2-digit" });
const t0 = snaps[0].ts, tEnd = snaps[snaps.length - 1].ts;

/** When the train reached each station: the first snapshot it's reported stopped there; if never seen stopped,
 *  the earliest of the predictions made while it was the very next stop. */
function arrivals(id: string) {
  const firstAt = new Map<string, number>(), pred = new Map<string, number>();
  for (const s of snaps) {
    const tr = s.trains.find((t) => t.id === id);
    if (!tr) continue;
    if (tr.status === "at" && !firstAt.has(tr.next)) firstAt.set(tr.next, s.ts);
    const u0 = tr.upcoming[0];
    if (u0 && tr.status !== "at") pred.set(u0.stop, Math.max(u0.t, s.ts)); // latest "next stop" estimate, not before now
  }
  const out = new Map(pred);
  for (const [k, v] of firstAt) out.set(k, v);
  return out;
}

type Result = { label: string; ok: boolean; notes: string[] };

function simulate(train0: LiveTrain, fromIdx: number, toIdx: number, lossWindow: [number, number] | null): Result {
  const from = train0.upcoming[fromIdx].stop, to = train0.upcoming[toIdx].stop;
  const ride: Ride = { trainId: train0.id, route: train0.route, dir: train0.dir, from, to, placeId: null, legs: [], last: train0.upcoming, notified: [], arrived: false };
  const arr = arrivals(train0.id);
  const label = `${train0.route} ${train0.dir === "N" ? "uptown/north" : "downtown/south"} · ${name(from)} → ${name(to)} (${toIdx - fromIdx} stops)${lossWindow ? " · with 4 min of no signal" : ""}`;
  const notes: string[] = [];
  let lastKind = "", lastKey = "";
  const stopsSeen: number[] = [];
  const fired: Record<string, number> = {};
  let missingSnaps = 0;
  for (let t = t0; t <= tEnd; t += 5) {
    const snap = [...snaps].reverse().find((s) => s.ts <= t)!;
    const lost = lossWindow && t >= lossWindow[0] && t < lossWindow[1];
    const train = lost ? undefined : snap.trains.find((x) => x.id === ride.trainId);
    if (!train && !lost && t === snap.ts) missingSnaps++;
    // RideSheet: keep the last known schedule while the train is in the feed
    if (train && train.upcoming.length && `${train.upcoming[0].stop}:${train.upcoming[0].t}` !== lastKey) {
      lastKey = `${train.upcoming[0].stop}:${train.upcoming[0].t}`;
      ride.last = train.upcoming;
    }
    const phase = ridePhase(ride, train, t);
    const sig = phase.kind === "stay" ? `stay:${phase.stopsLeft}` : phase.kind === "board" ? `board:${phase.arrived}` : phase.kind;
    if (sig !== lastKind) {
      notes.push(`  ${hm(t)}  ${sig.padEnd(11)} ${phase.kind === "stay" || phase.kind === "ready" || phase.kind === "free" ? `next ${name(phase.next)}` : ""}${lost ? "  [no signal]" : ""}`);
      lastKind = sig;
      if (phase.kind === "stay") stopsSeen.push(phase.stopsLeft);
    }
    // RideSheet alert rules: each of ready / off / missed fires once per destination
    const key = `${ride.to}:${phase.kind}`;
    if (["ready", "off", "missed"].includes(phase.kind) && !ride.notified.includes(key)) {
      ride.notified.push(key);
      fired[phase.kind] = t;
      if (phase.kind === "off") ride.arrived = true;
    }
    if (phase.kind === "board" && phase.arrived && !fired.board) fired.board = t;
  }
  const aFrom = arr.get(from), aTo = arr.get(to), aBefore = arr.get(train0.upcoming[toIdx - 1].stop);
  let ok = true;
  const say = (good: boolean, msg: string) => {
    notes.push(`  ${good ? "✓" : "✗"} ${msg}`);
    if (!good) ok = false;
  };
  if (aFrom) say(!!fired.board && Math.abs(fired.board - aFrom) <= 40, `"Board now" ${fired.board ? `${Math.round(fired.board - aFrom)}s vs. arrival at ${name(from)}` : "never fired"}`);
  if (aTo) {
    say(!!fired.ready, `"Get ready" ${fired.ready ? `${Math.round(aTo - fired.ready)}s before arriving${aBefore ? ` (left ${name(train0.upcoming[toIdx - 1].stop)} ~${Math.round(aTo - aBefore)}s earlier)` : ""}` : "never fired"}`);
    if (fired.ready) say(aTo - fired.ready >= 45, `warning time ≥ 45s (${Math.round(aTo - fired.ready)}s)`);
    say(!!fired.off && fired.off - aTo <= 30 && fired.off - aTo >= -45, `"GET OFF HERE" ${fired.off ? `${Math.round(fired.off - aTo)}s vs. arrival at ${name(to)}` : "never fired"}`);
  } else notes.push("  (train didn't reach the stop within the recording)");
  say(!fired.missed || (fired.off != null && fired.missed > fired.off + 60), `no false "You passed your stop"${fired.missed ? ` (fired at ${hm(fired.missed)})` : ""}`);
  const mono = stopsSeen.every((n, i) => i === 0 || n < stopsSeen[i - 1]);
  say(mono, `"Stay on" countdown only goes down (${stopsSeen.join(" → ") || "—"})`);
  if (missingSnaps) notes.push(`  · train missing from ${missingSnaps} live snapshot(s) — countdown used the last schedule`);
  return { label, ok, notes };
}

// Pick rides from the first snapshot: board 1 stop ahead, ride 4–6 stops, finishing inside the recording.
const picks: Result[] = [];
const byRoute = new Map<string, LiveTrain[]>();
for (const t of snaps[0].trains) byRoute.set(`${t.route}${t.dir}`, [...(byRoute.get(`${t.route}${t.dir}`) ?? []), t]);
for (const [, list] of [...byRoute].sort()) {
  const tr = list.filter((t) => t.upcoming.length >= 8).sort((a, b) => a.upcoming[0].t - b.upcoming[0].t)[0];
  if (!tr) continue;
  const toIdx = Math.min(6, tr.upcoming.length - 1);
  if (tr.upcoming[toIdx].t > tEnd - 120) continue;
  picks.push(simulate(tr, 1, toIdx, null));
  if (picks.length % 3 === 0) {
    // same ride, but the train vanishes from the feed for 4 minutes mid-ride (underground, no signal)
    const mid = Math.round((tr.upcoming[2].t + tr.upcoming[toIdx - 1].t) / 2);
    picks.push(simulate(tr, 1, toIdx, [mid - 120, mid + 120]));
  }
}
console.log(`Recording: ${hm(t0)} → ${hm(tEnd)} (${snaps.length} snapshots)\n`);
for (const r of picks) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.label}\n${r.notes.join("\n")}\n`);
console.log(`${picks.filter((r) => r.ok).length}/${picks.length} rides passed`);
