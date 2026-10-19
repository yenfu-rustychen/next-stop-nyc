"use client";
import { useMemo, useState } from "react";
import { PLACES } from "@/data/places";
import { addToDay } from "@/lib/actions";
import { isTemporarilyClosed, placeById } from "@/lib/engine";
import { useTrip } from "@/lib/store";
import { meters } from "@/lib/subway";
import { PlaceArt } from "@/components/ui";

/**
 * 🎬 Scene spots in PLAN: film & TV locations, closest to the day's stops first.
 * "+ Add" slots one into the day next to the nearest stop, at a time it's open.
 */
export function PlanScenes() {
  const trip = useTrip();
  const [note, setNote] = useState<string | null>(null);
  const stopsKey = trip.stops.map((s) => s.placeId).join(",");
  const spots = useMemo(() => {
    const anchors = [
      { lat: trip.origin.lat, lon: trip.origin.lon, name: trip.origin.label },
      ...trip.stops.map((s) => placeById.get(s.placeId)).filter((p) => !!p).map((p) => ({ lat: p!.lat, lon: p!.lon, name: p!.name })),
    ];
    return PLACES.filter((p) => p.screen && !isTemporarilyClosed(p, trip.date))
      .map((p) => {
        const near = anchors.reduce((b, a) => {
          const m = meters(a.lat, a.lon, p.lat, p.lon);
          return m < b.m ? { m, name: a.name } : b;
        }, { m: Infinity, name: "" });
        return { p, ...near };
      })
      .sort((a, b) => a.m - b.m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsKey, trip.origin.lat, trip.origin.lon, trip.date]);
  const inPlan = new Set(trip.stops.map((s) => s.placeId));

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <div className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">🎬 Scene spots · as seen in</div>
        <div className="text-[11px] text-muted">{note ?? "closest to your day"}</div>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        {spots.map(({ p, m, name }) => {
          const added = inPlan.has(p.id);
          return (
            <div key={p.id} className="w-40 shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-line">
              <PlaceArt id={p.id} name={p.name} className="block h-24 w-full" />
              <div className="p-2.5">
                <div className="truncate text-[13px] font-bold text-[#7a4a12]">{p.screen![0].title}</div>
                <div className="truncate text-[12px]">{p.name}</div>
                <div className="mt-0.5 truncate text-[11px] text-muted">
                  {Math.max(1, Math.round((m * 1.3) / 80))} min walk from {name}
                </div>
                <button
                  type="button"
                  disabled={added}
                  onClick={() => setNote(addToDay(p) ? `Added ${p.name}` : `${p.name} is closed during your day`)}
                  className={`mt-2 w-full rounded-full py-1.5 text-[12px] font-bold ${added ? "bg-line text-muted" : "bg-ink text-white"}`}
                >
                  {added ? "In your plan ✓" : "+ Add"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
