"use client";
import { useMemo, useState } from "react";
import { PLACES, type CollectionId, type Place } from "@/data/places";
import { COLLECTIONS } from "@/data/seasonal";
import { onDate } from "@/lib/engine";
import { addDays, dowOf, fmtDate, fmtMin, nycNow } from "@/lib/time";
import { PlaceArt, priceLabel } from "@/components/ui";

const md = (date: string) => date.slice(5);
const inWindow = (date: string, w: { from: string; to: string }) =>
  w.from <= w.to ? md(date) >= w.from && md(date) <= w.to : md(date) >= w.from || md(date) <= w.to;

/** The collection in season on `date` that still has something coming up. */
export function activeCollection(date = nycNow().date) {
  return COLLECTIONS.find((c) => inWindow(date, c.show) && itemsOf(c.id).some((p) => nextDate(p, date)));
}

export const itemsOf = (id: CollectionId) => PLACES.filter((p) => p.collection === id);

/** The next day (from `from`, inclusive) this item is on, or null if it's over. */
export function nextDate(p: Place, from = nycNow().date): string | null {
  if (!p.on) return from;
  if (p.on.dates) return [...p.on.dates].sort().find((d) => d >= from) ?? null;
  for (let d = from > p.on.from ? from : p.on.from; d <= p.on.to; d = addDays(d, 1)) if (onDate(p, d)) return d;
  return null;
}

const hoursText = (h: [number, number]) => `${fmtMin(Math.round(h[0] * 60))}–${fmtMin(Math.round((h[1] % 24) * 60))}`;
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Sat, Oct 31 · 7 PM–11 PM" or "Daily until Nov 1 · 4 PM–8 PM". */
export function whenLabel(p: Place, from = nycNow().date) {
  const next = nextDate(p, from);
  if (!next) return "Over for this year";
  const h = p.week?.[dowOf(next)];
  const time = h ? ` · ${hoursText(h)}` : "";
  if (p.on?.dates?.length === 1 || p.kind === "event" && p.on?.from === p.on?.to) return `${fmtDate(next)}${time}`;
  if (p.on?.dates) return `${p.on.dates.length} nights, next ${fmtDate(next)}${time}`;
  const days = p.on?.days && p.on.days.length < 7 ? p.on.days.map((d) => DAY[d]).join(", ") : "Daily";
  const starts = p.on && p.on.from > from ? `from ${fmtDate(p.on.from)} ` : "";
  return `${days} ${starts}until ${fmtDate(p.on!.to)}${time}`;
}

/** Banner for the collection in season: opens the full list. */
export function SeasonCard({ dark, onOpen }: { dark?: boolean; onOpen: (id: CollectionId) => void }) {
  const c = activeCollection();
  if (!c) return null;
  const n = itemsOf(c.id).filter((p) => nextDate(p)).length;
  return (
    <button
      type="button"
      onClick={() => onOpen(c.id)}
      className={`flex w-full items-center gap-3 rounded-3xl px-4 py-3.5 text-left ${dark ? "bg-[#2a1608] text-white ring-1 ring-[#6b3410]" : "bg-[#1a1208] text-white"}`}
    >
      <span className="text-[30px] leading-none">{c.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold tracking-[0.14em] text-[#ffb46b] uppercase">In season · {n} things</span>
        <span className="block text-[17px] leading-tight font-bold">{c.title}</span>
        <span className="block truncate text-[12px] text-white/65">{c.tagline}</span>
      </span>
      <span className="text-xl">→</span>
    </button>
  );
}

/**
 * Full list for a collection, soonest first. In PLAN each item can be added to the day;
 * in LIVE it hands the place to "Take me there".
 */
export function CollectionSheet({
  id,
  dark,
  onClose,
  action,
  extra = [],
}: {
  id: CollectionId;
  dark?: boolean;
  onClose: () => void;
  /** live events for this collection (e.g. NYC Parks Halloween events) — LIVE only, they aren't plan places */
  extra?: Place[];
  action: { label: (p: Place, next: string) => string; run: (p: Place, next: string) => void; enabled?: (p: Place, next: string) => boolean };
}) {
  const c = COLLECTIONS.find((x) => x.id === id)!;
  const today = nycNow().date;
  const [filter, setFilter] = useState<"all" | "today" | "kids" | "free">("all");
  const items = useMemo(
    () =>
      [...itemsOf(id), ...extra]
        .map((p) => ({ p, next: nextDate(p, today) }))
        .filter((x): x is { p: Place; next: string } => !!x.next)
        .filter(({ p, next }) => (filter === "today" ? next === today : filter === "kids" ? p.moods.includes("kids") : filter === "free" ? p.price === 0 : true))
        .sort((a, b) => a.next.localeCompare(b.next) || a.p.name.localeCompare(b.p.name)),
    [id, today, filter, extra],
  );
  const groups = [
    { label: "Today", list: items.filter((x) => x.next === today) },
    { label: "This week", list: items.filter((x) => x.next > today && x.next <= addDays(today, 6)) },
    { label: "Coming up", list: items.filter((x) => x.next > addDays(today, 6)) },
  ].filter((g) => g.list.length);
  const ink = dark ? "text-white" : "text-ink";
  const sub = dark ? "text-white/60" : "text-muted";

  return (
    <div className={`fixed inset-0 z-[1500] flex flex-col ${dark ? "bg-night" : "bg-paper"} ${ink}`} role="dialog" aria-label={c.title}>
      <div className="mx-auto w-full max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} className={`rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ${dark ? "bg-night-2 ring-night-line" : "bg-white ring-line"}`}>
            ← Back
          </button>
          <span className={`text-[11px] font-bold tracking-[0.14em] uppercase ${sub}`}>{items.length} things</span>
        </div>
        <h1 className="mt-4 text-[28px] leading-tight font-bold">
          {c.emoji} {c.title}
        </h1>
        <p className={`mt-1 text-[14px] ${sub}`}>{c.tagline}</p>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-3">
          {(
            [
              ["all", "All"],
              ["today", "Today"],
              ["kids", "🧸 Kids"],
              ["free", "🆓 Free"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 ${
                filter === k ? (dark ? "bg-white text-black ring-white" : "bg-ink text-white ring-ink") : dark ? "ring-night-line" : "bg-white ring-line"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-xl space-y-5 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          {!groups.length && <p className={`py-10 text-center ${sub}`}>Nothing matches — try All.</p>}
          {groups.map((g) => (
            <section key={g.label}>
              <div className={`mb-2 text-[11px] font-bold tracking-[0.14em] uppercase ${sub}`}>{g.label}</div>
              <div className="space-y-3">
                {g.list.map(({ p, next }) => {
                  const ok = action.enabled ? action.enabled(p, next) : true;
                  return (
                    <div key={p.id} className={`overflow-hidden rounded-3xl ${dark ? "bg-night-2 ring-1 ring-night-line" : "bg-white ring-1 ring-line"}`}>
                      <PlaceArt id={p.id} name={p.name} art={p.art} className="block aspect-[16/7] w-full" />
                      <div className="p-4">
                        <div className="text-[11px] font-bold tracking-[0.12em] text-[#e8762b] uppercase">{whenLabel(p, today)}</div>
                        <div className="mt-0.5 text-[18px] leading-tight font-bold">{p.name}</div>
                        <div className={`text-[13px] ${sub}`}>
                          {p.hood} · {priceLabel(p.price)}
                          {p.moods.includes("kids") ? " · 🧸 kid-friendly" : ""}
                        </div>
                        <p className="mt-2 text-[14px] leading-snug">{p.blurb}</p>
                        <p className={`mt-1 text-[13px] leading-snug ${sub}`}>💡 {p.tip}</p>
                        <button
                          type="button"
                          disabled={!ok}
                          onClick={() => action.run(p, next)}
                          className={`mt-3 w-full rounded-full py-3 text-[14px] font-bold ${ok ? "bg-go text-white" : dark ? "bg-night text-white/40" : "bg-line text-muted"}`}
                        >
                          {action.label(p, next)}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
