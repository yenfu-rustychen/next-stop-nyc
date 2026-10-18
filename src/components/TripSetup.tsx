"use client";
import { useState } from "react";
import { MOODS, type Mood } from "@/data/places";
import { AUDIENCE_PRESETS, type Audience, type Prefs, type Where } from "@/lib/engine";
import { addDays, fmtDate, fmtMin, nycNow } from "@/lib/time";
import { Chip, Label, Segmented } from "@/components/ui";
import { LocationPicker } from "@/components/LocationPicker";

export type SetupValue = { prefs: Prefs; origin: Where; date: string; start: number; end: number };

const INTERESTS: Mood[] = ["food", "art", "shopping", "outdoors", "architecture", "hidden", "film", "kids", "night", "coffee", "photo", "iconic", "weird"];
const HOURS = Array.from({ length: 36 }, (_, i) => 7 * 60 + i * 30); // 7:00 → 0:30

/** Trip context: asked once, editable any time. */
export function TripSetup({
  initial,
  onSubmit,
  submitLabel,
  secondary,
}: {
  initial: SetupValue;
  onSubmit: (v: SetupValue) => void;
  submitLabel: string;
  secondary?: { label: string; onClick: (v: SetupValue) => void };
}) {
  const today = nycNow().date;
  const [v, setV] = useState<SetupValue>({ ...initial, date: initial.date && initial.date >= today ? initial.date : today });
  const set = (p: Partial<SetupValue>) => setV((x) => ({ ...x, ...p }));
  const setPrefs = (p: Partial<Prefs>) => setV((x) => ({ ...x, prefs: { ...x.prefs, ...p } }));
  const toggleMood = (m: Mood) =>
    setPrefs({ moods: v.prefs.moods.includes(m) ? v.prefs.moods.filter((x) => x !== m) : [...v.prefs.moods, m] });

  const dates = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n));

  return (
    <div className="space-y-6">
      <section>
        <Label>You are</Label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["visitor", "🧳", "Visiting NYC", "The classics, made easy"],
              ["local", "🗽", "A New Yorker", "New spots & hidden corners"],
            ] as const
          ).map(([a, emoji, title, sub]) => {
            const on = (v.prefs.audience ?? "visitor") === a;
            return (
              <button
                key={a}
                type="button"
                aria-pressed={on}
                onClick={() => !on && setPrefs({ audience: a as Audience, ...AUDIENCE_PRESETS[a as Audience] })}
                className={`rounded-2xl px-3.5 py-3 text-left ring-1 transition-colors ${on ? "bg-ink text-white ring-ink" : "bg-white ring-line"}`}
              >
                <span className="block text-[15px] font-bold">
                  {emoji} {title}
                </span>
                <span className={`block text-[12px] ${on ? "text-white/70" : "text-muted"}`}>{sub}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <Label>Starting from</Label>
        <LocationPicker value={v.origin} onChange={(origin) => set({ origin })} />
      </section>

      <section>
        <Label>When</Label>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {dates.map((d, i) => (
            <Chip key={d} active={v.date === d} onClick={() => set({ date: d })}>
              {i === 0 ? "Today" : i === 1 ? "Tomorrow" : fmtDate(d).split(",")[0] + " " + fmtDate(d).split(" ").pop()}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 text-[15px]">
          <select
            value={v.start}
            onChange={(e) => {
              const start = +e.target.value;
              set({ start, end: Math.max(v.end, start + 60) });
            }}
            className="flex-1 rounded-xl bg-white px-3 py-2.5 ring-1 ring-line"
            aria-label="Start time"
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {fmtMin(h)}
              </option>
            ))}
          </select>
          <span className="text-muted">to</span>
          <select
            value={v.end}
            onChange={(e) => set({ end: +e.target.value })}
            className="flex-1 rounded-xl bg-white px-3 py-2.5 ring-1 ring-line"
            aria-label="End time"
          >
            {HOURS.filter((h) => h > v.start).map((h) => (
              <option key={h} value={h}>
                {fmtMin(h)}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section>
        <Label>Into</Label>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((id) => {
            const m = MOODS.find((x) => x.id === id)!;
            return (
              <Chip key={id} active={v.prefs.moods.includes(id)} onClick={() => toggleMood(id)}>
                {m.emoji} {m.label}
              </Chip>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label>Budget per stop</Label>
          <Segmented
            value={v.prefs.budget}
            onChange={(budget) => setPrefs({ budget })}
            options={[
              { value: 0, label: "Free" },
              { value: 1, label: "$" },
              { value: 2, label: "$$" },
              { value: 3, label: "$$$" },
            ]}
          />
        </div>
        <div>
          <Label>Walking</Label>
          <Segmented
            value={v.prefs.walk}
            onChange={(walk) => setPrefs({ walk })}
            options={[
              { value: "less", label: "Less" },
              { value: "some", label: "Some" },
              { value: "lots", label: "Lots" },
            ]}
          />
        </div>
      </section>

      <section>
        <Label>Who&apos;s going</Label>
        <Segmented
          value={v.prefs.who}
          onChange={(who) => setPrefs({ who })}
          options={[
            { value: "solo", label: "Solo" },
            { value: "couple", label: "Couple" },
            { value: "friends", label: "Friends" },
            { value: "family", label: "Family" },
          ]}
        />
      </section>

      <section>
        <Label>Vibe</Label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={v.prefs.vibe}
          onChange={(e) => setPrefs({ vibe: +e.target.value })}
          className="w-full accent-black"
          aria-label="Tourist classics to local discoveries"
        />
        <div className="mt-1 flex justify-between text-xs font-medium text-muted">
          <span>Tourist classics</span>
          <span>Local discoveries</span>
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex gap-2 bg-gradient-to-t from-paper via-paper to-transparent px-4 pt-6 pb-[max(12px,calc(env(safe-area-inset-bottom)-8px))]">
        {secondary && (
          <button
            type="button"
            onClick={() => secondary.onClick(v)}
            className="flex-1 rounded-full bg-night px-4 py-4 text-[15px] font-bold whitespace-nowrap text-white"
          >
            {secondary.label}
          </button>
        )}
        <button
          type="button"
          onClick={() => onSubmit(v)}
          className="flex-1 rounded-full bg-go px-4 py-4 text-[15px] font-bold whitespace-nowrap text-white"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
