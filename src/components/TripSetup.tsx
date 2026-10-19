"use client";
import { useState } from "react";
import { MOODS, PLACES, type Mood, type Place } from "@/data/places";
import { MOOD_OF, SUBTYPES } from "@/data/tags";
import { STYLE_VIBE, dayStyle, placeById, type DayStyle, type Prefs, type Where } from "@/lib/engine";
import { addDays, fmtDate, fmtMin, nycNow } from "@/lib/time";
import { Chip, Label, Segmented } from "@/components/ui";
import { LocationPicker } from "@/components/LocationPicker";
import { EventPicker, ScenePicker, SeasonPicker, TrendingPicker } from "@/components/PlanScenes";
import { NycCalendar } from "@/components/NycCalendar";
import { PlaceSearch } from "@/components/PlaceSearch";
import { nextDate } from "@/components/Season";

/**
 * Picked in setup and fitted into the plan: mustSee = curated places (seasonal, trending, scene spots),
 * events = live events (not in the curated list, so they travel as places).
 */
export type SetupValue = { prefs: Prefs; origin: Where; date: string; start: number; end: number; mustSee?: string[]; events?: Place[] };

const INTERESTS: Mood[] = ["food", "shows", "sports", "art", "shopping", "outdoors", "architecture", "hidden", "film", "kids", "night", "coffee", "photo", "iconic", "weird"];
/** Kinds worth offering: only those with at least 3 places, so a pick never comes up empty. */
const KINDS = Object.fromEntries(
  Object.entries(SUBTYPES).map(([mood, list]) => [mood, list!.filter((k) => PLACES.filter((p) => !p.collection && p.tags?.includes(k.id)).length >= 3)]),
) as Partial<Record<Mood, { id: string; label: string }[]>>;

const EVENING = new Set(["broadway", "off-broadway", "comedy", "live-music", "opera-dance", "cocktail", "dive", "rooftop", "karaoke", "late-night"]);

/** A smaller, quieter chip for the second level. */
function SubChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${active ? "bg-[#ff6319] text-white" : "bg-white text-ink ring-1 ring-line"}`}
    >
      {children}
    </button>
  );
}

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
  // times snap to the half-hour choices on screen, so the picker never shows one time while the day uses another
  // (a LIVE detour can leave the day starting at 10:38 PM)
  const snap = (m: number) => Math.min(HOURS[HOURS.length - 1], Math.max(HOURS[0], Math.round(m / 30) * 30));
  const [v, setV] = useState<SetupValue>(() => {
    const date = initial.date && initial.date >= today ? initial.date : today;
    const start = snap(initial.start);
    return { ...initial, date, start, end: Math.max(snap(initial.end), start + 60) };
  });
  const set = (p: Partial<SetupValue>) => setV((x) => ({ ...x, ...p }));
  const setPrefs = (p: Partial<Prefs>) => setV((x) => ({ ...x, prefs: { ...x.prefs, ...p } }));
  // turning an interest off drops its kinds too (no "Chinese" left over without Food)
  const toggleMood = (m: Mood) =>
    v.prefs.moods.includes(m)
      ? setPrefs({ moods: v.prefs.moods.filter((x) => x !== m), tags: (v.prefs.tags ?? []).filter((t) => MOOD_OF[t] !== m) })
      : setPrefs({ moods: [...v.prefs.moods, m] });
  // evening kinds need an evening: picking Broadway on a day that ends at 7 PM stretches it to 11 PM
  const toggleTag = (t: string) =>
    setV((x) => {
      const on = !x.prefs.tags?.includes(t);
      const tags = on ? [...(x.prefs.tags ?? []), t] : (x.prefs.tags ?? []).filter((y) => y !== t);
      return { ...x, prefs: { ...x.prefs, tags }, ...(on && EVENING.has(t) && x.end < 22 * 60 ? { end: 23 * 60 } : {}) };
    });

  const week = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n));
  // a day picked from the calendar can be weeks away: show it as its own chip
  const dates = week.includes(v.date) ? week : [v.date, ...week];
  const [calOpen, setCalOpen] = useState(false);
  const curated = (ids: string[] = []) => ids.filter((id) => !id.startsWith("tm-") && !id.startsWith("parks-") && !id.startsWith("permit-"));
  const pick = {
    origin: v.origin,
    date: v.date,
    start: v.start,
    end: v.end,
    picked: [...(v.mustSee ?? []), ...(v.events ?? []).map((e) => e.id)],
    onToggle: (id: string, event?: Place) =>
      setV((x) =>
        event
          ? { ...x, events: x.events?.some((e) => e.id === id) ? x.events.filter((e) => e.id !== id) : [...(x.events ?? []), event] }
          : { ...x, mustSee: x.mustSee?.includes(id) ? x.mustSee.filter((m) => m !== id) : [...(x.mustSee ?? []), id] },
      ),
  };

  return (
    <div className="space-y-6">
      <section>
        <Label>Starting from</Label>
        <LocationPicker value={v.origin} onChange={(origin) => set({ origin })} />
      </section>

      <section>
        <Label>When</Label>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {dates.map((d) => (
            <Chip
              key={d}
              active={v.date === d}
              onClick={() =>
                set(
                  d === v.date
                    ? {}
                    : {
                        date: d,
                        events: [],
                        mustSee: curated(v.mustSee),
                        // tonight's late start doesn't carry over to a whole new day
                        ...(d !== today && v.start >= 18 * 60 ? { start: 11 * 60, end: Math.max(19 * 60, v.end) } : {}),
                      },
                )
              }
            >
              {d === today ? "Today" : d === week[1] ? "Tomorrow" : week.includes(d) ? fmtDate(d).split(",")[0] + " " + fmtDate(d).split(" ").pop() : fmtDate(d).replace(",", "")}
            </Chip>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCalOpen(true)}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-left ring-1 ring-line"
        >
          <span className="text-[22px]" aria-hidden>
            📅
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold">NYC calendar</span>
            <span className="block truncate text-[12px] text-muted">Parades, holidays and festivals all year — and where to go</span>
          </span>
          <span className="text-muted" aria-hidden>
            →
          </span>
        </button>
        {calOpen && (
          <NycCalendar
            date={v.date}
            picked={v.mustSee ?? []}
            onClose={() => setCalOpen(false)}
            onPlan={(date, ids, start, end) => {
              setV((x) => ({
                ...x,
                date,
                // stretch the day to cover the picks (e.g. an evening parade), on the half hour
                start: start != null ? Math.min(x.start, Math.floor(start / 30) * 30) : x.start,
                end: end != null ? Math.min(Math.max(x.end, Math.ceil(end / 30) * 30), 24 * 60 + 30) : x.end,
                events: date === x.date ? x.events : [],
                mustSee: [...new Set([...(date === x.date ? curated(x.mustSee) : []), ...ids])],
              }));
              setCalOpen(false);
            }}
            onAdd={(p, date) =>
              setV((x) =>
                date !== x.date
                  ? { ...x, date, events: [], mustSee: [p.id] }
                  : { ...x, mustSee: x.mustSee?.includes(p.id) ? x.mustSee.filter((m) => m !== p.id) : [...(x.mustSee ?? []), p.id] },
              )
            }
          />
        )}
        <div className="mt-3 flex items-center gap-2 text-[15px]">
          <select
            value={v.start}
            onChange={(e) => {
              const start = +e.target.value;
              set({ start, end: Math.max(v.end, start + 60) });
            }}
            className="select flex-1 rounded-xl bg-white py-2.5 pr-11 pl-4 ring-1 ring-line"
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
            className="select flex-1 rounded-xl bg-white py-2.5 pr-11 pl-4 ring-1 ring-line"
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

      {/* a specific place you want in the day, found by name */}
      <section>
        <Label>Must-see</Label>
        <PlaceSearch
          date={v.date}
          picked={v.mustSee ?? []}
          onPick={(p) =>
            setV((x) => {
              // a seasonal thing on another day takes you to that day
              const day = p.collection ? nextDate(p, x.date) : x.date;
              if (day && day !== x.date) return { ...x, date: day, events: [], mustSee: [p.id] };
              const has = x.mustSee?.includes(p.id);
              return { ...x, mustSee: has ? x.mustSee!.filter((m) => m !== p.id) : [...(x.mustSee ?? []), p.id] };
            })
          }
        />
        {!!v.mustSee?.length && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {v.mustSee.map((id) => {
              const p = placeById.get(id);
              if (!p) return null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setV((x) => ({ ...x, mustSee: (x.mustSee ?? []).filter((m) => m !== id) }))}
                  aria-label={`Remove ${p.name}`}
                  className="flex max-w-full items-center gap-1.5 rounded-full bg-[#fff1e6] py-1 pr-2 pl-3 text-[13px] font-semibold text-[#b8561b] ring-1 ring-[#f3cfb1]"
                >
                  <span className="truncate">{p.name}</span>
                  <span aria-hidden>✕</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* add to your day: tick anything to include — Build / Rebuild fits it in */}
      <SeasonPicker {...pick} />
      <EventPicker {...pick} />
      <TrendingPicker {...pick} />
      <ScenePicker {...pick} />

      <section>
        <Label>What kind of day?</Label>
        <Segmented
          value={dayStyle(v.prefs.vibe)}
          onChange={(style: DayStyle) => setPrefs({ vibe: STYLE_VIBE[style] })}
          options={[
            { value: "classics", label: "🗽 Classics" },
            { value: "mix", label: "🔀 A mix" },
            { value: "local", label: "🗝 Local finds" },
          ]}
        />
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
        {/* second level: what kind of food / shop / art / park / night out — tap an interest to see its kinds */}
        {INTERESTS.filter((id) => v.prefs.moods.includes(id) && KINDS[id]?.length).map((id) => {
          const m = MOODS.find((x) => x.id === id)!;
          const mine = (v.prefs.tags ?? []).filter((t) => MOOD_OF[t] === id);
          return (
            <div key={id} className="mt-3">
              <div className="mb-1.5 text-[12px] font-semibold text-muted">
                {m.emoji} What kind of {m.label.toLowerCase()}?
              </div>
              <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
                <SubChip active={!mine.length} onClick={() => setPrefs({ tags: (v.prefs.tags ?? []).filter((t) => MOOD_OF[t] !== id) })}>
                  Any
                </SubChip>
                {KINDS[id]!.map((k) => (
                  <SubChip key={k.id} active={mine.includes(k.id)} onClick={() => toggleTag(k.id)}>
                    {k.label}
                  </SubChip>
                ))}
              </div>
            </div>
          );
        })}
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
