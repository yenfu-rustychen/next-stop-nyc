"use client";
import { useMemo, useState } from "react";
import type { NycEvent } from "@/app/api/events/route";
import { addEvent } from "@/lib/actions";
import { eventArt, eventPlace, useEvents } from "@/lib/events";
import { placeById } from "@/lib/engine";
import { useTrip, type TripState } from "@/lib/store";
import { meters } from "@/lib/subway";
import { fmtDate, fmtMin } from "@/lib/time";
import { PlaceArt } from "@/components/ui";

type Fit = { e: NycEvent; m: number; near: string };

/** Evening events up to this long after the plan ends still fit ("end the day at a show"); adding one extends the day. */
const AFTER_MIN = 180;

/** Live events on the plan's day, during it (or just after), within ~40 min on foot of a stop (or the start). */
function fitting(events: NycEvent[], trip: TripState): Fit[] {
  const anchors = [
    { lat: trip.origin.lat, lon: trip.origin.lon, name: trip.origin.label },
    ...trip.stops.map((s) => placeById.get(s.placeId)).filter((p) => !!p).map((p) => ({ lat: p!.lat, lon: p!.lon, name: p!.name })),
  ];
  return events
    .filter((e) => e.date === trip.date && (e.start == null || (e.start >= trip.start && e.start <= trip.end + AFTER_MIN)))
    .map((e) => {
      const best = anchors.reduce((b, a) => {
        const m = meters(a.lat, a.lon, e.lat, e.lon);
        return m < b.m ? { m, near: a.name } : b;
      }, { m: Infinity, near: "" });
      return { e, ...best };
    })
    .filter((x) => x.m <= 3000)
    // timed events first (soonest), then all-day ones
    .sort((a, b) => (a.e.start ?? 9999) - (b.e.start ?? 9999) || a.m - b.m);
}

export function useDayEvents() {
  const trip = useTrip();
  const events = useEvents(trip.date);
  const stopsKey = trip.stops.map((s) => s.placeId).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => fitting(events, trip), [events, trip.date, trip.start, trip.end, stopsKey, trip.origin.lat, trip.origin.lon]);
}

/** "🎟 12 events fit your day" — opens the list. Hidden when nothing fits (or the day is past next week). */
export function EventsCard({ onOpen }: { onOpen: () => void }) {
  const list = useDayEvents();
  if (!list.length) return null;
  const names = list.slice(0, 2).map((x) => x.e.title);
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-3xl bg-white px-4 py-3.5 text-left ring-1 ring-line">
      <span className="text-[28px] leading-none">🎟</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold tracking-[0.14em] text-go uppercase">Happening on your day</span>
        <span className="block text-[17px] leading-tight font-bold">
          {list.length} event{list.length > 1 ? "s" : ""} fit your day
        </span>
        <span className="block truncate text-[12px] text-muted">{names.join(" · ")}</span>
      </span>
      <span className="text-xl">→</span>
    </button>
  );
}

const FILTERS = [
  ["all", "All"],
  ["free", "🆓 Free"],
  ["kids", "🧸 Kids"],
  ["shows", "🎭 Shows & music"],
  ["outdoors", "🌳 Outdoors"],
] as const;

const isShow = (e: NycEvent) => e.source === "ticketmaster" || /concert|music|dance|theat|film|comedy|perform/i.test(e.category);

/** Full list of events that fit the plan's day; "Add to my day" locks one in at its time. */
export function EventsSheet({ onClose }: { onClose: () => void }) {
  const trip = useTrip();
  const all = useDayEvents();
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const list = all.filter(({ e }) =>
    filter === "free" ? e.free : filter === "kids" ? e.kids : filter === "shows" ? isShow(e) : filter === "outdoors" ? e.source === "parks" && !isShow(e) : true,
  );
  const inPlan = new Set(trip.stops.map((s) => s.placeId));

  return (
    <div className="fixed inset-0 z-[1500] flex flex-col bg-paper text-ink" role="dialog" aria-label="Events on your day">
      <div className="mx-auto w-full max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} className="rounded-full bg-white px-3.5 py-2 text-sm font-semibold ring-1 ring-line">
            ← Back
          </button>
          <span className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">{list.length} events</span>
        </div>
        <h1 className="mt-4 text-[28px] leading-tight font-bold">🎟 Happening on {fmtDate(trip.date)}</h1>
        <p className="mt-1 text-[14px] text-muted">Shows, park events and festivals near your stops, during your day.</p>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-3">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 ${filter === k ? "bg-ink text-white ring-ink" : "bg-white ring-line"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-xl space-y-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          {!list.length && <p className="py-10 text-center text-muted">Nothing matches — try All.</p>}
          {list.map(({ e, m, near }) => {
            const added = inPlan.has(e.id);
            return (
              <div key={e.id} className="flex gap-3 rounded-3xl bg-white p-3 ring-1 ring-line">
                <PlaceArt id={e.id} name={e.title} art={eventArt(e)} className="h-20 w-20 shrink-0 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold tracking-[0.1em] text-[#e8762b] uppercase">
                    {e.start != null && e.start >= trip.end ? "After your plan · " : ""}
                    {e.times && e.times.length > 1
                      ? `${fmtMin(e.times[0])}–${fmtMin(e.times[e.times.length - 1])} · ${e.times.length} entry times`
                      : `${e.start == null ? "All day" : fmtMin(e.start)}${e.end && e.start != null ? `–${fmtMin(e.end)}` : ""}`}{" "}
                    · {e.category}
                  </div>
                  <div className="text-[15px] leading-tight font-bold">{e.title}</div>
                  <div className="mt-0.5 truncate text-[12px] text-muted">
                    {e.venue} · {Math.max(1, Math.round((m * 1.3) / 80))} min walk from {near}
                    {e.free ? " · Free" : e.priceFrom ? ` · from $${Math.round(e.priceFrom)}` : ""}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => {
                        // a fixed show locks at its time; timed-entry exhibits go wherever they fit the day
                        addEvent(eventPlace(e), trip.date, !!e.times && e.times.length > 1);
                        onClose();
                      }}
                      className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold ${added ? "bg-line text-muted" : "bg-go text-white"}`}
                    >
                      {added ? "In your plan ✓" : "Add to my day"}
                    </button>
                    <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-[#1f6fd1]">
                      Details ↗
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
