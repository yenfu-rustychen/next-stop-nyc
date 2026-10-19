"use client";
import { useMemo, type ReactNode } from "react";
import { PLACES, type Place } from "@/data/places";
import { COLLECTIONS } from "@/data/seasonal";
import { eventArt, eventPlace, useEvents } from "@/lib/events";
import { isTemporarilyClosed, isTrending, onDate } from "@/lib/engine";
import { meters } from "@/lib/subway";
import { dowOf, fmtDate, fmtMin } from "@/lib/time";
import { Label, PlaceArt } from "@/components/ui";
import { activeCollection } from "@/components/Season";

/**
 * Edit trip's "add to your day" sections — 🎃 seasonal, 🎟 events, 🔥 trending, 🎬 scene spots.
 * Tick any to include; Build / Rebuild my day fits each in (timed events at their time, the rest
 * next to the nearest stop while open).
 */

type Item = { id: string; kicker: string; name: string; sub: string; art?: string };

/** A horizontal strip of pickable cards. */
function PickStrip({ title, items, picked, onToggle, accent }: { title: ReactNode; items: Item[]; picked: Set<string>; onToggle: (id: string) => void; accent: string }) {
  if (!items.length) return null;
  const n = items.filter((i) => picked.has(i.id)).length;
  return (
    <section>
      <div className="flex items-baseline justify-between">
        <Label>{title}</Label>
        <span className="text-[11px] text-muted">{n ? `${n} picked` : "tap to include"}</span>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        {items.map((it) => {
          const on = picked.has(it.id);
          return (
            <button
              key={it.id}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(it.id)}
              style={on ? { borderColor: accent } : undefined}
              className={`w-36 shrink-0 overflow-hidden rounded-2xl border-2 text-left transition-colors ${on ? "bg-[#fff8ef]" : "border-line bg-white"}`}
            >
              <span className="relative block">
                <PlaceArt id={it.id} name={it.name} art={it.art} className="block h-20 w-full" />
                <span
                  style={on ? { background: accent } : undefined}
                  className={`absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full text-[13px] font-bold ${on ? "text-white" : "bg-white/90 text-ink"}`}
                >
                  {on ? "✓" : "+"}
                </span>
              </span>
              <span className="block p-2">
                <span className="block truncate text-[11px] font-bold tracking-[0.06em] uppercase" style={{ color: accent }}>
                  {it.kicker}
                </span>
                <span className="block truncate text-[12px] font-semibold">{it.name}</span>
                <span className="block truncate text-[11px] text-muted">{it.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const dist = (m: number) => (m < 1000 ? `${Math.round(m / 50) * 50} m` : `${(m / 1609).toFixed(1)} mi`);
const day = (date: string) => fmtDate(date).split(",")[0];

type Props = {
  origin: { lat: number; lon: number };
  date: string;
  start: number;
  end: number;
  /** ids of picked places (seasonal, trending, scene spots) and live events */
  picked: string[];
  /** live events pass their Place along (they aren't in the curated list) */
  onToggle: (id: string, event?: Place) => void;
};

/** 🎃 Seasonal items on the chosen day (Halloween now, holidays from mid-November). */
export function SeasonPicker({ origin, date, picked, onToggle }: Props) {
  const c = activeCollection(date);
  const items = useMemo(
    () =>
      !c
        ? []
        : PLACES.filter((p) => p.collection === c.id && onDate(p, date))
            .map((p) => ({ p, m: meters(origin.lat, origin.lon, p.lat, p.lon), h: p.week?.[dowOf(date)] }))
            .sort((a, b) => (a.h?.[0] ?? 99) - (b.h?.[0] ?? 99) || a.m - b.m)
            .map(({ p, m, h }): Item => ({
              id: p.id,
              kicker: h ? `${p.kind === "event" ? "" : "From "}${fmtMin(Math.round(h[0] * 60))}` : "Time TBA",
              name: p.name,
              sub: `${p.hood} · ${dist(m)}`,
            })),
    [c, date, origin.lat, origin.lon],
  );
  if (!c) return null;
  const meta = COLLECTIONS.find((x) => x.id === c.id)!;
  return <PickStrip title={`${meta.emoji} ${meta.title} · ${day(date)}`} items={items} picked={new Set(picked)} onToggle={(id) => onToggle(id)} accent="#e8762b" />;
}

/** 🎟 Live events on the chosen day near the start, during the day or up to 3 h after. */
export function EventPicker({ origin, date, start, end, picked, onToggle }: Props) {
  const events = useEvents(date);
  const list = useMemo(
    () =>
      events
        .filter((e) => e.start == null || (e.start >= start && e.start <= end + 180))
        .map((e) => ({ e, m: meters(origin.lat, origin.lon, e.lat, e.lon) }))
        .filter((x) => x.m <= 4000)
        .sort((a, b) => (a.e.start ?? 9999) - (b.e.start ?? 9999) || a.m - b.m)
        .slice(0, 30),
    [events, start, end, origin.lat, origin.lon],
  );
  const items = list.map(({ e, m }): Item => ({
    id: e.id,
    kicker: e.times && e.times.length > 1 ? `${fmtMin(e.times[0])}–${fmtMin(e.times[e.times.length - 1])}` : e.start == null ? "All day" : fmtMin(e.start),
    name: e.title,
    sub: `${e.venue} · ${dist(m)}${e.free ? " · Free" : ""}`,
    art: eventArt(e),
  }));
  return (
    <PickStrip
      title={`🎟 Events · ${day(date)}`}
      items={items}
      picked={new Set(picked)}
      onToggle={(id) => {
        const e = list.find((x) => x.e.id === id)?.e;
        if (e) onToggle(id, eventPlace(e));
      }}
      accent="#1e9e5a"
    />
  );
}

/** 🔥 Trending spots open on the chosen day, nearest first. */
export function TrendingPicker({ origin, date, picked, onToggle }: Props) {
  const items = useMemo(
    () =>
      PLACES.filter((p) => isTrending(p, date) && (!p.week || p.week[dowOf(date)]))
        .map((p) => ({ p, m: meters(origin.lat, origin.lon, p.lat, p.lon) }))
        .sort((a, b) => a.m - b.m)
        .map(({ p, m }): Item => ({ id: p.id, kicker: "🔥 Trending", name: p.name, sub: `${p.hood} · ${dist(m)}` })),
    [date, origin.lat, origin.lon],
  );
  return <PickStrip title="🔥 Trending now" items={items} picked={new Set(picked)} onToggle={(id) => onToggle(id)} accent="#d6336c" />;
}

/** 🎬 Film & TV locations, closest to the start first. */
export function ScenePicker({ origin, date, picked, onToggle }: Props) {
  const items = useMemo(
    () =>
      PLACES.filter((p) => p.screen && !isTemporarilyClosed(p, date))
        .map((p) => ({ p, m: meters(origin.lat, origin.lon, p.lat, p.lon) }))
        .sort((a, b) => a.m - b.m)
        .map(({ p, m }): Item => ({ id: p.id, kicker: p.screen![0].title, name: p.name, sub: `${dist(m)} from start` })),
    [date, origin.lat, origin.lon],
  );
  return <PickStrip title="🎬 Scene spots · as seen in" items={items} picked={new Set(picked)} onToggle={(id) => onToggle(id)} accent="#b5651d" />;
}
