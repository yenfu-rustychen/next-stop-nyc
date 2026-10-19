"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { BottomSheet, type Snap } from "@/components/BottomSheet";
import { legsRouteLines, stationPt, tripRouteLines } from "@/lib/routeLines";
import type { MapHandle, RouteLine } from "@/components/MapView";
import { MOODS, type CollectionId, type Mood, type Place } from "@/data/places";
import { CollectionSheet, SeasonCard } from "@/components/Season";
import { TrendingCard, TrendingSheet } from "@/components/Trending";
import { styleLine, hoursLabel, isNew, isOpen, isTrending, isTemporarilyClosed, nearStation, oneMoreStop, placeById, stopsRidden, suggest, travel, type Mindset, type Suggestion, type Where } from "@/lib/engine";
import { commitLive, currentStop, isToday, markDone, nextCommitment, nextStopAfter, splitByNow, wrapUpReady } from "@/lib/actions";
import { arrivalsAt, requestLocation, useClock, useLiveTrains, useWeather, type LiveTrain } from "@/lib/hooks";
import { getTrip, setTrip, useTrip } from "@/lib/store";
import { useOfflineStatus } from "@/lib/offline";
import { eventArt, eventPlace, eventsNear, useEvents } from "@/lib/events";
import { LINE_CHIPS, directionLabel, legStations, nearestStations, routeLabel, stationById, type Leg } from "@/lib/subway";
import { fmtDate, fmtDur, fmtMin, nycNow, sunsetMin } from "@/lib/time";
import { AlertCard, Bullet, Chip, HotBadge, NewBadge, PlaceArt, ScreenCredits, priceLabel, stationName } from "@/components/ui";
import { PLACES } from "@/data/places";
import { RideSheet } from "@/components/RideSheet";
import { LiveCam, NearbyCam } from "@/components/LiveCam";
import { useCams } from "@/lib/cams";
import { askNotifyPermission, nextTrainAt, rideLegs, startRide } from "@/lib/ride";
import { alertsFor, useAlerts, worstByRoute } from "@/lib/alertsClient";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

type Sheet =
  | { kind: "home" }
  | { kind: "results"; list: Suggestion[]; idx: number; rebuild: boolean; label: string }
  | { kind: "going"; sug: Suggestion }
  | { kind: "train"; id: string }
  | { kind: "station"; id: string }
  | { kind: "alerts" }
  | { kind: "cam"; id: string }
  | { kind: "onemore" };

const LIVE_MOODS: { id: string; label: string; moods?: Mood[]; free?: boolean }[] = [
  { id: "eat", label: "🍜 Eat", moods: ["food"] },
  { id: "coffee", label: "☕ Coffee", moods: ["coffee"] },
  { id: "art", label: "🎨 Art", moods: ["art"] },
  { id: "outside", label: "🌳 Outside", moods: ["outdoors", "photo"] },
  { id: "shop", label: "🛍 Shop", moods: ["shopping"] },
  { id: "explore", label: "🗝 Explore", moods: ["hidden", "weird", "architecture"] },
  { id: "film", label: "🎬 Film & TV", moods: ["film"] },
  { id: "free", label: "🆓 Free", free: true },
];

const MIND: { id: Mindset; label: string }[] = [
  { id: "tired", label: "😮‍💨 I'm tired" },
  { id: "hungry", label: "🍜 I'm hungry" },
  { id: "indoors", label: "🏠 Something indoors" },
  { id: "closer", label: "📍 Something closer" },
  { id: "weird", label: "🌀 Something weird" },
  { id: "surprise", label: "🎲 Surprise me" },
];

const SUNSET_SPOTS = ["gantry", "pier1", "little-island", "sunset-park", "domino", "ferry"];

export function LiveView() {
  const trip = useTrip();
  const riding = !!trip.ride;
  const { trains, error } = useLiveTrains(true, riding ? 10_000 : 20_000);
  const weather = useWeather();
  const { alerts } = useAlerts();
  const worst = worstByRoute(alerts);
  const nowMs = useClock(riding ? 5_000 : 15_000);
  const now = nycNow(new Date(nowMs));
  const nowSec = Math.floor(nowMs / 1000);

  const [geo, setGeo] = useState<Where | null>(null);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const [focusRoute, setFocusRoute] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>({ kind: "home" });
  const [mystery, setMystery] = useState(false);
  const [snap, setSnap] = useState<Snap>("half");
  const [infoOpen, setInfoOpen] = useState(false);
  const [linesOpen, setLinesOpen] = useState(false);
  const [showCams, setShowCams] = useState(false);
  const allCams = useCams();

  useEffect(() => {
    requestLocation().then((g) => {
      if (g?.inNYC) setGeo({ lat: g.lat, lon: g.lon, label: "You" });
      else setGeoNote(g ? "You're outside NYC — previewing from your plan's location." : null);
    });
  }, []);

  // Where am I? Real location, else the last place in today's plan, else the trip's start.
  const origin: Where = useMemo(() => {
    if (geo) return geo;
    const { past } = splitByNow(trip);
    const last = past[past.length - 1];
    if (last) {
      const p = placeById.get(last.placeId)!;
      return { lat: p.lat, lon: p.lon, label: p.name };
    }
    return trip.origin;
  }, [geo, trip]);

  const commitment = nextCommitment(trip);
  const freeMin = commitment ? commitment.stop.start - now.min : Math.max(90, (isToday(trip) ? trip.end : 24 * 60) - now.min);
  const raining = !!weather?.rainAt && new Date(weather.rainAt).getTime() - nowMs < 2 * 3600_000;
  const sunset = sunsetMin(now.date);
  const toSunset = sunset - now.min;

  const homeStation = nearestStations(origin.lat, origin.lon, 1)[0]?.s;
  const board = homeStation ? arrivalsAt(trains, homeStation.id, nowSec) : [];

  const ask = (label: string, opts: { moods?: Mood[]; free?: boolean; mindset?: Mindset; rebuild?: boolean }) => {
    const list = suggest({
      origin,
      now: now.min,
      dow: now.dow,
      available: Math.max(45, freeMin),
      prefs: trip.prefs,
      raining,
      anchor: commitment ? { place: commitment.place, start: commitment.stop.start } : null,
      exclude: trip.stops.map((s) => s.placeId),
      moods: opts.moods,
      freeOnly: opts.free,
      mindset: opts.mindset,
    });
    setSheet({ kind: "results", list, idx: 0, rebuild: !!opts.rebuild, label });
    setSnap("half");
  };

  const ride = trip.ride;
  const rideStop = ride?.to ? stationById.get(ride.to) : null;
  const seriousAlerts = alerts.filter((a) => a.severity !== "info");

  // The trip on screen right now: a suggestion, the trip you just started, or your ride
  const activeSug = !ride && sheet.kind === "results" ? sheet.list[sheet.idx] : !ride && sheet.kind === "going" ? sheet.sug : null;
  const hideDest = mystery && sheet.kind === "results";
  const routeLines = useMemo<RouteLine[]>(() => {
    if (ride) return rideLines(ride);
    if (activeSug && !hideDest) return tripLines(origin, activeSug);
    return [];
  }, [ride, activeSug, origin, hideDest]);
  const routePts = useMemo(() => routeLines.flatMap((l) => l.pts), [routeLines]);
  // While a trip is on screen, show only its lines and stations
  const tripFocus = useMemo(() => {
    const legs = ride
      ? [{ route: ride.route, dir: ride.dir, from: ride.from, to: ride.to }, ...ride.legs].filter((l): l is { route: string; dir: "N" | "S"; from: string; to: string } => !!l.to)
      : activeSug && !hideDest
        ? activeSug.trip.legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride")
        : [];
    if (!legs.length) return null;
    return { routes: [...new Set(legs.map((l) => l.route))], stations: legs.flatMap((l) => legStations(l.route, l.dir, l.from, l.to)) };
  }, [ride, activeSug, hideDest]);

  const destPin = activeSug && !hideDest ? [{ id: "dest", lat: activeSug.place.lat, lon: activeSug.place.lon, label: "★", tone: "place" as const, title: activeSug.place.name }] : [];
  const commitPin = commitment ? [{ id: "commit", lat: commitment.place.lat, lon: commitment.place.lon, label: "🔒", tone: "stop" as const, title: `${fmtMin(commitment.stop.start)} · ${commitment.place.name}` }] : [];
  const ridePins = rideStop ? [{ id: "ride-to", lat: rideStop.lat, lon: rideStop.lon, label: "⬇", tone: "next" as const, title: `Get off: ${rideStop.name}` }] : [];
  const pins = useMemo(() => [...commitPin, ...(ride ? ridePins : destPin)], [commitPin.length, ride, rideStop?.id, activeSug?.place.id, hideDest]); // eslint-disable-line react-hooks/exhaustive-deps

  const mapRef = useRef<MapHandle>(null);
  const [sheetPx, setSheetPx] = useState(320);
  const [follow, setFollow] = useState(true);
  const fitPts = useMemo<[number, number][]>(() => (routePts.length ? routePts : [[origin.lat, origin.lon]]), [routePts, origin.lat, origin.lon]);
  const fitKey = ride ? `ride:${ride.trainId}:${ride.to}` : activeSug ? `sug:${activeSug.place.id}:${sheet.kind}:${hideDest}` : `me:${origin.lat.toFixed(3)},${origin.lon.toFixed(3)}`;

  const open = (next: Sheet) => {
    setSheet(next);
    setSnap("half");
  };

  // "Done here" (from PLAN, LIVE or a ride) asks LIVE to offer One More Stop
  useEffect(() => {
    if (trip.prompt !== "onemore" || ride) return;
    const t = setTimeout(() => {
      setTrip({ prompt: null });
      setSheet({ kind: "onemore" });
      setSnap("half");
    }, 0);
    return () => clearTimeout(t);
  }, [trip.prompt, ride]);

  // End of the day: offer "Your NYC Day" once — pop the sheet up to show the wrap-up card
  const wrapUp = wrapUpReady(trip, now.min);
  useEffect(() => {
    if (!wrapUp || ride || trip.recapOffered === trip.date) return;
    const t = setTimeout(() => {
      setTrip({ recapOffered: trip.date });
      setSheet({ kind: "home" });
      setSnap("half");
    }, 0);
    return () => clearTimeout(t);
  }, [wrapUp, ride, trip.recapOffered, trip.date]);

  const offline = useOfflineStatus();
  const [season, setSeason] = useState<CollectionId | null>(null);
  const [trendOpen, setTrendOpen] = useState(false);
  const liveEvents = useEvents(now.date);
  const seasonEvents = useMemo(() => liveEvents.filter((e) => e.halloween).map(eventPlace), [liveEvents]);
  const takeMeTo = (place: Place, label: string) => {
    const t = travel(origin, place);
    const arrive = now.min + t.min;
    setSheet({ kind: "results", list: [{ place, trip: t, arrive, leave: arrive + place.mins }], idx: 0, rebuild: false, label });
    setSnap("half");
  };
  const here = currentStop(trip);

  return (
    <div className="relative flex-1 overflow-hidden">
      <div className="absolute inset-0">
        <MapView
          handle={mapRef}
          dark
          trains={trains}
          focusRoute={ride ? ride.route : focusRoute}
          highlightTrain={ride?.trainId}
          followTrain={!!ride && follow}
          cams={showCams ? allCams : undefined}
          onCam={(id) => open({ kind: "cam", id })}
          me={origin}
          pins={pins}
          routeLines={routeLines}
          onlyRoutes={tripFocus?.routes}
          onlyStations={tripFocus?.stations}
          fit={fitPts}
          fitKey={fitKey}
          padTop={TOP_PX}
          padBottom={sheetPx}
          onInteract={() => {
            setFollow(false);
            setSnap("peek");
            setInfoOpen(false);
          }}
          onTrain={(t) => open({ kind: "train", id: t.id })}
          onStation={(id) => open({ kind: "station", id })}
        />
      </div>

      {/* Info pill: time · weather · free time · alerts — tap for details */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] px-3 pt-2.5">
        <div className="pointer-events-auto mx-auto max-w-xl">
          <button
            type="button"
            onClick={() => setInfoOpen(!infoOpen)}
            className="flex w-full items-center gap-2.5 rounded-full bg-night/90 px-3.5 py-2 text-[13px] text-white ring-1 ring-night-line backdrop-blur"
            aria-expanded={infoOpen}
          >
            <span className="font-bold tabular-nums">{fmtMin(now.min)}</span>
            {weather?.now && (
              <span className="text-white/75">
                {wxIcon(weather.now.short, weather.now.isDay)} {weather.now.temp}°{raining ? " ☔" : toSunset > 0 && toSunset <= 100 ? " 🌇" : ""}
              </span>
            )}
            {commitment && <span className="truncate font-semibold text-go">🔒 {fmtDur(freeMin)} free</span>}
            <span className="ml-auto flex shrink-0 items-center gap-2">
              {seriousAlerts.length > 0 && <span className="rounded-full bg-warn px-1.5 py-px text-[11px] font-bold">⚠ {seriousAlerts.length}</span>}
              <span className="text-[10px] text-white/50">{infoOpen ? "▲" : "▼"}</span>
            </span>
          </button>
          {infoOpen && (
            <div className="rise mt-1.5 space-y-1.5 rounded-2xl bg-night/95 px-3.5 py-2.5 text-[13px] text-white ring-1 ring-night-line backdrop-blur">
              <div className="flex justify-between gap-2 text-white/75">
                <span>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][now.dow]} · {weather?.now?.short.split(" then")[0] ?? "…"}</span>
                <span>{error ? "⚠ trains offline" : `🚇 ${trains.length} live`}</span>
              </div>
              <ContextLine raining={raining} rainAt={weather?.rainAt ?? null} toSunset={toSunset} origin={origin} nowMs={nowMs} />
              {commitment && (
                <div className="truncate">
                  🔒 Next must-do: {commitment.place.name} at {fmtMin(commitment.stop.start)}
                </div>
              )}
              {seriousAlerts.length > 0 && (
                <button type="button" onClick={() => open({ kind: "alerts" })} className="block text-left text-[#ffb46b]">
                  ⚠ {seriousAlerts.length} service change{seriousAlerts.length > 1 ? "s" : ""} — routes already avoid them. See all →
                </button>
              )}
              {offline && (
                <div className="text-[12px] text-white/60">
                  {offline.state === "saving" ? "📦 Saving today's map for no-signal…" : "📦 Today's map and stops are saved for no signal"}
                </div>
              )}
              {geoNote && <div className="text-[11px] text-white/50">{geoNote}</div>}
            </div>
          )}
          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setLinesOpen(!linesOpen)}
              className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold ${linesOpen ? "bg-white text-black" : "bg-night/90 text-white ring-1 ring-night-line"}`}
              aria-expanded={linesOpen}
            >
              🚇 Lines {focusRoute && !linesOpen ? <Bullet route={focusRoute} size={18} /> : null}
            </button>
            {focusRoute && !linesOpen && (
              <button type="button" onClick={() => setFocusRoute(null)} className="h-8 shrink-0 rounded-full bg-night/90 px-3 text-[12px] font-bold text-white ring-1 ring-night-line">
                ✕ All lines
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCams(!showCams)}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-bold ${showCams ? "bg-[#e5382d] text-white" : "bg-night/90 text-white ring-1 ring-night-line"}`}
              aria-pressed={showCams}
            >
              📹 Cams
            </button>
          </div>
          {linesOpen && (
            <div className="no-scrollbar rise mt-2 flex gap-1.5 overflow-x-auto rounded-2xl bg-night/90 p-2 ring-1 ring-night-line">
              {LINE_CHIPS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setFocusRoute(focusRoute === r.id ? null : r.id);
                    setLinesOpen(false);
                  }}
                  className={`shrink-0 rounded-full p-0.5 ${focusRoute === r.id ? "ring-2 ring-white" : ""}`}
                  aria-pressed={focusRoute === r.id}
                >
                  <Bullet route={r.id} size={28} flag={worst.get(r.id)} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Map buttons, riding just above the sheet */}
      {snap !== "full" && (
        <div className="absolute right-3 z-[1000] flex flex-col gap-2 transition-[bottom] duration-300" style={{ bottom: sheetPx + 12 }}>
          {routePts.length > 1 && (
            <MapButton label="Show my route" onClick={() => mapRef.current?.frame(routePts)}>
              ⤢
            </MapButton>
          )}
          <MapButton
            label={ride ? "Follow my train" : "Center on me"}
            onClick={() => {
              setFollow(true);
              if (!ride) mapRef.current?.frame([[origin.lat, origin.lon]]);
            }}
          >
            ◎
          </MapButton>
          <MapButton label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
            ＋
          </MapButton>
          <MapButton label="Zoom out" onClick={() => mapRef.current?.zoomOut()}>
            －
          </MapButton>
        </div>
      )}

      {trendOpen && (
        <TrendingSheet
          dark
          date={now.date}
          onClose={() => setTrendOpen(false)}
          action={{
            label: (p) => (isOpen(p, now.dow, now.min, now.min + 30) ? "Take me there" : `Today: ${hoursLabel(p, now.dow)}`),
            enabled: (p) => isOpen(p, now.dow, now.min, now.min + 30),
            run: (p) => {
              setTrendOpen(false);
              takeMeTo(p, "Trending now");
            },
          }}
        />
      )}
      {season && (
        <CollectionSheet
          id={season}
          dark
          extra={season === "halloween" ? seasonEvents : []}
          onClose={() => setSeason(null)}
          action={{
            label: (_p, next) => (next === now.date ? "Take me there" : `On ${fmtDate(next)}`),
            enabled: (_p, next) => next === now.date,
            run: (p) => {
              setSeason(null);
              takeMeTo(p, "In season");
            },
          }}
        />
      )}
      <BottomSheet snap={snap} onSnap={setSnap} onHeight={setSheetPx} resetKey={ride ? "ride" : `${sheet.kind}:${"idx" in sheet ? sheet.idx : ""}:${"id" in sheet ? sheet.id : ""}`}>
            {ride && <RideSheet ride={ride} trains={trains} nowSec={nowSec} />}
            {!ride && sheet.kind === "alerts" && <AlertsSheet focus={focusRoute} onBack={() => setSheet({ kind: "home" })} />}
            {!ride && sheet.kind === "onemore" && (
              <OneMoreSheet
                nowMin={now.min}
                dow={now.dow}
                raining={raining}
                onBack={() => setSheet({ kind: "home" })}
                onPick={(list, idx) => setSheet({ kind: "results", list, idx, rebuild: false, label: "One more stop" })}
              />
            )}
            {!ride && sheet.kind === "cam" && (
              <CamSheet
                cam={allCams.find((c) => c.id === sheet.id)}
                onBack={() => setSheet({ kind: "home" })}
                onPlace={(place) => {
                  const t = travel(origin, place);
                  const arrive = now.min + t.min;
                  setSheet({ kind: "results", list: [{ place, trip: t, arrive, leave: arrive + place.mins }], idx: 0, rebuild: false, label: "Take me there" });
                }}
              />
            )}
            {!ride && sheet.kind === "home" && (
              <Home
                here={here}
                onDone={(uid) => markDone(uid)}
                origin={origin}
                onPlace={(place) => takeMeTo(place, "Scene spot")}
                onEvent={(place) => takeMeTo(place, "Happening now")}
                onSeason={setSeason}
                onTrending={() => setTrendOpen(true)}
                board={board}
                station={homeStation?.id}
                hasPlan={isToday(trip) && trip.stops.length > 0}
                wrapUp={wrapUp}
                mystery={mystery}
                setMystery={setMystery}
                onAsk={ask}
                onStation={(id) => open({ kind: "station", id })}
              />
            )}
            {!ride && sheet.kind === "results" && (
              <Results
                sheet={sheet}
                mystery={mystery}
                trains={trains}
                nowSec={nowSec}
                commitment={commitment}
                onBack={() => setSheet({ kind: "home" })}
                onNext={() => setSheet({ ...sheet, idx: (sheet.idx + 1) % Math.max(1, sheet.list.length) })}
                onGo={(sug) => {
                  commitLive(sug, origin, sheet.rebuild);
                  setSheet({ kind: "going", sug });
                }}
              />
            )}
            {!ride && sheet.kind === "going" && <Going sug={sheet.sug} mystery={mystery} trains={trains} nowSec={nowSec} onDone={() => setSheet({ kind: "home" })} />}
            {!ride && sheet.kind === "train" && (
              <TrainSheet
                train={trains.find((t) => t.id === sheet.id)}
                nowSec={nowSec}
                onBack={() => setSheet({ kind: "home" })}
                onStation={(id) => open({ kind: "station", id })}
              />
            )}
            {!ride && sheet.kind === "station" && (
              <StationSheet
                id={sheet.id}
                trains={trains}
                nowSec={nowSec}
                onBack={() => setSheet({ kind: "home" })}
                onGo={(place) => {
                  const t = travel(origin, place);
                  const arrive = now.min + t.min;
                  setSheet({ kind: "results", list: [{ place, trip: t, arrive, leave: arrive + place.mins }], idx: 0, rebuild: false, label: "Take me there" });
                }}
              />
            )}
      </BottomSheet>
    </div>
  );
}

const TOP_PX = 104;

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid h-11 w-11 place-items-center rounded-full bg-night/90 text-[18px] font-bold text-white shadow-lg ring-1 ring-night-line backdrop-blur active:scale-95"
    >
      {children}
    </button>
  );
}

function wxIcon(short: string, isDay: boolean) {
  const s = short.toLowerCase();
  if (/thunder/.test(s)) return "⛈";
  if (/snow|flurr/.test(s)) return "❄️";
  if (/rain|shower|drizzle/.test(s)) return "🌧";
  if (/fog|haze/.test(s)) return "🌫";
  if (/cloud|overcast/.test(s)) return /partly|mostly sunny/.test(s) ? "⛅" : "☁️";
  return isDay ? "☀️" : "🌙";
}

/** Walks dashed, each subway leg in its line color, station by station. */
function tripLines(origin: Where, sug: Suggestion): RouteLine[] {
  return tripRouteLines(origin, sug.place, sug.trip);
}

function rideLines(ride: NonNullable<ReturnType<typeof useTrip>["ride"]>): RouteLine[] {
  if (!ride.to) return [];
  const legs = [{ route: ride.route, dir: ride.dir, from: ride.from, to: ride.to }, ...ride.legs];
  const out = legsRouteLines(legs);
  const place = ride.placeId ? placeById.get(ride.placeId) : null;
  if (place) out.push({ pts: [stationPt(legs[legs.length - 1].to), [place.lat, place.lon]], color: "#ffffff", dashed: true });
  return out;
}

function ContextLine({ raining, rainAt, toSunset, origin, nowMs }: { raining: boolean; rainAt: string | null; toSunset: number; origin: Where; nowMs: number }) {
  if (raining && rainAt) {
    const mins = Math.round((new Date(rainAt).getTime() - nowMs) / 60_000);
    return (
      <div className="mt-1 text-[13px] font-semibold text-[#7cc4ff]">
        ☔ {mins <= 5 ? "Rain now" : `Rain likely in ~${mins} min`} — picks lean indoors.
      </div>
    );
  }
  if (toSunset > 0 && toSunset <= 100) {
    const spot = SUNSET_SPOTS.map((id) => placeById.get(id)!)
      .map((p) => ({ p, m: travel(origin, p).min }))
      .sort((a, b) => a.m - b.m)[0];
    return (
      <div className="mt-1 text-[13px] font-semibold text-[#ffb46b]">
        🌇 Sunset in {toSunset} min{spot && spot.m < toSunset ? ` — ${spot.p.name} is ${spot.m} min away.` : "."}
      </div>
    );
  }
  return null;
}

function Home({
  here,
  onDone,
  origin,
  onPlace,
  board,
  station,
  hasPlan,
  wrapUp,
  onSeason,
  onTrending,
  onEvent,
  mystery,
  setMystery,
  onAsk,
  onStation,
}: {
  here: ReturnType<typeof currentStop>;
  onDone: (uid: string) => void;
  origin: Where;
  onPlace: (p: Place) => void;
  board: ReturnType<typeof arrivalsAt>;
  station?: string;
  hasPlan: boolean;
  wrapUp: boolean;
  onSeason: (id: CollectionId) => void;
  onTrending: () => void;
  onEvent: (p: Place) => void;
  mystery: boolean;
  setMystery: (b: boolean) => void;
  onAsk: (label: string, o: { moods?: Mood[]; free?: boolean; mindset?: Mindset; rebuild?: boolean }) => void;
  onStation: (id: string) => void;
}) {
  const herePlace = here ? placeById.get(here.placeId) : null;
  return (
    <div className="space-y-4 pb-2">
      {wrapUp && (
        <button type="button" onClick={() => setTrip({ recapOpen: true })} className="rise flex w-full items-center justify-between rounded-3xl bg-white px-4 py-3.5 text-left text-black">
          <span>
            <span className="block text-[11px] font-bold tracking-[0.14em] text-black/50 uppercase">That&apos;s a wrap</span>
            <span className="block text-[17px] font-bold">📸 Want your NYC Day?</span>
          </span>
          <span className="text-xl">→</span>
        </button>
      )}
      <SeasonCard dark onOpen={onSeason} />
      <TrendingCard dark onOpen={onTrending} />
      {here && herePlace && (
        <div className="flex items-center gap-3 rounded-3xl bg-night-2 p-3 ring-1 ring-night-line">
          <PlaceArt id={herePlace.id} name={herePlace.name} className="h-12 w-14 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">You&apos;re at</div>
            <div className="truncate font-semibold">{herePlace.name}</div>
          </div>
          <button type="button" onClick={() => onDone(here.uid)} className="shrink-0 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-black">
            ✓ Done
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => onAsk("Take me somewhere", { mindset: "surprise" })}
        className="pulse-go w-full rounded-3xl bg-go px-5 py-4 text-left"
      >
        <div className="text-[11px] font-bold tracking-[0.14em] text-white/80 uppercase">Surprise me</div>
        <div className="text-[22px] leading-tight font-bold">TAKE ME SOMEWHERE →</div>
      </button>
      <label className="flex items-center justify-between rounded-2xl bg-night-2 px-3.5 py-2.5 text-sm ring-1 ring-night-line">
        <span>
          🕵️ <b>Mystery mode</b> <span className="text-white/60">— don&apos;t reveal where</span>
        </span>
        <input type="checkbox" checked={mystery} onChange={(e) => setMystery(e.target.checked)} className="h-5 w-5 accent-[#00a65a]" />
      </label>

      <div>
        <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">What do you feel like?</div>
        <div className="flex flex-wrap gap-2">
          {LIVE_MOODS.map((m) => (
            <Chip key={m.id} dark onClick={() => onAsk(m.label, { moods: m.moods, free: m.free })}>
              {m.label}
            </Chip>
          ))}
        </div>
      </div>

      <HappeningNow origin={origin} onEvent={onEvent} />
      <SceneSpots origin={origin} onPlace={onPlace} />

      {hasPlan && (
        <div className="rounded-3xl bg-night-2 p-3.5 ring-1 ring-night-line">
          <div className="text-[11px] font-bold tracking-[0.14em] text-warn uppercase">Change my mind</div>
          <p className="mt-0.5 mb-2.5 text-[13px] text-white/60">Rebuilds only the rest of your day. Must-dos stay protected.</p>
          <div className="flex flex-wrap gap-2">
            {MIND.map((m) => (
              <Chip key={m.id} dark onClick={() => onAsk(m.label, { mindset: m.id, rebuild: true })}>
                {m.label}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {station && (
        <button type="button" onClick={() => onStation(station)} className="block w-full rounded-3xl bg-night-2 p-3.5 text-left ring-1 ring-night-line">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[15px] font-bold">{stationName(station)}</div>
            <div className="text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">Nearest · live</div>
          </div>
          <Board rows={board.slice(0, 5)} />
        </button>
      )}
    </div>
  );
}

function Board({ rows }: { rows: ReturnType<typeof arrivalsAt> }) {
  if (!rows.length) return <div className="text-sm text-white/50">No live arrivals right now.</div>;
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.route + r.dir} className="flex items-center gap-2.5">
          <Bullet route={r.route} size={22} />
          <span className="min-w-0 flex-1 truncate text-sm text-white/75">{directionLabel(r.route, r.dir)}</span>
          <span className="text-sm font-bold tabular-nums">{r.mins.map((m) => (m === 0 ? "now" : `${m}`)).join(", ")}</span>
          <span className="text-xs text-white/50">min</span>
        </div>
      ))}
    </div>
  );
}

/** The live next train for the first ride of a trip. */
function liveBoarding(sug: Suggestion, trains: LiveTrain[], nowSec: number) {
  const ride = sug.trip.legs.find((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride");
  if (!ride) return null;
  const ready = nowSec + sug.trip.walkStartMin * 60;
  let best: number | null = null;
  for (const t of trains) {
    if (t.route !== ride.route || t.dir !== ride.dir) continue;
    const u = t.upcoming.find((u) => u.stop === ride.from);
    if (u && u.t >= ready - 30 && (best === null || u.t < best)) best = u.t;
  }
  return { ride, mins: best === null ? null : Math.max(0, Math.round((best - nowSec) / 60)) };
}

function Steps({ sug, trains, nowSec, mystery }: { sug: Suggestion; trains: LiveTrain[]; nowSec: number; mystery: boolean }) {
  const board = liveBoarding(sug, trains, nowSec);
  const { alerts } = useAlerts();
  const rides = sug.trip.legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride");
  if (sug.trip.walkOnly) return <div className="text-[15px]">🚶 It&apos;s a {sug.trip.min}-minute walk. No train needed.</div>;
  return (
    <ol className="space-y-2.5 text-[15px]">
      {sug.trip.walkStartMin > 1 && <li className="text-white/70">🚶 Walk {sug.trip.walkStartMin} min to {stationName(rides[0].from)}</li>}
      {rides.map((l, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <Bullet route={l.route} size={26} />
          <div className="min-w-0">
            <div className="font-semibold">
              {i === 0 ? "Take" : "Switch to"} the {routeLabel(l.route)}
              <span className="font-normal text-white/60"> · {directionLabel(l.route, l.dir)}</span>
            </div>
            <div className="text-sm text-white/65">
              {i === 0 && board?.mins != null ? (
                <span className="font-bold text-go">Arriving in {board.mins === 0 ? "<1" : board.mins} min · </span>
              ) : null}
              Ride {l.stops} stop{l.stops > 1 ? "s" : ""} → get off at <b className="text-white">{stationName(l.to)}</b>
            </div>
            {alertsFor(alerts, [l.route], [l.from, l.to])
              .slice(0, 1)
              .map((a) => (
                <div key={a.id} className="mt-1.5">
                  <AlertCard alert={a} dark />
                </div>
              ))}
          </div>
        </li>
      ))}
      {sug.trip.walkEndMin > 0 && (
        <li className="text-white/70">🚶 Walk {sug.trip.walkEndMin} min {mystery ? "— we'll tell you when you get there." : `to ${sug.place.name}`}</li>
      )}
    </ol>
  );
}

function Results({
  sheet,
  mystery,
  trains,
  nowSec,
  commitment,
  onBack,
  onNext,
  onGo,
}: {
  sheet: Extract<Sheet, { kind: "results" }>;
  mystery: boolean;
  trains: LiveTrain[];
  nowSec: number;
  commitment: ReturnType<typeof nextCommitment>;
  onBack: () => void;
  onNext: () => void;
  onGo: (s: Suggestion) => void;
}) {
  const sug = sheet.list[sheet.idx];
  const pitch = useLivePitch(mystery ? null : sug, trains, nowSec);
  if (!sug) {
    return (
      <div className="space-y-3 pb-3">
        <BackRow onBack={onBack} label={sheet.label} />
        <p className="text-[15px] text-white/75">Nothing fits right now — everything good is closed or too far to make it back in time. Try another mood.</p>
      </div>
    );
  }
  const p = sug.place;
  return (
    <div className="rise space-y-4 pb-3" key={p.id}>
      <BackRow onBack={onBack} label={sheet.label} extra={sheet.list.length > 1 ? `${sheet.idx + 1}/${sheet.list.length}` : undefined} />
      <div>
        <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">Let&apos;s go</div>
        {mystery ? (
          <h2 className="text-[26px] leading-tight font-bold">Somewhere {sug.trip.min} min away. 🕵️</h2>
        ) : (
          <>
            <PlaceArt id={p.id} name={p.name} art={p.art} className="mb-3 block aspect-[16/8] w-full rounded-3xl" />
            <h2 className="text-[26px] leading-tight font-bold">
              {p.name}
              {isNew(p) && <NewBadge />}
              {isTrending(p) && <HotBadge />}
            </h2>
            <div className="text-sm text-white/60">
              {p.hood} · {priceLabel(p.price)} · ~{fmtDur(sug.leave - sug.arrive)} there
              <span className="block text-white/45">🕐 Today {hoursLabel(p, nycNow().dow)}</span>
            </div>
            <p className="mt-2 text-[15px] leading-snug">{pitch ?? p.blurb}</p>
            {p.url && (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[14px] font-semibold text-[#7fb6ff]">
                Details &amp; tickets ↗
              </a>
            )}
            {p.screen && (
              <div className="mt-3">
                <ScreenCredits screen={p.screen} dark />
              </div>
            )}
          </>
        )}
      </div>
      <div className="rounded-3xl bg-night-2 p-3.5 ring-1 ring-night-line">
        <Steps sug={sug} trains={trains} nowSec={nowSec} mystery={mystery} />
      </div>
      {!mystery && <NearbyCam lat={p.lat} lon={p.lon} dark />}
      {commitment && sug.backBy != null && (
        <div className="rounded-2xl bg-go/15 px-3.5 py-2.5 text-[14px] leading-snug ring-1 ring-go/40">
          🔒 Leave by <b>{fmtMin(sug.backBy)}</b> and you&apos;ll still make {commitment.place.name} at <b>{fmtMin(commitment.stop.start)}</b> ✓
          <span className="text-white/60"> ({travel(p, commitment.place).min} min trip)</span>
        </div>
      )}
      {!mystery && (
        <p className="text-[13px] leading-snug text-white/60">
          <b className="text-white/85">Local tip:</b> {p.tip}
        </p>
      )}
      <div className="flex gap-2">
        {sheet.list.length > 1 && (
          <button type="button" onClick={onNext} className="flex-1 rounded-full bg-night-2 py-3.5 text-[15px] font-bold ring-1 ring-night-line">
            Another
          </button>
        )}
        <button type="button" onClick={() => onGo(sug)} className="flex-[2] rounded-full bg-go py-3.5 text-[15px] font-bold">
          GO →
        </button>
      </div>
    </div>
  );
}

function Going({ sug, mystery, trains, nowSec, onDone }: { sug: Suggestion; mystery: boolean; trains: LiveTrain[]; nowSec: number; onDone: () => void }) {
  const [reveal, setReveal] = useState(!mystery);
  return (
    <div className="rise space-y-4 pb-3">
      <div>
        <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">You&apos;re going · added to your plan</div>
        {reveal && <PlaceArt id={sug.place.id} name={sug.place.name} className="rise my-3 block aspect-[16/8] w-full rounded-3xl" />}
        <h2 className="text-[26px] leading-tight font-bold">{reveal ? sug.place.name : "Destination: classified 🕵️"}</h2>
        <div className="text-sm text-white/60">Arrive around {fmtMin(sug.arrive)}</div>
      </div>
      <div className="rounded-3xl bg-night-2 p-3.5 ring-1 ring-night-line">
        <Steps sug={sug} trains={trains} nowSec={nowSec} mystery={!reveal} />
      </div>
      <BoardButtons sug={sug} trains={trains} nowSec={nowSec} />
      {reveal ? (
        <p className="text-[13px] leading-snug text-white/60">
          <b className="text-white/85">When you get there:</b> {sug.place.tip}
        </p>
      ) : null}
      {reveal && <NearbyCam lat={sug.place.lat} lon={sug.place.lon} dark />}
      {!reveal && (
        <button type="button" onClick={() => setReveal(true)} className="w-full rounded-full bg-night-2 py-3 text-sm font-semibold ring-1 ring-night-line">
          I&apos;m here — reveal it
        </button>
      )}
      <button type="button" onClick={onDone} className="w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-black">
        Done
      </button>
    </div>
  );
}

function TrainSheet({ train, nowSec, onBack, onStation }: { train?: LiveTrain; nowSec: number; onBack: () => void; onStation: (id: string) => void }) {
  const trip = useTrip();
  const { alerts } = useAlerts();
  if (!train) {
    return (
      <div className="space-y-3 pb-3">
        <BackRow onBack={onBack} label="Train" />
        <p className="text-white/70">This train just left the feed.</p>
      </div>
    );
  }
  const stops = train.upcoming.filter((u) => u.t >= nowSec - 20).slice(0, 10);
  const scored = stops.map((u) => {
    const s = stationById.get(u.stop);
    const near = s ? nearStation(s.lat, s.lon, trip.prefs).slice(0, 3) : [];
    const score = near.reduce((n, p) => n + p.moods.filter((m) => trip.prefs.moods.includes(m)).length, 0);
    return { ...u, near, score };
  });
  const bestIdx = scored.reduce((b, x, i) => (x.score > (scored[b]?.score ?? -1) ? i : b), 0);
  return (
    <div className="space-y-3 pb-3">
      <BackRow onBack={onBack} label="Live train" />
      <div className="flex items-center gap-3">
        <Bullet route={train.route} size={40} />
        <div>
          <div className="text-[20px] leading-tight font-bold">{directionLabel(train.route, train.dir)}</div>
          <div className="text-sm text-white/60">What&apos;s worth getting off for?</div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          askNotifyPermission();
          startRide(train, { from: train.next, to: null }, [], null);
        }}
        className="w-full rounded-full bg-go py-3 text-[15px] font-bold"
      >
        🚇 I&apos;m on this train
      </button>
      {alertsFor(alerts, [train.route], train.upcoming.map((u) => u.stop))
        .slice(0, 2)
        .map((a) => (
          <AlertCard key={a.id} alert={a} dark />
        ))}
      <ol className="relative space-y-1 border-l-2 pl-4" style={{ borderColor: "rgba(255,255,255,.15)" }}>
        {scored.map((u, i) => {
          const mins = Math.max(0, Math.round((u.t - nowSec) / 60));
          const best = i === bestIdx && u.score > 0;
          return (
            <li key={u.stop + u.t}>
              <button type="button" onClick={() => onStation(u.stop)} className={`w-full rounded-2xl px-3 py-2 text-left ${best ? "bg-go/15 ring-1 ring-go/50" : "hover:bg-white/5"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{stationName(u.stop)}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums">{mins === 0 ? "now" : `${mins} min`}</span>
                </div>
                {u.near.length > 0 && (
                  <div className="mt-0.5 truncate text-[13px] text-white/60">
                    {u.near.map((p) => `${MOODS.find((m) => m.id === p.moods[0])?.emoji} ${p.name}`).join(" · ")}
                  </div>
                )}
                {best && <div className="mt-1 text-[11px] font-bold tracking-[0.14em] text-go uppercase">Get off here →</div>}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StationSheet({ id, trains, nowSec, onBack, onGo }: { id: string; trains: LiveTrain[]; nowSec: number; onBack: () => void; onGo: (p: Place) => void }) {
  const trip = useTrip();
  const { alerts } = useAlerts();
  const s = stationById.get(id);
  if (!s) return null;
  const rows = arrivalsAt(trains, id, nowSec);
  const near = nearStation(s.lat, s.lon, trip.prefs, 900).slice(0, 5);
  return (
    <div className="space-y-4 pb-3">
      <BackRow onBack={onBack} label="Station" />
      <div>
        <h2 className="text-[24px] leading-tight font-bold">{s.name}</h2>
        <div className="mt-1 flex gap-1">
          {s.routes.map((r) => (
            <Bullet key={r} route={r} size={20} />
          ))}
        </div>
      </div>
      <div className="rounded-3xl bg-night-2 p-3.5 ring-1 ring-night-line">
        <Board rows={rows.slice(0, 6)} />
      </div>
      {alertsFor(alerts, s.routes, [s.id])
        .slice(0, 3)
        .map((a) => (
          <AlertCard key={a.id} alert={a} dark />
        ))}
      <NearbyCam lat={s.lat} lon={s.lon} dark maxM={250} />
      {near.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">Worth getting off for</div>
          <div className="space-y-2">
            {near.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-night-2 p-3 ring-1 ring-night-line">
                <PlaceArt id={p.id} name={p.name} className="h-12 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.name}</div>
                  <div className="truncate text-[13px] text-white/60">{p.blurb}</div>
                </div>
                <button type="button" onClick={() => onGo(p)} className="shrink-0 rounded-full bg-go px-3 py-1.5 text-sm font-bold">
                  Go
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BackRow({ onBack, label, extra }: { onBack: () => void; label: string; extra?: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <button type="button" onClick={onBack} className="font-semibold text-white/70">
        ← Back
      </button>
      <span className="text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">
        {label}
        {extra ? ` · ${extra}` : ""}
      </span>
    </div>
  );
}

/** One-line Claude pitch for the current suggestion (falls back silently). */
function useLivePitch(sug: Suggestion | null | undefined, trains: LiveTrain[], nowSec: number) {
  const [pitch, setPitch] = useState<{ id: string; text: string } | null>(null);
  const reqFor = useRef<string | null>(null);
  const id = sug?.place.id ?? null;
  useEffect(() => {
    if (!sug || reqFor.current === sug.place.id) return;
    reqFor.current = sug.place.id;
    const board = liveBoarding(sug, trains, nowSec);
    const how = sug.trip.walkOnly
      ? `${sug.trip.min} min walk`
      : `${board?.ride.route} train${board?.mins != null ? ` arriving in ${board.mins} min` : ""}, ${sug.trip.min} min door to door`;
    fetch("/api/ai/narrate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: "live",
        context: `It's ${fmtMin(nycNow().min)}. ${styleLine(getTrip().prefs)}`,
        stops: [{ name: sug.place.name, hood: sug.place.hood, tip: sug.place.tip, how, seen: sug.place.screen?.map((x) => `${x.title} (${x.year}): ${x.scene}`).join("; ") }],
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((n) => n && setPitch({ id: sug.place.id, text: n.lines?.[0] ?? n.intro }))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return pitch && pitch.id === id ? pitch.text : null;
}

/** "I'm on it" for the next couple of live trains on the first leg — starts Get Off Here. */
function BoardButtons({ sug, trains, nowSec }: { sug: Suggestion; trains: LiveTrain[]; nowSec: number }) {
  const legs = rideLegs(sug.trip.legs);
  if (!legs.length) return null;
  const first = legs[0];
  if (first.route === "FERRY") {
    return (
      <div className="rounded-3xl bg-night-2 p-3.5 text-sm text-white/75 ring-1 ring-night-line">
        ⛴ The Staten Island Ferry is free and leaves Whitehall every 15–30 minutes. Enjoy the Statue of Liberty view on the right side.
      </div>
    );
  }
  const ready = nowSec + sug.trip.walkStartMin * 60;
  const a = nextTrainAt(trains, first.route, first.dir, first.from, ready);
  const b = a ? nextTrainAt(trains.filter((t) => t.id !== a.train.id), first.route, first.dir, first.from, a.t + 30) : null;
  const options = [a, b].filter((x): x is NonNullable<typeof a> => !!x);
  return (
    <div className="rounded-3xl bg-night-2 p-3.5 ring-1 ring-night-line">
      <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-go uppercase">Get off here · we&apos;ll buzz you</div>
      {options.length ? (
        <div className="space-y-2">
          {options.map((o) => (
            <button
              key={o.train.id}
              type="button"
              onClick={() => {
                askNotifyPermission();
                startRide(o.train, { from: o.stop, to: first.to }, legs.slice(1), sug.place.id);
              }}
              className="flex w-full items-center gap-2.5 rounded-2xl bg-night px-3 py-2.5 text-left ring-1 ring-night-line"
            >
              <Bullet route={first.route} size={24} />
              <span className="min-w-0 flex-1 text-sm">
                {Math.max(0, Math.round((o.t - nowSec) / 60))} min at {stationName(o.stop)}
              </span>
              <span className="text-sm font-bold text-go">I&apos;m on it →</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-white/60">Waiting for the next live {routeLabel(first.route)} train…</p>
      )}
    </div>
  );
}

function AlertsSheet({ focus, onBack }: { focus: string | null; onBack: () => void }) {
  const { alerts } = useAlerts();
  const list = alerts.filter((a) => a.severity !== "info" && (!focus || a.routes.includes(focus)));
  return (
    <div className="space-y-3 pb-3">
      <BackRow onBack={onBack} label={focus ? `Service changes · ${routeLabel(focus)}` : "Service changes"} />
      <p className="text-[13px] text-white/60">Live from the MTA. Suggestions and plans already route around closed stretches and pad delayed lines.</p>
      {list.length ? list.map((a) => <AlertCard key={a.id} alert={a} dark />) : <p className="text-sm text-white/70">No major service changes{focus ? " on this line" : ""} right now.</p>}
    </div>
  );
}

function CamSheet({ cam, onBack, onPlace }: { cam?: import("@/lib/cams").Cam; onBack: () => void; onPlace: (p: Place) => void }) {
  const trip = useTrip();
  if (!cam) return null;
  const near = nearStation(cam.lat, cam.lon, trip.prefs, 400).slice(0, 3);
  return (
    <div className="space-y-3 pb-3">
      <BackRow onBack={onBack} label="Live street cam" />
      <LiveCam cam={cam} />
      {near.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">Right around here</div>
          <div className="space-y-2">
            {near.map((p) => (
              <button key={p.id} type="button" onClick={() => onPlace(p)} className="flex w-full items-center gap-3 rounded-2xl bg-night-2 p-3 text-left ring-1 ring-night-line">
                <PlaceArt id={p.id} name={p.name} className="h-11 w-14 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-[12px] text-white/60">{p.blurb}</span>
                </span>
                <span className="text-sm font-bold text-go">Go</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Film & TV locations, closest first — tap one to get there. */
/** Festivals, shows, park events: on now or starting soon, within ~30 min on foot. */
function HappeningNow({ origin, onEvent }: { origin: Where; onEvent: (p: Place) => void }) {
  const now = nycNow();
  const events = useEvents(now.date);
  const [all, setAll] = useState(false);
  const tick = Math.floor(now.min / 5); // re-check every 5 minutes
  const near = useMemo(() => eventsNear(events, origin, now.date, tick * 5), [events, origin, now.date, tick]);
  if (!near.length) return null;
  const list = all ? near : near.slice(0, 4);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <div className="text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">⚡ Happening now · near you</div>
        <div className="text-[11px] text-white/40">{near.length} on</div>
      </div>
      <div className="space-y-2">
        {list.map(({ e, m, status }) => (
          <button key={e.id} type="button" onClick={() => onEvent(eventPlace(e))} className="flex w-full items-center gap-3 rounded-2xl bg-night-2 p-2.5 text-left ring-1 ring-night-line">
            <PlaceArt id={e.id} name={e.title} art={eventArt(e)} className="h-14 w-16 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className={`text-[11px] font-bold tracking-[0.1em] uppercase ${status === "now" ? "text-go" : "text-[#ffb46b]"}`}>
                {e.times && e.times.length > 1
                  ? status === "now"
                    ? `On now · last entry ${fmtMin(e.times[e.times.length - 1])}`
                    : `Opens ${fmtMin(e.times[0])}`
                  : status === "now"
                    ? e.start == null
                      ? "On today"
                      : `On now${e.end ? ` · until ${fmtMin(e.end)}` : ""}`
                    : `Starts ${fmtMin(e.start!)}`}
                {e.halloween ? " · 🎃" : ""}
              </div>
              <div className="truncate text-[14px] font-semibold">{e.title}</div>
              <div className="truncate text-[12px] text-white/50">
                {e.venue} · {Math.max(1, Math.round((m * 1.3) / 80))} min walk{e.free ? " · Free" : e.priceFrom ? ` · from $${Math.round(e.priceFrom)}` : ""}
              </div>
            </div>
          </button>
        ))}
      </div>
      {near.length > 4 && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 w-full rounded-full py-2 text-[13px] font-semibold text-white/70 ring-1 ring-night-line">
          {all ? "Show less" : `Show all ${near.length}`}
        </button>
      )}
    </div>
  );
}

function SceneSpots({ origin, onPlace }: { origin: Where; onPlace: (p: Place) => void }) {
  const spots = useMemo(
    () =>
      PLACES.filter((p) => p.screen && !isTemporarilyClosed(p))
        .map((p) => ({ p, min: travel(origin, p).min }))
        .sort((a, b) => a.min - b.min),
    [origin],
  );
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <div className="text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">🎬 Scene spots · as seen in</div>
        <div className="text-[11px] text-white/40">closest first</div>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        {spots.map(({ p, min }) => (
          <button key={p.id} type="button" onClick={() => onPlace(p)} className="w-40 shrink-0 overflow-hidden rounded-2xl bg-night-2 text-left ring-1 ring-night-line">
            <PlaceArt id={p.id} name={p.name} className="block h-24 w-full" />
            <div className="p-2.5">
              <div className="truncate text-[13px] font-bold text-[#ffd9a8]">{p.screen![0].title}</div>
              <div className="truncate text-[12px] text-white/80">{p.name}</div>
              <div className="mt-0.5 text-[11px] text-white/45">{min} min away</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Done already? Offer a short hop that still gets you to your next plan on time. */
function OneMoreSheet({ nowMin, dow, raining, onBack, onPick }: { nowMin: number; dow: number; raining: boolean; onBack: () => void; onPick: (list: Suggestion[], idx: number) => void }) {
  const trip = useTrip();
  const lastDone = [...trip.stops].reverse().find((s) => trip.done.includes(s.uid));
  const from = lastDone ? placeById.get(lastDone.placeId)! : trip.origin;
  const next = nextStopAfter(trip, lastDone?.uid ?? null);
  const nextPlace = next ? placeById.get(next.placeId)! : null;
  const until = next ? next.start : Math.max(nowMin + 90, isToday(trip) ? trip.end : nowMin + 90);
  const free = until - nowMin;
  const list = useMemo(
    () => oneMoreStop({ from, now: nowMin, dow, until, next: nextPlace, prefs: trip.prefs, raining, exclude: trip.stops.map((s) => s.placeId) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [from.lat, from.lon, until, nextPlace?.id, trip.stops.length, raining],
  );
  return (
    <div className="space-y-3 pb-3">
      <BackRow onBack={onBack} label="One more stop" />
      <div>
        <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">Done already?</div>
        <h2 className="text-[24px] leading-tight font-bold">
          {nextPlace ? <>You have {fmtDur(free)} before {nextPlace.name}.</> : <>You&apos;ve got time. Keep going?</>}
        </h2>
      </div>
      {!nextPlace && (
        <button type="button" onClick={() => setTrip({ recapOpen: true })} className="flex w-full items-center justify-between rounded-3xl bg-white px-4 py-3.5 text-left text-black">
          <span>
            <span className="block text-[11px] font-bold tracking-[0.14em] text-black/50 uppercase">Wrap it up</span>
            <span className="block text-[17px] font-bold">📸 See your NYC Day</span>
          </span>
          <span className="text-xl">→</span>
        </button>
      )}
      {list.length ? (
        list.map((sug, i) => {
          const ride = sug.trip.legs.find((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride");
          return (
            <button key={sug.place.id} type="button" onClick={() => onPick(list, i)} className="flex w-full items-center gap-3 rounded-3xl bg-night-2 p-3 text-left ring-1 ring-night-line">
              <PlaceArt id={sug.place.id} name={sug.place.name} className="h-16 w-20 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-go uppercase">
                  {ride ? (
                    <>
                      <Bullet route={ride.route} size={16} /> {stopsRidden(sug.trip) === 1 ? "One more stop" : `${stopsRidden(sug.trip)} stops`}
                    </>
                  ) : (
                    <>🚶 {sug.trip.min} min walk</>
                  )}
                </div>
                <div className="truncate font-semibold">{sug.place.name}</div>
                <div className="truncate text-[12px] text-white/60">
                  ~{fmtDur(sug.leave - sug.arrive)} there{sug.backBy != null ? ` · leave by ${fmtMin(sug.backBy)}` : ""}
                </div>
              </div>
            </button>
          );
        })
      ) : (
        <p className="text-sm text-white/70">Nothing quick fits before your next stop — maybe just head over early.</p>
      )}
    </div>
  );
}
