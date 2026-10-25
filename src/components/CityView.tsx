"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { City3D, Landmark, PlanStop } from "@/lib/city3d";
import { hoursLabel, isNew, isTrending, placeById } from "@/lib/engine";
import { MOODS, PLACES, type Mood, type Place } from "@/data/places";
import { meters, walkMin } from "@/lib/subway";
import { getTrip, setTrip, useTrip } from "@/lib/store";
import { addToDay, startDayFrom } from "@/lib/actions";
import { fmtMin, nycNow } from "@/lib/time";
import { useClock, useLocation, useWeather } from "@/lib/hooks";
import { THEMES, themeFor, weatherFor, type Theme, type Weather } from "@/lib/city3d-season";
import { BottomSheet, type Snap } from "@/components/BottomSheet";
import { HotBadge, NewBadge, PlaceArt, ScreenCredits, priceLabel } from "@/components/ui";
import { NearbyCam } from "@/components/LiveCam";

/**
 * The 3D tab: clay NYC. Pick a borough, see its places, tap one for why it matters, the tips, and what's around it
 * to eat, see and buy — each a tap from today's plan. The panel is a map-style sheet: peek, half, full.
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
const boroughLabel = (id: string | null) => BOROUGHS.find((b) => b.id === id)?.label ?? "";

export default function CityView() {
  const box = useRef<HTMLDivElement>(null);
  const city = useRef<City3D | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [time, setTime] = useState<number | null>(null);
  const [borough, setBorough] = useState<string | null>(null);
  const [pick, setPick] = useState<Landmark | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [stop, setStop] = useState<PlanStop | null>(null);
  const [placeOpen, setPlaceOpen] = useState<Place | null>(null); // a place from "Around here", opened under its landmark
  const [snap, setSnap] = useState<Snap>("peek");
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

  // the city's calendar and weather: the holiday theme comes from the NYC date, the look from the live forecast;
  // ?holiday=christmas or ?weather=snow previews either
  const weather = useWeather();
  useEffect(() => {
    if (state !== "ready") return;
    const q = new URLSearchParams(location.search).get("weather") as Weather | null;
    city.current?.setWeather(q && ["clear", "cloudy", "rain", "snow"].includes(q) ? q : weatherFor(weather?.now?.short));
  }, [weather, state]);

  useEffect(() => {
    let cancelled = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = new URLSearchParams(location.search).get("holiday") as Theme | null;
    const theme: Theme = q && THEMES.includes(q) ? q : themeFor(nycNow().date);
    Promise.all([import("@/lib/city3d"), import("@/lib/city3d-scenes")])
      .then(([{ City3D }, { LANDMARKS }]) => {
        if (cancelled || !box.current) return;
        setLandmarks(LANDMARKS);
        city.current = new City3D(box.current, {
          mobile: innerWidth <= 800,
          reducedMotion: reduced,
          theme,
          onPick: (l) => {
            setPick(l);
            setPlaceOpen(null);
            if (l) {
              setStop(null);
              setSnap("half");
            }
          },
          onBorough: (b) => {
            setBorough(b);
            setSnap((s) => (b ? (s === "peek" ? "half" : s) : "peek"));
          },
          onStop: (s) => {
            setStop(s);
            if (s) {
              setPick(null);
              setSnap("half");
            }
          },
          onReady: () => setState("ready"),
        });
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
  const closePick = () => {
    setPick(null);
    setPlaceOpen(null);
    city.current?.unpick();
  };
  const openPlace = (p: Place) => {
    setPlaceOpen(p);
    setSnap("full"); // the card is a full read: art, tip, hours, camera — give it the whole screen
  };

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

      {/* the sheet: the city, a borough's places, or one place and what's around it */}
      {state === "ready" && (
        <BottomSheet tone="light" snap={snap} onSnap={setSnap} resetKey={placeOpen ? `p:${placeOpen.id}` : pick ? `l:${pick.id}` : stop ? `s:${stop.uid}` : `b:${borough ?? "all"}`}>
          <div className="pb-2">
            <div className="mb-3 flex items-center gap-1 rounded-2xl bg-[#f4ece2] p-1">
              <div className="no-scrollbar flex min-w-0 flex-1 gap-0.5 overflow-x-auto">
                {TIMES.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    aria-pressed={time === t.min}
                    onClick={() => {
                      setTime(t.min);
                      city.current?.setTime(t.min);
                    }}
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[12px] font-bold ${time === t.min ? "bg-ink text-white" : "text-ink hover:bg-[#fcea8b]"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="shrink-0 pr-2 text-right leading-tight">
                <div className="text-[13px] font-bold">{fmtMin(shownMin)}</div>
                <div className="text-[10px] text-muted">in NYC</div>
              </div>
            </div>
            {pick && placeOpen ? (
              <PlaceDetail p={placeOpen} from={pick} onBack={() => setPlaceOpen(null)} />
            ) : pick ? (
              <LandmarkDetail l={pick} onClose={closePick} onOpen={openPlace} />
            ) : stop ? (
              <StopCard s={stop} n={planStops.findIndex((x) => x.uid === stop.uid) + 1} onClose={() => setStop(null)} />
            ) : borough ? (
              <BoroughList borough={borough} list={mine} onPick={(id) => city.current?.flyToLandmark(id)} onAll={() => city.current?.home(true)} />
            ) : (
              <CityList landmarks={landmarks} onBorough={(id) => city.current?.flyToBorough(id)} />
            )}
          </div>
        </BottomSheet>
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

/** All of clay NYC: the five boroughs and how many places each holds. */
function CityList({ landmarks, onBorough }: { landmarks: Landmark[]; onBorough: (id: string) => void }) {
  return (
    <div>
      <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">Clay NYC</div>
      <div className="text-[20px] leading-tight font-bold">{landmarks.length} places, five boroughs</div>
      <p className="mt-1 text-[13px] text-muted">Pick a borough, then a place: what it is, the tips, and what to eat, see and buy around it. Drag or pinch the islands; three fingers to pan.</p>
      <div className="mt-3 space-y-1.5">
        {BOROUGHS.map((b) => {
          const n = landmarks.filter((l) => l.borough === b.id).length;
          return (
            <button key={b.id} type="button" onClick={() => onBorough(b.id)} className="flex w-full items-center gap-3 rounded-2xl bg-[#f4ece2] px-3.5 py-2.5 text-left ring-1 ring-black/5 active:scale-[0.99]">
              <span className="text-[15px] font-bold">{b.label}</span>
              <span className="ml-auto text-[12px] text-muted">{n} places ›</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One borough's places, numbered as they are on the islands. */
function BoroughList({ borough, list, onPick, onAll }: { borough: string; list: Landmark[]; onPick: (id: string) => void; onAll: () => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">Borough</div>
          <div className="text-[20px] leading-tight font-bold">{boroughLabel(borough)}</div>
        </div>
        <button type="button" onClick={onAll} className="text-[12px] font-semibold text-muted">
          ← All NYC
        </button>
      </div>
      <div className="mt-3 space-y-1.5">
        {list.map((l, i) => (
          <button key={l.id} type="button" onClick={() => onPick(l.id)} className="flex w-full items-center gap-3 rounded-2xl bg-[#f4ece2] px-3 py-2.5 text-left ring-1 ring-black/5 active:scale-[0.99]">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#db6a41] text-[12px] font-black text-white">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-bold">{l.name}</span>
              <span className="block truncate text-[12px] text-muted">{l.blurb}</span>
            </span>
            <span className="text-muted">›</span>
          </button>
        ))}
      </div>
    </div>
  );
}

type Group = "eat" | "see" | "shop";
const GROUPS: { id: Group; label: string }[] = [
  { id: "eat", label: "🍜 Eat & drink" },
  { id: "see", label: "🎨 See & do" },
  { id: "shop", label: "🛍 Shop" },
];
const groupOf = (p: Place): Group => (p.moods.includes("shopping") ? "shop" : p.moods.some((m) => m === "food" || m === "coffee" || m === "night") ? "eat" : "see");
const moodEmoji = (m: Mood) => MOODS.find((x) => x.id === m)?.emoji ?? "📍";

/** The place: why it matters, the tips, and what's around it to eat, see and buy — each a tap from today's plan. */
function LandmarkDetail({ l, onClose, onOpen }: { l: Landmark; onClose: () => void; onOpen: (p: Place) => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const trip = useTrip();
  // places already in today's plan show as added, so a tap has a visible result
  const inDay = useMemo(() => new Set(trip.stops.map((s) => s.placeId)), [trip.stops]);
  // dated places (a summer ride, a Sunday market) show only while they're on
  const today = nycNow(new Date()).date;
  const candidates = useMemo(() => PLACES.filter((p) => !p.collection && p.id !== l.id && (!p.on || (p.on.from <= today && today <= p.on.to))), [l, today]);
  const near = useMemo(
    () =>
      candidates
        .map((p) => ({ p, d: meters(p.lat, p.lon, l.lat, l.lon) }))
        .filter((x) => x.d < (all ? 2000 : 1200))
        .sort((a, b) => a.d - b.d)
        .slice(0, all ? 40 : 12),
    [candidates, l, all],
  );
  const farther = useMemo(() => candidates.filter((p) => meters(p.lat, p.lon, l.lat, l.lon) < 2000).length, [candidates, l]);
  const add = (p: Place) => {
    if (!getTrip().onboarded) {
      setTrip({ mode: "plan" });
      return;
    }
    setMsg(addToDay(p) ? `Added ${p.name} to your day` : `${p.name} doesn't fit today's hours`);
    setTimeout(() => setMsg(null), 2200);
  };
  return (
    <div className="relative pr-8">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-0 right-0 grid h-7 w-7 place-items-center rounded-full bg-[#f4ece2] text-muted">
        ✕
      </button>
      <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">{boroughLabel(l.borough)}</div>
      <div className="text-[20px] leading-tight font-bold">{l.name}</div>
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
          startDayFrom({ lat: l.lat, lon: l.lon, label: l.name });
        }}
        className="mt-3 rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-bold text-white"
      >
        Start my day here →
      </button>
      {msg && <div className="mt-2 rounded-xl bg-ink px-3 py-1.5 text-[12px] font-semibold text-white">{msg}</div>}

      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <div className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">Around here</div>
          <div className="text-[11px] text-muted">{near.length ? `${near.length} within a ${all ? "25" : "15"}-minute walk` : ""}</div>
        </div>
        {near.length === 0 ? (
          <p className="mt-1.5 text-[13px] text-muted">Nothing curated within a short walk yet; the tips above are the way in.</p>
        ) : (
          GROUPS.map((g) => {
            const rows = near.filter((x) => groupOf(x.p) === g.id);
            if (!rows.length) return null;
            return (
              <div key={g.id} className="mt-2.5">
                <div className="mb-1 text-[12px] font-bold">{g.label}</div>
                <div className="space-y-1">
                  {rows.map(({ p, d }) => (
                    <div key={p.id} className="flex items-center gap-2 rounded-xl bg-[#f4ece2] px-2.5 py-1.5">
                      <button type="button" onClick={() => onOpen(p)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <PlaceArt id={p.id} name={p.name} art={p.art} className="h-9 w-12 shrink-0 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className="min-w-0 truncate text-[13px] font-semibold">{p.name}</span>
                            <span className="shrink-0 text-[11px] text-muted">{Math.max(1, Math.round(d / 80))} min</span>
                          </div>
                          <div className="truncate text-[11px] text-muted">{p.blurb || p.hood}</div>
                        </div>
                      </button>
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
            );
          })
        )}
        {!all && farther > near.length && (
          <button type="button" onClick={() => setAll(true)} className="mt-2.5 text-[12px] font-semibold text-[#b8561b]">
            Show all {farther} within a 25-minute walk ↓
          </button>
        )}
      </div>
    </div>
  );
}

/** One place from "Around here", the way PLAN shows it: the art, what it is, the tip, hours, a live camera, and a tap into your day. */
function PlaceDetail({ p, from, onBack }: { p: Place; from: Landmark; onBack: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const trip = useTrip();
  const added = trip.stops.some((s) => s.placeId === p.id);
  const now = nycNow(new Date());
  const walk = walkMin(meters(p.lat, p.lon, from.lat, from.lon));
  const add = () => {
    if (!getTrip().onboarded) {
      setTrip({ mode: "plan" });
      return;
    }
    setMsg(addToDay(p) ? `Added ${p.name} to your day` : `${p.name} doesn't fit today's hours`);
    setTimeout(() => setMsg(null), 2200);
  };
  return (
    <div>
      <button type="button" onClick={onBack} className="text-[12px] font-semibold text-muted">
        ← {from.name}
      </button>
      <PlaceArt id={p.id} name={p.name} art={p.art} className="mt-2 block aspect-[16/7] w-full rounded-2xl" />
      <div className="mt-3 text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">{p.hood}</div>
      <div className="text-[20px] leading-tight font-bold">
        {p.name}
        {isNew(p) && <NewBadge />}
        {isTrending(p) && <HotBadge />}
      </div>
      <div className="mt-1 text-[13px] text-muted">
        {walk} min walk from {from.name} · {priceLabel(p.price)} · {p.moods.slice(0, 3).map(moodEmoji).join(" ")}
        <span className="block">🕐 {hoursLabel(p, now.dow, now.date)}</span>
      </div>
      <p className="mt-2 text-[14px] leading-snug">{p.blurb}</p>
      {p.tip && (
        <div className="mt-2 rounded-xl bg-[#fcea8b]/50 px-3 py-2 text-[13px] leading-snug">
          <span className="font-bold">Local tip · </span>
          {p.tip}
        </div>
      )}
      {p.screen && (
        <div className="mt-2">
          <ScreenCredits screen={p.screen} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {added ? (
          <span className="rise rounded-full bg-go px-3.5 py-1.5 text-[12px] font-bold text-white">✓ In your day</span>
        ) : (
          <button type="button" onClick={add} className="rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-bold text-white active:scale-95">
            + Add to my day
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            startDayFrom({ lat: p.lat, lon: p.lon, label: p.name });
          }}
          className="rounded-full bg-[#f4ece2] px-3.5 py-1.5 text-[12px] font-bold text-ink ring-1 ring-black/5"
        >
          Start my day here →
        </button>
      </div>
      {msg && <div className="mt-2 rounded-xl bg-ink px-3 py-1.5 text-[12px] font-semibold text-white">{msg}</div>}
      <div className="mt-3">
        <NearbyCam lat={p.lat} lon={p.lon} maxM={300} />
      </div>
    </div>
  );
}

/** A stop of your planned day. */
function StopCard({ s, n, onClose }: { s: PlanStop; n: number; onClose: () => void }) {
  return (
    <div className="relative pr-8">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-0 right-0 grid h-7 w-7 place-items-center rounded-full bg-[#f4ece2] text-muted">
        ✕
      </button>
      <div className="text-[11px] font-bold tracking-[0.14em] text-[#b8561b] uppercase">{n ? `Stop ${n}` : "Stop"} · {fmtMin(s.start)}</div>
      <div className="text-[20px] leading-tight font-bold">{s.name}</div>
      <div className="text-[12px] text-muted">{s.hood}</div>
      {s.blurb && <p className="mt-1 text-[13px] text-muted">{s.blurb}</p>}
      <button type="button" onClick={() => setTrip({ mode: "plan" })} className="mt-2.5 rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-bold text-white">
        Open in PLAN →
      </button>
    </div>
  );
}
