"use client";
import { useMemo, useState } from "react";
import { PLACES, type Place } from "@/data/places";
import { MOMENTS, type Moment } from "@/data/seasonal";
import { nextDate, whenLabel } from "@/components/Season";
import { PlaceArt } from "@/components/ui";
import { fmtDate, nycNow } from "@/lib/time";

/**
 * The NYC calendar: every celebration for the next twelve months and where to celebrate it.
 * "Plan this day" sets the day and picks its big events; "+" adds one place (switching to its day).
 */

const monthOf = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const short = (d: string) => fmtDate(d).replace(/^\w+, /, "");

function range(m: Moment) {
  if (m.from === m.to) return fmtDate(m.from);
  return `${short(m.from)} – ${short(m.to)}`;
}

/** The day to plan a celebration: the day most of its events land on (Halloween → the 31st), earliest on a tie; else its first day from today. */
export function momentDay(m: Moment, places: Place[], today = nycNow().date) {
  const count = new Map<string, number>();
  for (const p of places) {
    if (p.kind !== "event" || !p.on) continue;
    // dated nights count; something on every day for weeks says nothing about which day to pick
    const days = p.on.dates ?? (p.on.from === p.on.to ? [p.on.from] : []);
    // a one-night event (the tree lighting) outweighs one night of a 40-night light show
    for (const d of days) if (d >= today) count.set(d, (count.get(d) ?? 0) + 1 / days.length);
  }
  const best = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  if (best) return best;
  const next = places.map((p) => nextDate(p, today)).filter((d): d is string => !!d).sort()[0];
  return next ?? (m.from > today ? m.from : today);
}

/**
 * What "Plan this day" puts in: that day's events, the iconic ones first, never two at the same time
 * (two parades at 6:30 and 7 PM can't both happen), up to three; spots only when there are no events.
 */
function dayPicks(places: Place[], day: string) {
  const onDay = places.filter((p) => nextDate(p, day) === day);
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
  const span = (p: Place) => {
    const h = p.week?.[dow];
    return h ? ([Math.round(h[0] * 60), Math.round(h[0] * 60) + p.mins] as const) : null;
  };
  const events = onDay.filter((p) => p.kind === "event").sort((a, b) => +b.moods.includes("iconic") - +a.moods.includes("iconic"));
  const chosen: Place[] = [];
  for (const p of events.length ? events : onDay) {
    if (chosen.length === 3) break;
    const s = span(p);
    // a long-running thing (open all day) never blocks; timed ones need a 30-min gap to get between them
    const clash = s && p.mins < 240 && chosen.some((c) => {
      const t = span(c);
      return t && c.mins < 240 && s[0] < t[1] + 30 && t[0] < s[1] + 30;
    });
    if (!clash) chosen.push(p);
  }
  const spans = chosen.map(span).filter((x): x is readonly [number, number] => !!x && x[1] - x[0] < 240);
  return {
    ids: chosen.map((p) => p.id),
    start: spans.length ? Math.min(...spans.map((x) => x[0])) : undefined,
    end: spans.length ? Math.max(...spans.map((x) => x[1])) : undefined,
  };
}

export function NycCalendar({
  date,
  picked,
  onPlan,
  onAdd,
  onClose,
}: {
  date: string;
  picked: string[];
  /** start/end (minutes) stretch the day so the picks fit */
  onPlan: (date: string, ids: string[], start?: number, end?: number) => void;
  onAdd: (p: Place, date: string) => void;
  onClose: () => void;
}) {
  const today = nycNow().date;
  const [open, setOpen] = useState<string | null>(null);

  const months = useMemo(() => {
    const list = MOMENTS.filter((m) => m.to >= today)
      .map((m) => ({ m, places: PLACES.filter((p) => p.moment === m.id && nextDate(p, today)) }))
      .filter((x) => x.places.length)
      .sort((a, b) => (a.m.from > today ? a.m.from : today).localeCompare(b.m.from > today ? b.m.from : today) || a.m.to.localeCompare(b.m.to));
    const by = new Map<string, typeof list>();
    for (const x of list) {
      const k = monthOf(x.m.from > today ? x.m.from : today);
      by.set(k, [...(by.get(k) ?? []), x]);
    }
    return [...by.entries()];
  }, [today]);

  return (
    <div className="fixed inset-0 z-[3000] flex flex-col bg-paper text-ink" role="dialog" aria-label="NYC calendar">
      <div className="sign flex shrink-0 items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 text-white">
        <div>
          <div className="text-[11px] font-bold tracking-[0.16em] text-white/60 uppercase">NYC calendar</div>
          <div className="text-[17px] font-bold">What&apos;s on, and where to go</div>
        </div>
        <button type="button" onClick={onClose} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
          Close
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          {months.map(([month, items]) => (
            <section key={month} className="mt-5">
              <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">{month}</div>
              <div className="space-y-3">
                {items.map(({ m, places }) => {
                  const day = momentDay(m, places, today);
                  const expanded = open === m.id;
                  const shown = expanded ? places : places.slice(0, 3);
                  return (
                    <article key={m.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
                      <div className="p-3.5">
                        <div className="flex items-start gap-3">
                          <div className="text-[28px] leading-none" aria-hidden>
                            {m.emoji}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[16px] leading-tight font-bold">{m.name}</h3>
                            <div className="mt-0.5 text-[12px] font-semibold text-[#b8561b]">{range(m)}</div>
                          </div>
                        </div>
                        <p className="mt-2 text-[13px] leading-snug text-muted">{m.blurb}</p>
                      </div>
                      <ul className="border-t border-line">
                        {shown.map((p) => {
                          const on = picked.includes(p.id) && date === nextDate(p, today);
                          return (
                            <li key={p.id} className="flex items-center gap-3 border-b border-line px-3.5 py-2.5 last:border-b-0">
                              <PlaceArt id={p.id} name={p.name} art={p.art} className="h-12 w-12 shrink-0 rounded-xl" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[14px] font-semibold">{p.name}</div>
                                <div className="truncate text-[12px] text-muted">
                                  {p.hood} · {whenLabel(p, today)}
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-pressed={on}
                                aria-label={on ? `Remove ${p.name}` : `Add ${p.name} to that day`}
                                onClick={() => onAdd(p, nextDate(p, today)!)}
                                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[15px] font-bold ${on ? "bg-[#e8762b] text-white" : "bg-paper text-ink ring-1 ring-line"}`}
                              >
                                {on ? "✓" : "+"}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="flex items-center justify-between gap-2 border-t border-line px-3.5 py-2.5">
                        {places.length > 3 ? (
                          <button type="button" onClick={() => setOpen(expanded ? null : m.id)} className="text-[13px] font-semibold text-muted">
                            {expanded ? "Show less" : `All ${places.length} places`}
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const { ids, start, end } = dayPicks(places, day);
                            onPlan(day, ids, start, end);
                          }}
                          className="rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-white"
                        >
                          Plan {day === today ? "today" : fmtDate(day).split(",")[0] + " " + short(day)} →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          {!months.length && <p className="mt-8 text-center text-muted">Nothing on the calendar yet.</p>}
        </div>
      </div>
    </div>
  );
}
