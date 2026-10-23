"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { City3D, Landmark, PlanStop } from "@/lib/city3d";
import { placeById } from "@/lib/engine";
import { PLACES, type Place } from "@/data/places";
import { meters } from "@/lib/subway";
import { getTrip, setTrip, useTrip } from "@/lib/store";
import { addToDay, regenerate } from "@/lib/actions";
import { fmtMin, nycNow } from "@/lib/time";
import { useClock, useLocation } from "@/lib/hooks";

/**
 * The 3D tab: clay NYC. Pick a borough, see its big landmarks, tap one for the interesting stuff and what's nearby.
 * Three.js loads only when this tab opens.
 */
const TIMES: { label: string; min: number | null }[] = [
  { label: "Now", min: null },
  { label: "🌅 6 AM", min: 375 },
  { label: "☀️ Noon", min: 720 },
  { label: "🌇 Sunset", min: 1095 },
  { label: "🌙 Night", min: 1290 },
];
const BOROUGHS = [
  { id: "manhattan", label: "Manhattan" },
  { id: "brooklyn", label: "Brooklyn" },
  { id: "queens", label: "Queens" },
  { id: "bronx", label: "The Bronx" },
  { id: "staten", label: "Staten Island" },
];

export default function CityView() {
  const box = useRef<HTMLDivElement>(null);
  const city = useRef<City3D | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [time, setTime] = useState<number | null>(null);
  const [borough, setBorough] = useState<string | null>(null);
  const [pick, setPick] = useState<Landmark | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [stop, setStop] = useState<PlanStop | null>(null);
  const now = useClock(15_000);
  const trip = useTrip();
  // the planned day, as pins on the islands
  const planStops = useMemo<PlanStop[]>(
    () =>
      trip.stops
        .map((s): PlanStop | null => {
          const p = placeById.get(s.placeId);
          return p ? { uid: s.uid, placeId: p.id, name: p.name, hood: p.hood, lat: p.lat, lon: p.lon, start: s.start, mins: s.mins, blurb: p.blurb, done: trip.done.includes(s.uid) } : null;
        })
        .filter((x): x is PlanStop => x !== null),
    [trip.stops, trip.done],
  );
  useEffect(() => {
    if (state === "ready") city.current?.setPlan(planStops, trip.origin);
  }, [planStops, trip.origin, state]);
  // where you are, if the phone knows and it's in the city
  const { loc } = useLocation();
  useEffect(() => {
    if (state !== "ready") return;
    if (loc.status === "ok" && loc.lat != null) city.current?.setMe(loc.lat, loc.lon);
    else city.current?.setMe(null);
  }, [loc, state]);

  useEffect(() => {
    let cancelled = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    Promise.all([import("@/lib/city3d"), import("@/lib/city3d-scenes")])
      .then(([{ City3D }, { LANDMARKS }]) => {
        if (cancelled || !box.current) return;
        setLandmarks(LANDMARKS);
        city.current = new City3D(box.current, { mobile: innerWidth <= 800, reducedMotion: reduced, onPick: (l) => { setPick(l); if (l) setStop(null); }, onBorough: setBorough, onStop: (s) => { setStop(s); if (s) setPick(null); }, onReady: () => setState("ready") });
        if (process.env.NODE_ENV !== "production") (window as unknown as { __city?: City3D }).__city = city.current;
      })
      .catch(() => setState("error"));
    return () => {
      cancelled = true;
      city.current?.dispose();
      city.current = null;
    };
  }, []);

  const shownMin = time ?? nycNow(new Date(now)).min;
  const mine = useMemo(() => landmarks.filter((l) => l.borough === borough), [landmarks, borough]);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" style={{ background: "radial-gradient(circle at 50% 30%, #fffdf9, #edddcf)" }}>
      <div ref={box} className="absolute inset-0" />

      {state !== "ready" && (
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[22px] font-bold tracking-tight">{state === "error" ? "3D needs WebGL" : "Building clay NYC…"}</div>
            <div className="mt-1 text-[13px] text-muted">{state === "error" ? "This browser couldn't start 3D. PLAN and LIVE still work." : "Five boroughs and the places that make them."}</div>
          </div>
        </div>
      )}

      {/* top: the boroughs */}
      {state === "ready" && (
        <div className="absolute inset-x-0 top-3 z-10">
          {/* the same centred column as PLAN and LIVE, so a desktop window doesn't leave everything in the corner */}
          <div className="no-scrollbar mx-auto flex max-w-xl gap-1.5 overflow-x-auto px-3">
            <Chip on={!borough} onClick={() => city.current?.home(true)}>All NYC</Chip>
            {BOROUGHS.map((b) => (
              <Chip key={b.id} on={borough === b.id} onClick={() => city.current?.flyToBorough(b.id)}>
                {b.label}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {/* bottom: what you tapped, the borough's landmarks, the time of day */}
      {state === "ready" && (
        <div className="absolute inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-10 mx-auto max-w-xl space-y-2 px-3">
          {pick && <LandmarkCard l={pick} onClose={() => { setPick(null); if (borough) city.current?.flyToBorough(borough); }} />}
          {stop && !pick && <StopCard s={stop} n={planStops.findIndex((x) => x.uid === stop.uid) + 1} onClose={() => setStop(null)} />}
          {borough && !pick && !stop && mine.length > 0 && (
            <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {mine.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => city.current?.flyToLandmark(l.id)}
                  className="rise flex shrink-0 items-center gap-2 rounded-2xl bg-white/90 py-2 pr-3.5 pl-2.5 text-left shadow-[0_4px_16px_#4a2a141f] ring-1 ring-black/5 backdrop-blur"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#db6a41] text-[11px] font-black text-white">{i + 1}</span>
                  <span className="text-[13px] font-bold">{l.name}</span>
                </button>
              ))}
            </div>
          )}
          <div className={`flex items-center gap-2 rounded-2xl bg-white/85 p-1.5 shadow-[0_6px_24px_#4a2a1422] ring-1 ring-black/5 backdrop-blur ${pick || stop ? "hidden sm:flex" : ""}`}>
            <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
              {TIMES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={time === t.min}
                  onClick={() => {
                    setTime(t.min);
                    city.current?.setTime(t.min);
                  }}
                  className={`shrink-0 rounded-xl px-2.5 py-2 text-[12px] font-bold ${time === t.min ? "bg-ink text-white" : "text-ink hover:bg-[#fcea8b]"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="shrink-0 pr-2 text-right leading-tight">
              <div className="text-[13px] font-bold">{fmtMin(shownMin)}</div>
              <div className="text-[11px] text-muted">in NYC</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold shadow-[0_2px_8px_#4a2a1414] ring-1 ring-black/5 backdrop-blur ${on ? "bg-ink text-white" : "bg-white/85 text-ink"}`}
    >
      {children}
    </button>
  );
}

/** The landmark: why it matters, the interesting stuff, and the curated places within a short walk. */
function LandmarkCard({ l, onClose }: { l: Landmark; onClose: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const trip = useTrip();
  // places already in today's plan show as added, so a tap has a visible result
  const inDay = useMemo(() => new Set(trip.stops.map((s) => s.placeId)), [trip.stops]);
  const near = useMemo(
    () =>
      PLACES.filter((p) => !p.on && !p.collection && p.id !== l.id)
        .map((p) => ({ p, d: meters(p.lat, p.lon, l.lat, l.lon) }))
        .filter((x) => x.d > 70 && x.d < 900)
        .sort((a, b) => a.d - b.d)
        .slice(0, 4),
    [l],
  );
  const add = (p: Place) => {
    if (!getTrip().onboarded) {
      setTrip({ mode: "plan" });
      return;
    }
    setMsg(addToDay(p) ? `Added ${p.name} to your day` : `${p.name} doesn't fit today's hours`);
    setTimeout(() => setMsg(null), 2200);
  };
  return (
    <div className="rise relative max-h-[36vh] overflow-y-auto rounded-2xl bg-white/95 p-3.5 pr-10 shadow-[0_10px_30px_#4a2a1430] ring-1 ring-black/5 backdrop-blur">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-2.5 right-3 text-muted">
        ✕
      </button>
      <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">{BOROUGHS.find((b) => b.id === l.borough)?.label}</div>
      <div className="text-[17px] leading-tight font-bold">{l.name}</div>
      <p className="mt-1 text-[13px] text-muted">{l.blurb}</p>
      <ul className="mt-2.5 space-y-1.5">
        {l.tips.map((t) => (
          <li key={t} className="flex gap-2 text-[13px] leading-snug">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#db6a41]" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          // a planned day is rebuilt from here; otherwise setup opens with this as the start
          const t = getTrip();
          setTrip({ origin: { lat: l.lat, lon: l.lon, label: l.name }, mode: "plan" });
          if (t.onboarded && t.stops.length) regenerate(t.prefs, { message: `Starting from ${l.name}` });
        }}
        className="mt-3 rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-bold text-white"
      >
        Start my day here →
      </button>
      {near.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">A short walk away</div>
          <div className="mt-1.5 space-y-1">
            {near.map(({ p, d }) => (
              <div key={p.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold">{p.name}</div>
                  <div className="truncate text-[11px] text-muted">
                    {p.hood} · {Math.max(1, Math.round(d / 80))} min walk
                  </div>
                </div>
                {inDay.has(p.id) ? (
                  <span className="rise shrink-0 rounded-full bg-go px-2.5 py-1 text-[11px] font-bold text-white">✓ Added</span>
                ) : (
                  <button type="button" onClick={() => add(p)} className="shrink-0 rounded-full bg-[#fcea8b] px-2.5 py-1 text-[11px] font-bold text-ink active:scale-95">
                    + Add
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {msg && <div className="mt-2 rounded-xl bg-ink px-3 py-1.5 text-[12px] font-semibold text-white">{msg}</div>}
    </div>
  );
}

/** A stop of your planned day. */
function StopCard({ s, n, onClose }: { s: PlanStop; n: number; onClose: () => void }) {
  return (
    <div className="rise relative rounded-2xl bg-white/95 p-3.5 pr-10 shadow-[0_10px_30px_#4a2a1430] ring-1 ring-black/5 backdrop-blur">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-2.5 right-3 text-muted">
        ✕
      </button>
      <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">{n ? `Stop ${n}` : "Stop"} · {fmtMin(s.start)}</div>
      <div className="text-[17px] leading-tight font-bold">{s.name}</div>
      <div className="text-[12px] text-muted">{s.hood}</div>
      {s.blurb && <p className="mt-1 text-[13px] text-muted">{s.blurb}</p>}
      <button type="button" onClick={() => setTrip({ mode: "plan" })} className="mt-2.5 rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-bold text-white">
        Open in PLAN →
      </button>
    </div>
  );
}
