"use client";
import { useMemo, useState, type ReactNode } from "react";
import { PLACES, type Mood, type Place } from "@/data/places";
import { COLLECTIONS } from "@/data/seasonal";
import { eventPlace, eventsNear, useEvents } from "@/lib/events";
import { inSeason, isOpen, isTrending, onDate, suggest, travel, type Mindset, type Prefs, type Stop, type Where } from "@/lib/engine";
import { meters } from "@/lib/subway";
import { fmtMin } from "@/lib/time";
import { PlaceArt } from "@/components/ui";

/**
 * LIVE home, as one story in the order you'd think about it on the street:
 *   1. Now — where you are in your day (next stop + leave-by, "you're at…", or the wrap-up)
 *   2. Trains near you — live arrivals at the nearest station
 *   3. What now? — one "Pick for me", one filter row, one mixed feed (events on now, trending,
 *      seasonal, film spots, picks for you), nearest and best first, each card tagged with why.
 */

type Src = "event" | "season" | "trending" | "foryou" | "scene";
type FeedItem = { place: Place; src: Src; tag: string; when: string; min: number; rank: number };

const TONE: Record<Src, string> = {
  event: "text-[#5fd68f]",
  season: "text-[#ffb46b]",
  trending: "text-[#ff8fb7]",
  foryou: "text-[#8ec5ff]",
  scene: "text-[#e9c08b]",
};

type Filter = { id: string; label: string; moods?: Mood[]; mindset?: Mindset; free?: boolean; feed?: (i: FeedItem) => boolean };

const MIND: { id: Mindset; label: string }[] = [
  { id: "tired", label: "😮‍💨 I'm tired" },
  { id: "hungry", label: "🍜 I'm hungry" },
  { id: "indoors", label: "🏠 Indoors" },
  { id: "closer", label: "📍 Closer" },
  { id: "weird", label: "🌀 Weirder" },
];

const closesLabel = (p: Place, dow: number) => {
  const h = p.week?.[dow];
  return h ? `open till ${fmtMin(Math.round((h[1] % 24) * 60))}` : p.hours ? `open till ${fmtMin(p.hours[1] * 60)}` : "open any time";
};

export function LiveHome({
  origin,
  nowMin,
  dow,
  date,
  prefs,
  raining,
  plannedIds,
  here,
  hereName,
  onDone,
  next,
  onGoPlanned,
  hasPlan,
  wrapUp,
  onRecap,
  trainsBoard,
  transitBoard,
  mystery,
  setMystery,
  onAsk,
  onPlace,
}: {
  origin: Where;
  nowMin: number;
  dow: number;
  date: string;
  prefs: Prefs;
  raining: boolean;
  plannedIds: string[];
  here: Stop | null;
  hereName: string | null;
  onDone: (uid: string) => void;
  next: { stop: Stop; place: Place } | null;
  onGoPlanned: (place: Place) => void;
  hasPlan: boolean;
  wrapUp: boolean;
  onRecap: () => void;
  trainsBoard: ReactNode;
  transitBoard: ReactNode;
  mystery: boolean;
  setMystery: (b: boolean) => void;
  onAsk: (label: string, o: { moods?: Mood[]; free?: boolean; mindset?: Mindset; rebuild?: boolean }) => void;
  onPlace: (p: Place, label: string) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [more, setMore] = useState(false);
  const [changing, setChanging] = useState(false);
  const events = useEvents(date);
  const season = COLLECTIONS.find((c) => inSeason(c.id, date));
  const tick = Math.floor(nowMin / 10); // the feed refreshes every 10 minutes, not every clock tick
  const plannedKey = plannedIds.join(",");
  const seasonId = season?.id;

  const feed = useMemo(() => {
    const t = tick * 10;
    const near = (p: Place, km: number) => meters(origin.lat, origin.lon, p.lat, p.lon) <= km * 1000;
    const out: FeedItem[] = [];
    const add = (place: Place, src: Src, tag: string, when: string, bonus: number) => {
      if (out.some((x) => x.place.id === place.id) || plannedIds.includes(place.id)) return;
      const min = travel(origin, place).min;
      out.push({ place, src, tag, when, min, rank: min - bonus });
    };
    // ⚡ live events on now or starting soon
    for (const { e, status } of eventsNear(events, origin, date, t, 2500, 150)) {
      const when =
        status === "soon"
          ? `starts ${fmtMin(e.start!)}`
          : e.times && e.times.length > 1
            ? `last entry ${fmtMin(e.times[e.times.length - 1])}`
            : e.end
              ? `until ${fmtMin(e.end)}`
              : e.venue || "today";
      add(eventPlace(e), "event", status === "now" ? "⚡ On now" : "⚡ Starting soon", when, status === "now" ? 12 : 8);
    }
    // 🎃 seasonal things on today, open now or within a few hours
    if (season)
      for (const p of PLACES.filter((p) => p.collection === season.id && onDate(p, date) && near(p, 8))) {
        const h = p.week?.[dow];
        if (h && h[1] * 60 <= t) continue;
        add(p, "season", `${season.emoji} ${season.short}`, h ? (h[0] * 60 > t ? `from ${fmtMin(Math.round(h[0] * 60))}` : `until ${fmtMin(Math.round((h[1] % 24) * 60))}`) : "today", 9);
      }
    // 🔥 trending spots open now
    for (const p of PLACES.filter((p) => isTrending(p, date) && near(p, 4) && isOpen(p, dow, t, t + 45, date))) add(p, "trending", "🔥 Trending", closesLabel(p, dow), 6);
    // ✨ picks for you (your interests and kind of day)
    for (const s of suggest({ origin, now: t, dow, date, available: 120, prefs, raining, exclude: plannedIds }).slice(0, 5)) add(s.place, "foryou", "✨ For you", closesLabel(s.place, dow), 5);
    // 🎬 film & TV spots close by
    for (const p of PLACES.filter((p) => p.screen && near(p, 2.5) && isOpen(p, dow, t, t + 30, date))) add(p, "scene", `🎬 ${p.screen![0].title}`, closesLabel(p, dow), 2);
    return out.sort((a, b) => a.rank - b.rank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, origin.lat, origin.lon, date, dow, tick, raining, plannedKey, seasonId]);

  const FILTERS: Filter[] = [
    { id: "all", label: "All" },
    { id: "now", label: "⚡ On now", feed: (i) => i.src === "event" },
    { id: "eat", label: "🍜 Eat", moods: ["food"], feed: (i) => i.place.moods.includes("food") },
    { id: "coffee", label: "☕ Coffee", moods: ["coffee"], feed: (i) => i.place.moods.includes("coffee") },
    { id: "shows", label: "🎭 Shows", moods: ["shows"], feed: (i) => i.place.moods.includes("shows") },
    { id: "sports", label: "🏟 Sports", moods: ["sports"], feed: (i) => i.place.moods.includes("sports") },
    { id: "drinks", label: "🍸 Drinks", moods: ["night"], feed: (i) => i.place.moods.includes("night") },
    { id: "art", label: "🎨 Art", moods: ["art"], feed: (i) => i.place.moods.includes("art") },
    { id: "outside", label: "🌳 Outside", moods: ["outdoors", "photo"], feed: (i) => !i.place.indoor },
    { id: "indoors", label: "🏠 Indoors", mindset: "indoors", feed: (i) => i.place.indoor },
    { id: "closer", label: "📍 Close by", mindset: "closer", feed: (i) => i.min <= 12 },
    { id: "free", label: "🆓 Free", free: true, feed: (i) => i.place.price === 0 },
    ...(season ? [{ id: "season", label: `${season.emoji} ${season.short}`, feed: (i: FeedItem) => i.src === "season" }] : []),
    { id: "trending", label: "🔥 Trending", feed: (i) => i.src === "trending" },
    { id: "scenes", label: "🎬 Film & TV", feed: (i) => !!i.place.screen },
  ];
  const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
  const shown = f.feed ? feed.filter(f.feed) : feed;
  const list = more ? shown : shown.slice(0, 6);

  // Pick for me: interest/mood filters ask the planner; source filters (On now, Trending…) take the top card
  const pick = () => {
    if (f.moods || f.mindset || f.free) return onAsk(f.label, { moods: f.moods, mindset: f.mindset ?? "surprise", free: f.free });
    if (f.feed && shown[0]) return onPlace(shown[0].place, f.label);
    onAsk("Picked for you", { mindset: "surprise" });
  };

  return (
    <div className="space-y-5 pb-2">
      {/* 1 · NOW */}
      {wrapUp ? (
        <div className="rise flex items-center gap-3 rounded-3xl bg-night-2 p-3 ring-1 ring-night-line">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/10 text-[30px]">📸</span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">That&apos;s a wrap</div>
            <div className="truncate text-[17px] leading-tight font-bold">Your NYC Day</div>
            <div className="truncate text-[13px] text-white/60">Your stops and rides, as a poster to share</div>
          </div>
          <button type="button" onClick={onRecap} className="shrink-0 rounded-full bg-go px-4 py-2.5 text-sm font-bold">
            See it
          </button>
        </div>
      ) : here && hereName ? (
        <div className="rounded-3xl bg-night-2 p-3.5 ring-1 ring-night-line">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">You&apos;re at</div>
              <div className="truncate text-[19px] leading-tight font-bold">{hereName}</div>
              {next && <div className="mt-0.5 truncate text-[13px] text-white/60">Then {next.place.name} at {fmtMin(next.stop.start)}</div>}
            </div>
            <button type="button" onClick={() => onDone(here.uid)} className="shrink-0 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-black">
              ✓ Done
            </button>
          </div>
        </div>
      ) : next ? (
        <NextCard next={next} origin={origin} nowMin={nowMin} onGo={() => onGoPlanned(next.place)} />
      ) : (
        <div className="rounded-3xl bg-night-2 px-4 py-3.5 ring-1 ring-night-line">
          <div className="text-[11px] font-bold tracking-[0.14em] text-white/50 uppercase">{hasPlan ? "Your plan is done" : "No plan, no problem"}</div>
          <div className="text-[17px] leading-tight font-bold">Here&apos;s what&apos;s good around you right now.</div>
        </div>
      )}
      {hasPlan && !wrapUp && (
        <div className="-mt-3">
          <button type="button" onClick={() => setChanging(!changing)} className="text-[13px] font-semibold text-white/55">
            ↺ Change the rest of my day {changing ? "▲" : "▼"}
          </button>
          {changing && (
            <div className="rise mt-2 flex flex-wrap gap-2">
              {MIND.map((m) => (
                <button key={m.id} type="button" onClick={() => onAsk(m.label, { mindset: m.id, rebuild: true })} className="rounded-full bg-night-2 px-3 py-1.5 text-[13px] font-semibold ring-1 ring-night-line">
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2 · TRAINS NEAR YOU, then the ferries and buses */}
      {trainsBoard}
      {transitBoard}

      {/* 3 · WHAT NOW? */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-[19px] font-bold">What now?</div>
          <label className="flex items-center gap-2 text-[13px] text-white/65">
            🕵️ Mystery
            <input type="checkbox" checked={mystery} onChange={(e) => setMystery(e.target.checked)} className="h-4 w-4 accent-[#00a65a]" />
          </label>
        </div>
        <button type="button" onClick={pick} className="pulse-go flex w-full items-center justify-between rounded-3xl bg-go px-5 py-3.5 text-left">
          <span>
            <span className="block text-[11px] font-bold tracking-[0.14em] text-white/80 uppercase">{filter === "all" ? "Surprise me" : f.label}</span>
            <span className="block text-[20px] leading-tight font-bold">🎲 Pick for me</span>
          </span>
          <span className="text-2xl">→</span>
        </button>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {FILTERS.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => {
                setFilter(x.id);
                setMore(false);
              }}
              aria-pressed={filter === x.id}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${filter === x.id ? "bg-white text-black" : "bg-night-2 text-white ring-1 ring-night-line"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          {!list.length && <p className="py-4 text-center text-[14px] text-white/50">Nothing like that open nearby right now — try Pick for me.</p>}
          {list.map((i) => (
            <button key={i.place.id} type="button" onClick={() => onPlace(i.place, i.tag)} className="flex w-full items-center gap-3 rounded-2xl bg-night-2 p-2.5 text-left ring-1 ring-night-line">
              <PlaceArt id={i.place.id} name={i.place.name} art={i.place.art} className="h-14 w-16 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-[11px] font-bold tracking-[0.08em] uppercase ${TONE[i.src]}`}>{i.tag}</div>
                <div className="truncate text-[15px] font-semibold">{i.place.name}</div>
                <div className="truncate text-[12px] text-white/50">
                  {i.min} min · {i.when}
                  {i.place.price === 0 ? " · free" : ""}
                </div>
              </div>
              <span className="shrink-0 text-white/35">›</span>
            </button>
          ))}
          {shown.length > 6 && (
            <button type="button" onClick={() => setMore(!more)} className="w-full rounded-full py-2 text-[13px] font-semibold text-white/65 ring-1 ring-night-line">
              {more ? "Show less" : `Show ${shown.length - 6} more`}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

/** "Next up" — the next planned stop, when to leave, and one GO. */
function NextCard({ next, origin, nowMin, onGo }: { next: { stop: Stop; place: Place }; origin: Where; nowMin: number; onGo: () => void }) {
  const t = travel(origin, next.place);
  const leaveBy = next.stop.start - t.min;
  const late = leaveBy < nowMin;
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-night-2 p-3 ring-1 ring-night-line">
      <PlaceArt id={next.place.id} name={next.place.name} art={next.place.art} className="h-16 w-16 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-bold tracking-[0.14em] text-go uppercase">Next up · {fmtMin(next.stop.start)}</div>
        <div className="truncate text-[17px] leading-tight font-bold">{next.place.name}</div>
        <div className={`truncate text-[13px] ${late ? "font-semibold text-[#ffb46b]" : "text-white/60"}`}>
          {late ? "Leave now" : leaveBy - nowMin <= 2 ? "Time to go" : `Leave in ${leaveBy - nowMin} min`} · {t.min} min {t.walkOnly ? "walk" : "trip"}
        </div>
      </div>
      <button type="button" onClick={onGo} className="shrink-0 rounded-full bg-go px-4 py-2.5 text-sm font-bold">
        GO →
      </button>
    </div>
  );
}
