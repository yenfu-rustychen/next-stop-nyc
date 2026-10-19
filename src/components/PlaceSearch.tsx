"use client";
import { useMemo, useState } from "react";
import { PLACES, type Place } from "@/data/places";
import { SUBTYPES } from "@/data/tags";
import { nextDate } from "@/components/Season";
import { PlaceArt } from "@/components/ui";
import { fmtDate, nycNow } from "@/lib/time";

/** Every kind's label by id ("pizza" → "Pizza"), so "jazz" or "vintage" finds places of that kind. */
const KIND_LABEL: Record<string, string> = Object.fromEntries(Object.values(SUBTYPES).flatMap((l) => l!.map((k) => [k.id, k.label])));

// "Aimé", "Katz's" and "katz" should all match
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "");

/** Places matching `q`, best first: name, then start of a word in the name, then neighborhood and kind. */
export function searchPlaces(q: string, date = nycNow().date, n = 8): Place[] {
  const s = norm(q).trim();
  if (s.length < 2) return [];
  return PLACES.filter((p) => !p.collection || nextDate(p, date)) // seasonal things that are over for the year drop out
    .map((p) => {
      const name = norm(p.name);
      const kinds = (p.tags ?? []).map((t) => norm(KIND_LABEL[t] ?? t)).join(" ");
      const score =
        name.startsWith(s) ? 100
        : name.split(" ").some((w) => w.startsWith(s)) ? 80
        : name.includes(s) ? 60
        : norm(p.hood).includes(s) ? 30
        : kinds.includes(s) ? 25
        : norm(p.blurb).includes(s) ? 10
        : 0;
      return { p, score: score + (p.moods.includes("iconic") ? 2 : 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name))
    .slice(0, n)
    .map((x) => x.p);
}

/** "Upper East Side · Broadway" — where it is, and what kind of thing, at a glance. */
function subline(p: Place, date: string) {
  const kind = p.tags?.[0] ? KIND_LABEL[p.tags[0]] : null;
  const when = p.collection ? nextDate(p, date) : null;
  return [p.hood, kind, when && when !== date ? `next ${fmtDate(when).replace(",", "")}` : null].filter(Boolean).join(" · ");
}

/**
 * Find any place by name — "statue", "hamilton", "katz" — and pick it.
 * `picked` marks what's already in; `dark` for the LIVE / plan-card styling.
 */
export function PlaceSearch({
  date,
  picked = [],
  onPick,
  dark,
  placeholder = "Search a place: Statue of Liberty, Hamilton, Katz's…",
  autoFocus,
}: {
  date: string;
  picked?: string[];
  onPick: (p: Place) => void;
  dark?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const results = useMemo(() => searchPlaces(q, date), [q, date]);
  const box = dark ? "bg-white/10 text-white ring-white/15 placeholder:text-white/40" : "bg-white ring-line placeholder:text-muted";
  return (
    <div>
      <div className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 ring-1 ${box}`}>
        <span aria-hidden>🔎</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label="Search for a place"
          autoFocus={autoFocus}
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Clear search" className={dark ? "text-white/50" : "text-muted"}>
            ✕
          </button>
        )}
      </div>
      {q.trim().length >= 2 && (
        <ul className={`mt-2 overflow-hidden rounded-2xl ring-1 ${dark ? "bg-white/5 ring-white/10" : "bg-white ring-line"}`}>
          {results.length ? (
            results.map((p) => {
              const on = picked.includes(p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(p);
                      setQ("");
                    }}
                    className={`flex w-full items-center gap-3 px-3 py-2 text-left ${dark ? "hover:bg-white/10" : "hover:bg-paper"}`}
                  >
                    <PlaceArt id={p.id} name={p.name} art={p.art} className="h-10 w-12 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{p.name}</span>
                      <span className={`block truncate text-[12px] ${dark ? "text-white/55" : "text-muted"}`}>{subline(p, date)}</span>
                    </span>
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[14px] font-bold ${on ? "bg-[#e8762b] text-white" : dark ? "bg-white/10" : "bg-paper ring-1 ring-line"}`}
                    >
                      {on ? "✓" : "+"}
                    </span>
                  </button>
                </li>
              );
            })
          ) : (
            <li className={`px-3 py-3 text-[13px] ${dark ? "text-white/60" : "text-muted"}`}>Nothing by that name yet — try a neighborhood or a kind, like “jazz” or “tacos”.</li>
          )}
        </ul>
      )}
    </div>
  );
}
