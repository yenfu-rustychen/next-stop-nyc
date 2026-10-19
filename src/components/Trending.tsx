"use client";
import { useMemo, useState } from "react";
import { PLACES, type Place } from "@/data/places";
import { hoursLabel, isTrending } from "@/lib/engine";
import { dowOf, fmtDate, nycNow } from "@/lib/time";
import { PlaceArt, priceLabel } from "@/components/ui";

/** Spots in the 🔥 Trending now list today, newest buzz first. */
export const trendingNow = (date = nycNow().date) =>
  PLACES.filter((p) => isTrending(p, date)).sort((a, b) => b.trend!.since.localeCompare(a.trend!.since));

const sinceLabel = (since: string) => fmtDate(since).replace(/^\w+, /, "");

/** "🔥 Trending now · 18 spots" — opens the list. Hidden when nothing's trending. */
export function TrendingCard({ dark, onOpen }: { dark?: boolean; onOpen: () => void }) {
  const list = trendingNow();
  if (!list.length) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full items-center gap-3 rounded-3xl px-4 py-3.5 text-left ${dark ? "bg-[#2a0f1c] text-white ring-1 ring-[#6b1e40]" : "bg-[#2b0d1a] text-white"}`}
    >
      <span className="text-[30px] leading-none">🔥</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold tracking-[0.14em] text-[#ff8fb7] uppercase">Trending now · {list.length} spots</span>
        <span className="block text-[17px] leading-tight font-bold">What NYC is talking about</span>
        <span className="block truncate text-[12px] text-white/65">{list.slice(0, 3).map((p) => p.name).join(" · ")}</span>
      </span>
      <span className="text-xl">→</span>
    </button>
  );
}

const FILTERS = [
  ["all", "All"],
  ["food", "🍜 Eat & drink"],
  ["culture", "🎨 See & do"],
  ["night", "🌙 Night"],
] as const;

/** The full list. PLAN adds a spot to the day; LIVE hands it to "Take me there". */
export function TrendingSheet({
  dark,
  date,
  onClose,
  action,
}: {
  dark?: boolean;
  /** the day being planned (PLAN) or today (LIVE), for opening hours */
  date: string;
  onClose: () => void;
  action: { label: (p: Place) => string; run: (p: Place) => void; enabled?: (p: Place) => boolean };
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const list = useMemo(
    () =>
      trendingNow().filter((p) =>
        filter === "food" ? p.moods.includes("food") || p.moods.includes("coffee") : filter === "culture" ? !p.moods.includes("food") && !p.moods.includes("coffee") : filter === "night" ? p.moods.includes("night") : true,
      ),
    [filter],
  );
  const sub = dark ? "text-white/60" : "text-muted";

  return (
    <div className={`fixed inset-0 z-[1500] flex flex-col ${dark ? "bg-night text-white" : "bg-paper text-ink"}`} role="dialog" aria-label="Trending now">
      <div className="mx-auto w-full max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} className={`rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ${dark ? "bg-night-2 ring-night-line" : "bg-white ring-line"}`}>
            ← Back
          </button>
          <span className={`text-[11px] font-bold tracking-[0.14em] uppercase ${sub}`}>{list.length} spots</span>
        </div>
        <h1 className="mt-4 text-[28px] leading-tight font-bold">🔥 Trending now</h1>
        <p className={`mt-1 text-[14px] ${sub}`}>New openings and the places everyone&apos;s posting about this season.</p>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-3">
          {FILTERS.map(([k, label]) => (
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
        <div className="mx-auto w-full max-w-xl space-y-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          {!list.length && <p className={`py-10 text-center ${sub}`}>Nothing matches — try All.</p>}
          {list.map((p) => {
            const ok = action.enabled ? action.enabled(p) : true;
            return (
              <div key={p.id} className={`overflow-hidden rounded-3xl ${dark ? "bg-night-2 ring-1 ring-night-line" : "bg-white ring-1 ring-line"}`}>
                <PlaceArt id={p.id} name={p.name} className="block aspect-[16/7] w-full" />
                <div className="p-4">
                  <div className="text-[11px] font-bold tracking-[0.12em] text-[#d6336c] uppercase">🔥 Trending since {sinceLabel(p.trend!.since)}</div>
                  <div className="mt-0.5 text-[18px] leading-tight font-bold">{p.name}</div>
                  <div className={`text-[13px] ${sub}`}>
                    {p.hood} · {priceLabel(p.price)} · 🕐 {hoursLabel(p, dowOf(date), date)}
                  </div>
                  <p className="mt-2 text-[14px] leading-snug">
                    <b>Why it&apos;s hot:</b> {p.trend!.why}
                  </p>
                  <p className="mt-1 text-[14px] leading-snug">{p.blurb}</p>
                  <p className={`mt-1 text-[13px] leading-snug ${sub}`}>💡 {p.tip}</p>
                  <button
                    type="button"
                    disabled={!ok}
                    onClick={() => action.run(p)}
                    className={`mt-3 w-full rounded-full py-3 text-[14px] font-bold ${ok ? "bg-go text-white" : dark ? "bg-night text-white/40" : "bg-line text-muted"}`}
                  >
                    {action.label(p)}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
