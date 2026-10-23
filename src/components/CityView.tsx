"use client";
import { useEffect, useRef, useState } from "react";
import type { City3D, Pick } from "@/lib/city3d";
import { useClock, useLiveTrains } from "@/lib/hooks";
import { directionLabel, routeById, stationById } from "@/lib/subway";
import { fmtMin, nycNow } from "@/lib/time";
import { Bullet } from "@/components/ui";
import { setTrip } from "@/lib/store";

/** The 3D tab: clay NYC with the live subway running on it. Three.js loads only when this tab opens. */
const TIMES: { label: string; min: number | null }[] = [
  { label: "Now", min: null },
  { label: "🌅 6 AM", min: 375 },
  { label: "☀️ Noon", min: 720 },
  { label: "🌇 Sunset", min: 1095 },
  { label: "🌙 Night", min: 1290 },
];
const PLACES = [
  { id: "all", label: "All NYC" },
  { id: "manhattan", label: "Manhattan" },
  { id: "brooklyn", label: "Brooklyn" },
  { id: "queens", label: "Queens" },
  { id: "bronx", label: "Bronx" },
  { id: "staten", label: "Staten Island" },
];

export default function CityView() {
  const box = useRef<HTMLDivElement>(null);
  const city = useRef<City3D | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [time, setTime] = useState<number | null>(null);
  const [pick, setPick] = useState<Pick>(null);
  const { trains } = useLiveTrains(true, 20_000);
  const now = useClock(15_000);

  useEffect(() => {
    let cancelled = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("@/lib/city3d")
      .then(({ City3D }) => {
        if (cancelled || !box.current) return;
        city.current = new City3D(box.current, { mobile: innerWidth <= 800, reducedMotion: reduced, onPick: setPick, onReady: () => setState("ready") });
      })
      .catch(() => setState("error"));
    return () => {
      cancelled = true;
      city.current?.dispose();
      city.current = null;
    };
  }, []);

  useEffect(() => {
    if (state === "ready") city.current?.setTrains(trains);
  }, [trains, state]);

  const nowSec = now / 1000;
  const shownMin = time ?? nycNow(new Date(now)).min;

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" style={{ background: "radial-gradient(circle at 50% 30%, #fffdf9, #edddcf)" }}>
      <div ref={box} className="absolute inset-0" />

      {state !== "ready" && (
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[22px] font-bold tracking-tight">{state === "error" ? "3D needs WebGL" : "Building clay NYC…"}</div>
            <div className="mt-1 text-[13px] text-muted">{state === "error" ? "This browser couldn't start 3D. PLAN and LIVE still work." : "Five boroughs, the bridges, and every train running right now."}</div>
          </div>
        </div>
      )}

      {/* top: where to look */}
      {state === "ready" && (
        <div className="no-scrollbar absolute inset-x-0 top-3 flex gap-1.5 overflow-x-auto px-3">
          {PLACES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => (p.id === "all" ? city.current?.home(true, true) : city.current?.flyToBorough(p.id))}
              className="shrink-0 rounded-full bg-white/85 px-3 py-1.5 text-[13px] font-semibold text-ink shadow-[0_2px_8px_#4a2a1414] ring-1 ring-black/5 backdrop-blur"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {/* bottom: time of day, live train count, and what you tapped */}
      {state === "ready" && (
        <div className="absolute inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] space-y-2">
          {pick && <PickCard pick={pick} nowSec={nowSec} onClose={() => setPick(null)} />}
          <div className="flex items-center gap-2 rounded-2xl bg-white/85 p-1.5 shadow-[0_6px_24px_#4a2a1422] ring-1 ring-black/5 backdrop-blur">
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
              <div className="text-[11px] text-muted">
                <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-go align-middle" />
                {trains.length} trains
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PickCard({ pick, nowSec, onClose }: { pick: NonNullable<Pick>; nowSec: number; onClose: () => void }) {
  const card = "rise relative rounded-2xl bg-white/95 p-3.5 pr-10 shadow-[0_10px_30px_#4a2a1430] ring-1 ring-black/5 backdrop-blur";
  const close = (
    <button type="button" onClick={onClose} aria-label="Close" className="absolute top-2.5 right-3 text-muted">
      ✕
    </button>
  );
  if (pick.kind === "train") {
    const t = pick.train;
    const r = routeById.get(t.route);
    const next = stationById.get(t.next);
    const mins = Math.max(0, Math.round((t.eta - nowSec) / 60));
    return (
      <div className={card}>
        {close}
        <div className="flex items-center gap-2.5">
          {r && <Bullet route={r.id} size={30} />}
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold">{directionLabel(t.route, t.dir)}</div>
            <div className="text-[13px] text-muted">
              {t.status === "at" ? `At ${next?.name ?? "a station"} now` : `Next: ${next?.name ?? "—"} · ${mins ? `${mins} min` : "arriving"}`}
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setTrip({ mode: "live" })} className="mt-2.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-bold text-white">
          Open in LIVE →
        </button>
      </div>
    );
  }
  if (pick.kind === "landmark") {
    return (
      <div className={card}>
        {close}
        <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">Landmark</div>
        <div className="text-[16px] font-bold">{pick.landmark.name}</div>
        <p className="mt-0.5 text-[13px] text-muted">{pick.landmark.blurb}</p>
      </div>
    );
  }
  return null;
}
