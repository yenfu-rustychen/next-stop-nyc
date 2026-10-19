"use client";
import { PLACES, type CollectionId, type Place } from "@/data/places";
import { COLLECTIONS } from "@/data/seasonal";
import { onDate } from "@/lib/engine";
import { addDays, dowOf, fmtDate, fmtMin, nycNow } from "@/lib/time";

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
