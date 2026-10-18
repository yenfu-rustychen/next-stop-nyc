"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MOODS } from "@/data/places";
import { nearStation, placeById } from "@/lib/engine";
import { bestExit } from "@/lib/exits";
import type { LiveTrain } from "@/lib/hooks";
import { announce, endRide, nextTrainAt, ridePhase, startRide, updateRide, type Ride } from "@/lib/ride";
import { getTrip, setTrip, useTrip } from "@/lib/store";
import { complexOf, directionLabel, routeLabel, stationById } from "@/lib/subway";
import { alertsFor, useAlerts } from "@/lib/alertsClient";
import { AlertCard, Bullet, PlaceArt, stationName } from "@/components/ui";
import { NearbyCam } from "@/components/LiveCam";

const mins = (t: number, now: number) => Math.max(0, Math.round((t - now) / 60));
const minLabel = (t: number, now: number) => (mins(t, now) === 0 ? "now" : `${mins(t, now)} min`);

export function RideSheet({ ride, trains, nowSec }: { ride: Ride; trains: LiveTrain[]; nowSec: number }) {
  const trip = useTrip();
  const { alerts } = useAlerts();
  const train = trains.find((t) => t.id === ride.trainId);
  const phase = ridePhase(ride, train, nowSec);
  const place = ride.placeId ? placeById.get(ride.placeId) ?? null : null;
  const finalLeg = ride.legs.length === 0;
  const upcoming = (train?.upcoming ?? ride.last).filter((u) => u.t >= nowSec - 30);
  const targetSet = useMemo(() => new Set(ride.to ? complexOf(ride.to) : []), [ride.to]);
  const lineAlerts = alertsFor(alerts, [ride.route], upcoming.map((u) => u.stop));

  // Keep the last known schedule so the countdown survives the train dropping out of the feed underground
  const trainKey = train ? `${train.upcoming[0]?.stop}:${train.upcoming[0]?.t}` : "";
  useEffect(() => {
    if (train && trainKey) updateRide({ last: train.upcoming });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainKey]);

  // Announce "get ready" and "get off" once each
  useEffect(() => {
    if (!ride.to) return;
    const key = `${ride.to}:${phase.kind}`;
    if (ride.notified.includes(key)) return;
    const name = stationName(ride.to);
    if (phase.kind === "ready") {
      announce(`Next stop: ${name}`, "Get ready — your stop is next.");
      updateRide({ notified: [...ride.notified, key] });
    } else if (phase.kind === "off") {
      announce(`GET OFF HERE: ${name}`, finalLeg ? (place ? `Then head to ${place.name}.` : "You've arrived.") : `Transfer to the ${routeLabel(ride.legs[0].route)}.`, true);
      updateRide({ notified: [...ride.notified, key], arrived: true });
      // remember the leg for "Your NYC Day"
      const t = getTrip();
      setTrip({ rides: [...(t.rides ?? []), { route: ride.route, from: ride.from, to: ride.to, at: Math.floor(Date.now() / 1000) }] });
    } else if (phase.kind === "missed") {
      announce(`You passed ${name}`, "Get off at the next stop and ride one back.", true);
      updateRide({ notified: [...ride.notified, key] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.kind, ride.to]);

  // Keep the screen awake while riding
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    const get = () => nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    get();
    const onVis = () => document.visibilityState === "visible" && get();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  // After a stretch with no signal, say so when live data returns — the estimate may have run ahead of a late train
  const [back, setBack] = useState(false);
  const wasLost = useRef(false);
  useEffect(() => {
    if (!train) wasLost.current = true;
    else if (wasLost.current) {
      wasLost.current = false;
      const show = setTimeout(() => setBack(true), 0);
      const hide = setTimeout(() => setBack(false), 30_000);
      return () => {
        clearTimeout(show);
        clearTimeout(hide);
      };
    }
  }, [!!train]); // eslint-disable-line react-hooks/exhaustive-deps

  const nextLeg = ride.legs[0];
  const transfer = phase.kind === "off" && nextLeg ? nextTrainAt(trains, nextLeg.route, nextLeg.dir, nextLeg.from, nowSec) : null;
  const exit = phase.kind === "off" && finalLeg && place && ride.to ? bestExit(phase.at, place) : null;

  const listEnd = ride.to ? upcoming.findIndex((u) => targetSet.has(u.stop)) : -1;
  const list = upcoming.slice(0, listEnd >= 0 ? listEnd + 1 : 10);

  return (
    <div className="space-y-4 pb-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bullet route={ride.route} size={36} />
          <div>
            <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">Riding · Get off here</div>
            <div className="text-[15px] leading-tight font-semibold">{directionLabel(ride.route, ride.dir)}</div>
          </div>
        </div>
        <button type="button" onClick={endRide} className="rounded-full bg-night-2 px-3 py-1.5 text-sm font-semibold ring-1 ring-night-line">
          End ride
        </button>
      </div>

      <StatusCard phase={phase} ride={ride} nowSec={nowSec} lost={!train} back={back} />

      {phase.kind === "off" && nextLeg && (
        <div className="rise rounded-3xl bg-night-2 p-4 ring-1 ring-night-line">
          <div className="text-[11px] font-bold tracking-[0.14em] text-warn uppercase">Transfer</div>
          <div className="mt-1 flex items-center gap-2.5">
            <Bullet route={nextLeg.route} size={30} />
            <div className="min-w-0">
              <div className="font-semibold">
                Switch to the {routeLabel(nextLeg.route)} <span className="font-normal text-white/60">· {directionLabel(nextLeg.route, nextLeg.dir)}</span>
              </div>
              <div className="text-sm text-white/65">
                {transfer ? <>Next one in <b className="text-go">{minLabel(transfer.t, nowSec)}</b></> : "Looking for the next train…"} · ride to {stationName(nextLeg.to)}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={!transfer}
            onClick={() => transfer && startRide(transfer.train, { from: transfer.stop, to: nextLeg.to }, ride.legs.slice(1), ride.placeId)}
            className="mt-3 w-full rounded-full bg-go py-3 text-[15px] font-bold disabled:opacity-40"
          >
            I&apos;m on the {routeLabel(nextLeg.route)} →
          </button>
        </div>
      )}

      {phase.kind === "off" && finalLeg && (
        <div className="rise space-y-3 rounded-3xl bg-night-2 p-4 ring-1 ring-night-line">
          {exit && (
            <div className="text-[15px]">
              🚪 Use the <b>{exit.side ? `${exit.side} ` : ""}exit</b> ({exit.kind}){place ? <> · {exit.walk} min walk to <b>{place.name}</b></> : null}
              {exit.elevator && exit.kind !== "elevator" && <span className="text-white/60"> · elevator available</span>}
            </div>
          )}
          {place && <NearbyCam lat={place.lat} lon={place.lon} dark />}
          {place && (
            <div className="flex items-center gap-3">
              <PlaceArt id={place.id} name={place.name} className="h-14 w-20 shrink-0 rounded-xl" />
              <p className="text-[13px] leading-snug text-white/70">
                <b className="text-white">When you get there:</b> {place.tip}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={endRide}
            className="w-full rounded-full bg-white py-3 text-[15px] font-bold text-black"
          >
            I&apos;m out
          </button>
        </div>
      )}

      {lineAlerts.length > 0 && phase.kind !== "off" && (
        <div className="space-y-2">
          {lineAlerts.slice(0, 2).map((a) => (
            <AlertCard key={a.id} alert={a} dark />
          ))}
        </div>
      )}

      {phase.kind !== "off" && (
        <ol className="relative space-y-1 border-l-2 pl-4" style={{ borderColor: "rgba(255,255,255,.15)" }}>
          {list.map((u, i) => {
            const isTarget = targetSet.has(u.stop);
            const st = stationById.get(u.stop);
            const near = st ? nearStation(st.lat, st.lon, trip.prefs).slice(0, 2) : [];
            return (
              <li key={u.stop + u.t} className={`rounded-2xl px-3 py-2 ${isTarget ? "bg-go/20 ring-1 ring-go/60" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate ${i === 0 ? "font-bold" : "font-semibold text-white/85"}`}>
                    {i === 0 && !isTarget ? "Next · " : ""}
                    {stationName(u.stop)}
                  </span>
                  <span className="shrink-0 text-sm font-bold tabular-nums">{minLabel(u.t, nowSec)}</span>
                </div>
                {near.length > 0 && (
                  <div className="mt-0.5 truncate text-[12px] text-white/55">
                    {near.map((p) => `${MOODS.find((m) => m.id === p.moods[0])?.emoji} ${p.name}`).join(" · ")}
                  </div>
                )}
                {isTarget ? (
                  <div className="mt-1 text-[11px] font-bold tracking-[0.14em] text-go uppercase">Your stop</div>
                ) : (
                  i > 0 && (
                    <button
                      type="button"
                      onClick={() => updateRide({ to: u.stop, legs: [], placeId: near[0]?.id ?? null, notified: [], arrived: false })}
                      className="mt-1 text-[12px] font-semibold text-go"
                    >
                      Get off here instead
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ol>
      )}
      {!ride.to && <p className="text-[13px] text-white/55">Tap “Get off here” on any stop and we&apos;ll buzz you when it&apos;s next.</p>}
    </div>
  );
}

function StatusCard({ phase, ride, nowSec, lost, back }: { phase: ReturnType<typeof ridePhase>; ride: Ride; nowSec: number; lost: boolean; back: boolean }) {
  const target = ride.to ? stationName(ride.to) : null;
  const note =
    phase.kind === "off" ? null : lost ? (
      <div className="mt-1.5 text-[12px] text-white/50">📡 Live signal lost — estimating from the last update.</div>
    ) : back ? (
      <div className="mt-1.5 text-[12px] text-white/50">📡 Live signal back — updated to where your train really is.</div>
    ) : null;
  switch (phase.kind) {
    case "board":
      return (
        <div className={`rounded-3xl p-4 ${phase.arrived ? "pulse-go bg-go text-white" : "bg-night-2 ring-1 ring-night-line"}`}>
          <div className={`text-[13px] font-bold tracking-[0.14em] uppercase ${phase.arrived ? "opacity-90" : "text-white/55"}`}>
            {phase.arrived ? "Board now" : "Your train"}
          </div>
          <div className="mt-1 text-[26px] leading-tight font-bold">
            {phase.arrived ? `Hop on at ${stationName(phase.at)}` : `Arrives at ${stationName(phase.at)} in ${minLabel(phase.eta, nowSec)}`}
          </div>
          <div className={`mt-1 text-sm ${phase.arrived ? "opacity-90" : "text-white/65"}`}>
            {phase.arrived && phase.eta - nowSec > 60 ? `It's at the platform — departs in ${minLabel(phase.eta, nowSec)}. ` : ""}
            {target ? `We'll count down to ${target} and buzz you before it.` : "Pick where you want to get off below."}
          </div>
          {note}
        </div>
      );
    case "stay":
      return (
        <div className="rounded-3xl bg-night-2 p-4 ring-1 ring-night-line">
          <div className="text-[13px] font-bold tracking-[0.14em] text-white/55 uppercase">Stay on</div>
          <div className="mt-1 text-[26px] leading-tight font-bold">
            {phase.stopsLeft} stop{phase.stopsLeft > 1 ? "s" : ""} to {target}
          </div>
          <div className="mt-1 text-sm text-white/65">
            Next: {stationName(phase.next)} · {minLabel(phase.nextEta, nowSec)} — arrive ~{minLabel(phase.targetEta, nowSec)}
          </div>
          {note}
        </div>
      );
    case "ready":
      return (
        <div className="pulse-go rounded-3xl bg-warn p-4 text-white">
          <div className="text-[13px] font-bold tracking-[0.14em] uppercase opacity-90">Get ready</div>
          <div className="mt-1 text-[26px] leading-tight font-bold">Next stop is yours: {target}</div>
          <div className="mt-1 text-sm opacity-90">{minLabel(phase.nextEta, nowSec)} — move toward the doors.</div>
          {note}
        </div>
      );
    case "off":
      return (
        <div className="pulse-go rounded-3xl bg-go p-5 text-white">
          <div className="text-[13px] font-bold tracking-[0.14em] uppercase opacity-90">{stationName(phase.at)}</div>
          <div className="mt-1 text-[34px] leading-none font-black">GET OFF HERE</div>
        </div>
      );
    case "missed":
      return (
        <div className="rounded-3xl bg-[#e5382d] p-4 text-white">
          <div className="text-[13px] font-bold tracking-[0.14em] uppercase opacity-90">Missed it</div>
          <div className="mt-1 text-[22px] leading-tight font-bold">You passed {target ?? "your stop"}</div>
          <div className="mt-1 text-sm opacity-90">
            {phase.next ? <>Get off at {stationName(phase.next)} and ride one stop back.</> : "This train has ended its trip."}
          </div>
        </div>
      );
    case "free":
      return (
        <div className="rounded-3xl bg-night-2 p-4 ring-1 ring-night-line">
          <div className="text-[13px] font-bold tracking-[0.14em] text-white/55 uppercase">Next stop</div>
          <div className="mt-1 text-[26px] leading-tight font-bold">{stationName(phase.next)}</div>
          <div className="mt-1 text-sm text-white/65">{minLabel(phase.nextEta, nowSec)} · pick where you want off below</div>
          {note}
        </div>
      );
  }
}

