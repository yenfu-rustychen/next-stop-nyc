"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { MOODS } from "@/data/places";
import { alternatives, hoursLabel, isNew, isTrending, placeById, reflow, travel, uid, type Stop } from "@/lib/engine";
import { addSeasonal, addToDay, currentStop, editStops, extendDay, generatePlan, isToday, markDone, regenerate, wrapUpReady } from "@/lib/actions";
import { PlaceSearch } from "@/components/PlaceSearch";
import type { Place } from "@/data/places";
import { resetTrip, setTrip, useTrip } from "@/lib/store";
import { dowOf, fmtDate, fmtDur, fmtMin, nycNow } from "@/lib/time";
import { Chip, HotBadge, NewBadge, PlaceArt, ScreenCredits, TripLine, priceLabel } from "@/components/ui";
import { legStations, routeLabel, stationById } from "@/lib/subway";
import { NearbyCam } from "@/components/LiveCam";
import { tripRouteLines } from "@/lib/routeLines";
import { TripSetup } from "@/components/TripSetup";
import type { Tweak } from "@/app/api/ai/tweak/route";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

/** "Start over", at the foot of the Edit trip form: one tap asks, the second clears the whole day (there's no undo, so it never fires on one tap). */
function StartOver({ confirming, setConfirming, go }: { confirming: boolean; setConfirming: (b: boolean) => void; go: () => void }) {
  if (!confirming)
    return (
      <button type="button" onClick={() => setConfirming(true)} className="rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-ink/70 ring-1 ring-line">
        Start over
      </button>
    );
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted">Clear this day?</span>
      <button type="button" onClick={go} className="rounded-full bg-[#b8561b] px-3 py-1.5 font-bold text-white">
        Yes, start over
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="rounded-full bg-white px-3 py-1.5 font-semibold ring-1 ring-line">
        Keep it
      </button>
    </div>
  );
}

/**
 * The setup page's posters. Each knows the times of day it suits and, for the seasonal ones, its season; the
 * slideshow leans toward posters that fit the moment in NYC (a snowy stoop in July, or a sunrise at midnight, stays rare).
 */
type Slot = "morning" | "day" | "evening" | "night";
type Season = "spring" | "summer" | "autumn" | "winter";
type Hero = { src: string; alt: string; when: Slot[]; season?: Season };
const HEROES: Hero[] = [
  { src: "/art/hero-platform.webp", alt: "Poster illustration of a traveler on a subway platform as a train arrives", when: ["morning", "day", "evening"] },
  { src: "/art/hero-train.webp", alt: "Poster illustration of a green subway train crossing a bridge toward the skyline at sunset", when: ["day", "evening"] },
  { src: "/art/hero-night-map.webp", alt: "Poster illustration of the city at night from above, subway lines glowing through the streets", when: ["evening", "night"] },
  { src: "/art/hero-bridge-dawn.webp", alt: "Poster illustration of the Brooklyn Bridge walkway at dawn, a runner under the cables as the sun rises", when: ["morning"] },
  { src: "/art/hero-bodega-night.webp", alt: "Poster illustration of a corner bodega glowing onto a wet sidewalk at night, a cat in the window", when: ["evening", "night"] },
  { src: "/art/hero-ferry.webp", alt: "Poster illustration of the orange Staten Island Ferry crossing the harbor past the Statue of Liberty", when: ["morning", "day"] },
  { src: "/art/hero-coney.webp", alt: "Poster illustration of Coney Island's boardwalk, the Wonder Wheel and striped umbrellas on a summer afternoon", when: ["day"], season: "summer" },
  { src: "/art/hero-brownstone-snow.webp", alt: "Poster illustration of a snowy brownstone street at twilight with a lit corner deli", when: ["day", "evening", "night"], season: "winter" },
  { src: "/art/hero-park-autumn.webp", alt: "Poster illustration of Central Park's Mall in autumn, elms in orange and gold over the path", when: ["morning", "day"], season: "autumn" },
];
/** a poster for right now in NYC, weighted by time of day and season, never the one showing */
function pickHero(current: number) {
  const now = nycNow();
  const h = now.min / 60, m = Number(now.date.slice(5, 7));
  const slot: Slot = h >= 5 && h < 10 ? "morning" : h < 17 ? "day" : h < 21 ? "evening" : "night";
  const season: Season = m <= 2 || m === 12 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
  const weights = HEROES.map((x, i) => (i === current ? 0 : 1) * (x.when.includes(slot) ? 3 : 1) * (!x.season ? 1 : x.season === season ? 3 : 0.2));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) if ((r -= weights[i]) < 0) return i;
  return (current + 1) % HEROES.length;
}

export function PlanView({ onGoLive }: { onGoLive: () => void }) {
  const trip = useTrip();
  const [editing, setEditing] = useState(false);
  // the posters crossfade in a random order, starting from a random one (the app renders on the client, so that's safe)
  const [hero, setHero] = useState(() => pickHero(-1));
  useEffect(() => {
    const id = setInterval(() => setHero((h) => pickHero(h)), 6000);
    return () => clearInterval(id);
  }, []);
  // Start over: a two-tap confirm, then the day is forgotten and the setup form remounts blank
  const [confirmReset, setConfirmReset] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const startOver = () => {
    resetTrip();
    setEditing(false);
    setConfirmReset(false);
    setFormKey((k) => k + 1);
  };
  const [view, setView] = useState<"timeline" | "map">("timeline");
  const [focusUid, setFocusUid] = useState<string | null>(null);


  if (!trip.stops.length || editing) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 pt-6">
        {editing && (
          <div className="mb-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-full bg-white px-3.5 py-2 text-sm font-semibold ring-1 ring-line"
            >
              ← Back to my plan
            </button>
            <span className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">Edit trip</span>
          </div>
        )}
        {!editing && (
          <div className="mb-7">
            <div className="rise relative mb-5 aspect-[16/10] w-full overflow-hidden rounded-3xl bg-ink shadow-[0_10px_30px_rgba(0,0,0,0.15)]">
              {HEROES.map((h, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={h.src}
                  src={h.src}
                  alt={i === hero ? h.alt : ""}
                  aria-hidden={i !== hero}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1600ms] ease-in-out ${i === hero ? "opacity-100" : "opacity-0"}`}
                />
              ))}
            </div>
            <h1 className="text-[34px] leading-[1.05] font-bold tracking-tight">
              NYC,
              <br />
              <span className="text-muted">right now.</span>
            </h1>
            <p className="mt-3 text-[15px] text-muted">
              What&apos;s good, what&apos;s on and which train gets you there. Plan a day here, then switch to LIVE when you&apos;re out — change your mind and the plan changes with you.
            </p>
          </div>
        )}
        <TripSetup
          key={formKey}
          initial={{
            prefs: trip.prefs,
            origin: trip.origin,
            date: trip.date,
            start: trip.start,
            end: trip.end,
            mustSee: trip.stops
              .map((x) => placeById.get(x.placeId))
              .filter((p) => p && !p.url && (p.screen || p.collection || p.trend))
              .map((p) => p!.id),
            events: trip.extras.filter((e) => trip.stops.some((x) => x.placeId === e.id)),
          }}
          submitLabel={editing ? "Rebuild my day" : "Build my day"}
          onSubmit={(v) => {
            generatePlan(v);
            setEditing(false);
          }}
          secondary={
            editing
              ? undefined
              : {
                  label: "I'm here · LIVE",
                  onClick: (v) => {
                    setTrip({ ...v, onboarded: true, date: nycNow().date });
                    onGoLive();
                  },
                }
          }
        />
        {editing && (
          <div className="mt-8 mb-32 flex flex-wrap items-center justify-center gap-3 text-sm text-muted">
            <span>None of this today?</span>
            <StartOver confirming={confirmReset} setConfirming={setConfirmReset} go={startOver} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
      <PlanHeader onEdit={() => setEditing(true)} view={view} setView={setView} />
      {view === "timeline" ? (
        <Timeline focusUid={focusUid} />
      ) : (
        <PlanMap
          onPin={(uid) => {
            setFocusUid(uid);
            setView("timeline");
          }}
        />
      )}
      <div className="sticky bottom-0 z-10 mt-auto bg-gradient-to-t from-paper via-paper to-transparent px-4 pt-4 pb-[max(12px,calc(env(safe-area-inset-bottom)-8px))]">
        <button type="button" onClick={onGoLive} className="pulse-go w-full rounded-full bg-go py-4 text-[15px] font-bold text-white">
          {isToday(trip) ? "GO LIVE →" : "Preview LIVE →"}
        </button>
      </div>
    </div>
  );
}

function PlanHeader({ onEdit, view, setView }: { onEdit: () => void; view: string; setView: (v: "timeline" | "map") => void }) {
  const trip = useTrip();
  // "My day" is the end of the journey: all stops done, the last 30 min of the plan, or a past day
  const dayOver = trip.done.length > 0 && (wrapUpReady(trip, nycNow().min) || trip.date < nycNow().date);
  const n = trip.narration;
  const fresh = n && n.key === trip.stops.map((x) => x.placeId).join(",");
  return (
    <div className="px-4 pt-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
            {isToday(trip) ? "Today" : fmtDate(trip.date)} · {fmtMin(trip.start)}–{fmtMin(trip.end)}
          </div>
          <h1 className="mt-1 text-[26px] leading-tight font-bold tracking-tight">{fresh ? n.title : "Your NYC day"}</h1>
          <div className="mt-0.5 truncate text-sm text-muted">from {trip.origin.label}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <button type="button" onClick={onEdit} className="rounded-full bg-white px-3.5 py-2 text-sm font-semibold ring-1 ring-line">
            Edit trip
          </button>
          {dayOver && (
            <button type="button" onClick={() => setTrip({ recapOpen: true })} className="rounded-full bg-ink px-3.5 py-2 text-sm font-semibold text-white">
              📸 My day
            </button>
          )}
        </div>
      </div>
      {fresh ? (
        <p className="rise mt-3 text-[15px] leading-snug">{n.intro}</p>
      ) : (
        <p className="mt-3 h-5 w-3/4 animate-pulse rounded bg-line/70" aria-label="Writing your day" />
      )}
      {trip.ride && (
        <button
          type="button"
          onClick={() => setTrip({ mode: "live" })}
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl bg-go px-3.5 py-2.5 text-left text-sm font-semibold text-white"
        >
          <span>
            🚇 Riding the {routeLabel(trip.ride.route)}
            {trip.ride.to ? ` → ${stationById.get(trip.ride.to)?.name ?? ""}` : ""}
          </span>
          <span>Open →</span>
        </button>
      )}
      {trip.changed && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-ink px-3.5 py-2.5 text-sm text-white">
          <span>⚡ {trip.changed} — plan updated.</span>
          <button type="button" className="text-white/60" onClick={() => setTrip({ changed: null })} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}
      <Tweaks />
      <div className="mt-4 flex rounded-full bg-white p-1 ring-1 ring-line">
        {(["timeline", "map"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`flex-1 rounded-full py-2 text-xs font-bold tracking-[0.12em] uppercase ${view === v ? "bg-ink text-white" : "text-ink/60"}`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

function Tweaks() {
  const trip = useTrip();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const p = trip.prefs;

  const quick: { label: string; run: () => void }[] = [
    { label: "💸 Cheaper", run: () => regenerate({ ...p, budget: Math.max(0, p.budget - 1) as 0 | 1 | 2 | 3 }) },
    { label: "🦶 Less walking", run: () => regenerate({ ...p, walk: "less" }) },
    { label: "🗝 More local", run: () => regenerate({ ...p, vibe: Math.min(1, p.vibe + 0.3) }) },
    { label: "🍜 More food", run: () => regenerate({ ...p, moods: p.moods.includes("food") ? p.moods : [...p.moods, "food"], vibe: p.vibe }) },
    { label: "＋1 hour", run: () => extendDay(60) },
    { label: "−1 hour", run: () => extendDay(-60) },
    { label: "🎲 Reshuffle", run: () => regenerate(p) },
  ];

  const ask = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setReply(null);
    try {
      const res = await fetch("/api/ai/tweak", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text,
          prefs: p,
          stops: trip.stops.map((s) => ({ id: s.placeId, name: placeById.get(s.placeId)!.name, locked: s.locked })),
        }),
      });
      if (!res.ok) throw new Error();
      const t = (await res.json()) as Tweak;
      regenerate(
        { moods: t.moods as typeof p.moods, budget: Math.min(3, Math.max(0, t.budget)) as 0 | 1 | 2 | 3, walk: t.walk, who: t.who, vibe: Math.min(1, Math.max(0, t.vibe)), tags: t.tags },
        { exclude: t.removeIds },
      );
      setReply(t.reply);
      setText("");
    } catch {
      setReply("Couldn't reach the AI just now — try a quick chip.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {quick.map((q) => (
          <Chip key={q.label} onClick={q.run}>
            {q.label}
          </Chip>
        ))}
      </div>
      <form
        className="mt-2 flex items-center gap-2 rounded-2xl bg-white px-3 py-1.5 ring-1 ring-line"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <span aria-hidden>✨</span>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="“Add something my kids would like” · “skip museums”"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-muted"
          maxLength={300}
          aria-label="Ask Next Stop to change the plan"
        />
        <button type="submit" disabled={busy} className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "…" : "Go"}
        </button>
      </form>
      {reply && <p className="rise mt-2 text-sm text-muted">✨ {reply}</p>}
    </div>
  );
}

function Timeline({ focusUid }: { focusUid: string | null }) {
  const trip = useTrip();
  const [open, setOpen] = useState<string | null>(focusUid);
  // Arriving from a map pin: jump to that stop
  useEffect(() => {
    if (!focusUid) return;
    const t = setTimeout(() => document.getElementById(`stop-${focusUid}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    return () => clearTimeout(t);
  }, [focusUid]);
  const [picker, setPicker] = useState<{ mode: "replace" | "add"; index: number } | null>(null);
  const today = isToday(trip);
  const nowMin = nycNow().min;
  const here = currentStop(trip);
  const { tight } = useMemo(() => reflow(trip.stops, trip.origin, trip.start, trip.prefs.walk), [trip.stops, trip.origin, trip.start, trip.prefs.walk]);
  const narr = trip.narration && trip.narration.key === trip.stops.map((x) => x.placeId).join(",") ? trip.narration : null;

  const move = (i: number, d: -1 | 1) => {
    const s = [...trip.stops];
    const j = i + d;
    if (j < 0 || j >= s.length) return;
    [s[i], s[j]] = [s[j], s[i]];
    editStops(s);
  };
  const update = (i: number, patch: Partial<Stop>) => editStops(trip.stops.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const remove = (i: number) => editStops(trip.stops.filter((_, k) => k !== i));

  const legs = trip.stops.map((s, i) => travel(i ? placeById.get(trip.stops[i - 1].placeId)! : trip.origin, placeById.get(s.placeId)!));
  return (
    <div className="flex-1 px-4 pt-5">
      <div className="flex items-center gap-3 pb-2 text-sm text-muted">
        <span className="w-16 shrink-0 text-right font-semibold whitespace-nowrap tabular-nums">{fmtMin(trip.start)}</span>
        <span>📍 Start · {trip.origin.label}</span>
      </div>
      {trip.stops.map((s, i) => {
        const p = placeById.get(s.placeId)!;
        const leg = legs[i];
        const done = trip.done.includes(s.uid);
        const past = done || (today && s.start + s.mins <= nowMin);
        const isHere = !done && here?.uid === s.uid;
        const isOpen = open === s.uid;
        return (
          <div key={s.uid} id={`stop-${s.uid}`} className="scroll-mt-24">
            <div className="flex items-center gap-3 py-2">
              <span className="w-16 shrink-0" />
              <div className="flex min-w-0 flex-1 items-center gap-2 border-l-2 border-dashed border-line py-1 pl-4">
                <TripLine trip={leg} />
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-16 shrink-0 pt-3 text-right whitespace-nowrap">
                <div className={`text-sm font-bold tabular-nums ${s.locked ? "text-ink" : "text-ink/70"}`}>{fmtMin(s.start)}</div>
                {tight.has(s.uid) && <div className="mt-1 text-[10px] font-bold text-warn uppercase">tight</div>}
              </div>
              <div
                className={`rise min-w-0 flex-1 overflow-hidden rounded-3xl bg-white p-4 ring-1 transition ${s.locked ? "ring-ink ring-2" : "ring-line"} ${past ? "opacity-50" : ""}`}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <PlaceArt id={p.id} name={p.name} className="-mx-4 -mt-4 mb-3 block aspect-[16/7] w-[calc(100%+2rem)] max-w-none" />
                <button type="button" className="block w-full text-left" onClick={() => setOpen(isOpen ? null : s.uid)}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[17px] leading-tight font-bold">
                        {past && "✓ "}
                        {p.name}
                        {isNew(p) && <NewBadge />}
                        {isTrending(p) && <HotBadge />}
                      </div>
                      <div className="mt-0.5 text-[13px] text-muted">
                        {p.hood} · {fmtDur(s.mins)} · {priceLabel(p.price)} · {p.moods.slice(0, 3).map((m) => MOODS.find((x) => x.id === m)?.emoji).join(" ")}
                        <span className="block">🕐 {hoursLabel(p, dowOf(trip.date), trip.date)}</span>
                      </div>
                    </div>
                    {s.spontaneous && <span className="shrink-0 rounded-full bg-warn px-2 py-0.5 text-[10px] font-bold text-white uppercase">spontaneous</span>}
                  </div>
                  <p className="mt-2 text-[14px] leading-snug">{narr?.lines[i] ?? p.blurb}</p>
                </button>
                {p.screen && (
                  <div className="mt-2">
                    <ScreenCredits screen={p.screen} compact={!isOpen} />
                  </div>
                )}
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => update(i, { locked: !s.locked })}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold tracking-wide uppercase ${s.locked ? "bg-ink text-white" : "bg-paper text-ink/70 ring-1 ring-line"}`}
                  >
                    {s.locked ? "🔒 Must do" : "○ Flexible"}
                  </button>
                  {isHere && (
                    <button
                      type="button"
                      onClick={() => {
                        markDone(s.uid);
                        setTrip({ mode: "live" });
                      }}
                      className="rounded-full bg-go px-3 py-1.5 text-xs font-bold tracking-wide text-white uppercase"
                    >
                      ✓ Done here
                    </button>
                  )}
                  <button type="button" onClick={() => setOpen(isOpen ? null : s.uid)} className="ml-auto text-sm font-semibold text-ink/60">
                    {isOpen ? "Done" : "Edit"}
                  </button>
                </div>
                {isOpen && (
                  <div className="rise mt-3 space-y-3 border-t border-line pt-3">
                    <p className="text-[13px] leading-snug text-muted">
                      <b className="text-ink">Local tip:</b> {p.tip}
                    </p>
                    <NearbyCam lat={p.lat} lon={p.lon} />
                    <div className="flex flex-wrap gap-2">
                      <Chip onClick={() => update(i, { mins: Math.max(15, s.mins - 15) })}>−15m</Chip>
                      <Chip onClick={() => update(i, { mins: s.mins + 15 })}>+15m</Chip>
                      {s.locked && (
                        <>
                          <Chip onClick={() => update(i, { start: s.start - 15 })}>⏪ Earlier</Chip>
                          <Chip onClick={() => update(i, { start: s.start + 15 })}>Later ⏩</Chip>
                        </>
                      )}
                      <Chip onClick={() => move(i, -1)}>↑</Chip>
                      <Chip onClick={() => move(i, 1)}>↓</Chip>
                      <Chip onClick={() => setPicker({ mode: "replace", index: i })}>🔁 Replace</Chip>
                      <Chip onClick={() => remove(i)}>🗑 Delete</Chip>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {picker?.index === i && <Picker picker={picker} close={() => setPicker(null)} />}
          </div>
        );
      })}
      <div className="flex gap-3 py-4">
        <span className="w-16 shrink-0 pt-2 text-right text-sm font-semibold whitespace-nowrap text-muted tabular-nums">{fmtMin(trip.end)}</span>
        <button
          type="button"
          onClick={() => setPicker({ mode: "add", index: trip.stops.length })}
          className="flex-1 rounded-3xl border-2 border-dashed border-line py-3 text-sm font-semibold text-ink/60"
        >
          ＋ Add a stop
        </button>
      </div>
      {picker?.mode === "add" && picker.index === trip.stops.length && <Picker picker={picker} close={() => setPicker(null)} />}
    </div>
  );
}

function Picker({ picker, close }: { picker: { mode: "replace" | "add"; index: number }; close: () => void }) {
  const trip = useTrip();
  const prevStop = trip.stops[picker.index - 1];
  const from = prevStop ? placeById.get(prevStop.placeId)! : trip.origin;
  const at = prevStop ? prevStop.start + prevStop.mins : trip.start;
  const options = alternatives({
    from,
    at,
    dow: dowOf(trip.date),
    date: trip.date,
    prefs: trip.prefs,
    exclude: trip.stops.map((s) => s.placeId),
    n: 5,
  });
  const [miss, setMiss] = useState<string | null>(null);
  // a place found by name: fit it in the day at a time it's open (shows lock at curtain)
  const pickNamed = (p: Place) => {
    if (trip.stops.some((x) => x.placeId === p.id)) return setMiss(`${p.name} is already in your day.`);
    if (picker.mode === "replace") editStops(trip.stops.filter((_, i) => i !== picker.index));
    if (p.timed || p.kind === "event") addSeasonal(p, trip.date);
    else if (!addToDay(p)) return setMiss(`${p.name} isn't open during your day (${hoursLabel(p, dowOf(trip.date), trip.date)}). Try a longer day.`);
    close();
  };
  const choose = (id: string) => {
    const p = placeById.get(id)!;
    const s = [...trip.stops];
    if (picker.mode === "replace") s[picker.index] = { ...s[picker.index], placeId: id, mins: p.mins };
    else s.splice(picker.index, 0, { uid: uid(), placeId: id, start: at, mins: p.mins, locked: false });
    editStops(s);
    close();
  };
  return (
    <div className="rise my-3 ml-[76px] rounded-3xl bg-ink p-3 text-white">
      <div className="flex items-center justify-between px-1 pb-2 text-xs font-bold tracking-[0.12em] text-white/60 uppercase">
        <span>{picker.mode === "replace" ? "Swap for" : "Add"} · fits around {fmtMin(at)}</span>
        <button type="button" onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="px-1 pb-2">
        <PlaceSearch dark date={trip.date} picked={trip.stops.map((x) => x.placeId)} onPick={pickNamed} placeholder="Or search: Statue of Liberty, Hamilton…" />
        {miss && <p className="mt-2 text-[13px] text-[#ffb46b]">{miss}</p>}
      </div>
      <div className="px-1 pb-1 text-[11px] font-bold tracking-[0.12em] text-white/40 uppercase">Fits nearby</div>
      {options.length ? (
        options.map((p) => (
          <button key={p.id} type="button" onClick={() => choose(p.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/10">
            <PlaceArt id={p.id} name={p.name} className="h-11 w-14 shrink-0 rounded-xl" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className="block truncate text-xs text-white/60">
                {p.hood} · {travel(from, p).min} min away · {priceLabel(p.price)}
              </span>
            </span>
          </button>
        ))
      ) : (
        <p className="px-2 py-2 text-sm text-white/70">Nothing open that fits here — try changing your budget or interests.</p>
      )}
    </div>
  );
}

function PlanMap({ onPin }: { onPin: (uid: string) => void }) {
  const trip = useTrip();
  const today = isToday(trip);
  const nowMin = nycNow().min;
  const pins = trip.stops.map((s, i) => {
    const p = placeById.get(s.placeId)!;
    const done = today && s.start + s.mins <= nowMin;
    return { id: s.uid, lat: p.lat, lon: p.lon, label: String(i + 1), tone: done ? ("done" as const) : ("stop" as const), title: `${fmtMin(s.start)} · ${p.name}` };
  });
  // The day as it'll actually be traveled: walks dashed, subway legs in line colors
  const { routeLines, stations } = useMemo(() => {
    const places = trip.stops.map((s) => placeById.get(s.placeId)!);
    const trips = places.map((p, i) => {
      const from = i ? places[i - 1] : trip.origin;
      return { from, p, t: travel(from, p) };
    });
    return {
      routeLines: trips.flatMap(({ from, p, t }) => tripRouteLines(from, p, t, "#111111")),
      stations: trips.flatMap(({ t }) => t.legs.flatMap((l) => (l.kind === "ride" ? legStations(l.route, l.dir, l.from, l.to) : [l.from, l.to]))),
    };
  }, [trip.stops, trip.origin]);
  const fit: [number, number][] = [[trip.origin.lat, trip.origin.lon], ...pins.map((p) => [p.lat, p.lon] as [number, number])];
  return (
    <div className="mx-4 mt-4 overflow-hidden rounded-3xl ring-1 ring-line">
      <div className="h-[68dvh]">
        <MapView
          zoomButtons
          pins={[{ id: "origin", lat: trip.origin.lat, lon: trip.origin.lon, label: "★", tone: "next", title: trip.origin.label }, ...pins]}
          routeLines={routeLines}
          onlyStations={stations.length ? stations : ["none"]}
          fit={fit}
          fitKey={fit.join(";")}
          onPin={(id) => id !== "origin" && onPin(id)}
        />
      </div>
      <div className="bg-white px-4 py-2.5 text-[12px] text-muted">Tap a numbered stop to jump to it · pinch or use ＋/－ to zoom</div>
    </div>
  );
}
