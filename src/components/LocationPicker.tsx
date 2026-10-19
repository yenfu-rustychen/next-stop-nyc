"use client";
import { useMemo, useState } from "react";
import { STATIONS } from "@/lib/subway";
import type { Where } from "@/lib/engine";
import { requestLocation, ROUGH_FIX_M } from "@/lib/hooks";
import { Bullet } from "@/components/ui";

const HOODS: Where[] = [
  { label: "Times Square", lat: 40.758, lon: -73.9855 },
  { label: "Grand Central", lat: 40.7527, lon: -73.9772 },
  { label: "SoHo", lat: 40.7233, lon: -74.0003 },
  { label: "Chinatown", lat: 40.7158, lon: -73.997 },
  { label: "East Village", lat: 40.7265, lon: -73.9838 },
  { label: "West Village", lat: 40.7347, lon: -74.0044 },
  { label: "Upper West Side", lat: 40.787, lon: -73.9754 },
  { label: "Williamsburg", lat: 40.7142, lon: -73.9614 },
  { label: "DUMBO", lat: 40.7033, lon: -73.9881 },
  { label: "Long Island City", lat: 40.7447, lon: -73.9485 },
];

export function LocationPicker({ value, onChange, dark }: { value: Where; onChange: (w: Where) => void; dark?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const hoods = HOODS.filter((h) => h.label.toLowerCase().includes(s)).map((h) => ({ ...h, routes: [] as string[] }));
    const st = STATIONS.filter((x) => x.name.toLowerCase().includes(s))
      .slice(0, 8)
      .map((x) => ({ label: x.name, lat: x.lat, lon: x.lon, routes: x.routes }));
    return [...hoods, ...st].slice(0, 9);
  }, [q]);

  const pick = (w: Where) => {
    onChange({ lat: w.lat, lon: w.lon, label: w.label });
    setQ("");
    setOpen(false);
    setNote(null);
  };

  const locate = async () => {
    setLocating(true);
    const g = await requestLocation();
    setLocating(false);
    if (!g || "error" in g)
      return setNote(
        g?.error === "denied"
          ? "Location is off for this app. iPhone: Settings → Privacy & Security → Location Services → Safari Websites → While Using the App, then reopen the app. Or pick a spot."
          : "Couldn't get your location (weak signal?) — try again or pick a spot.",
      );
    if (!g.inNYC) return setNote("You're not in NYC right now — pick where you'll start.");
    pick({ lat: g.lat, lon: g.lon, label: "My location" });
    setNote(g.acc > ROUGH_FIX_M ? `Your phone only shared an approximate spot (±${g.acc >= 1000 ? `${(g.acc / 1609).toFixed(1)} mi` : `${Math.round(g.acc)} m`}). Turn on Precise Location for an exact one, or pick a station.` : null);
  };

  const box = dark ? "bg-night-2 ring-night-line text-white" : "bg-white ring-line";
  return (
    <div className="relative">
      <div className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 ring-1 ${box}`}>
        <span aria-hidden>📍</span>
        <input
          value={open ? q : value.label}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Station or neighborhood"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          aria-label="Starting location"
        />
        <button type="button" onClick={locate} className="shrink-0 text-sm font-semibold text-[#2f80ff]">
          {locating ? "Locating…" : "Use mine"}
        </button>
      </div>
      {note && <p className="mt-1.5 text-xs text-warn">{note}</p>}
      {open && (
        <div className={`absolute inset-x-0 top-full z-[1200] mt-1 overflow-hidden rounded-2xl shadow-xl ring-1 ${box}`}>
          {(results.length ? results : HOODS.map((h) => ({ ...h, routes: [] as string[] }))).map((r) => (
            <button
              key={r.label + r.lat}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(r)}
              className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-[15px] ${dark ? "hover:bg-white/5" : "hover:bg-paper"}`}
            >
              <span className="flex-1 truncate">{r.label}</span>
              <span className="flex gap-0.5">
                {r.routes.slice(0, 5).map((id) => (
                  <Bullet key={id} route={id} size={16} />
                ))}
                {r.routes.length > 5 && <span className="text-xs text-muted">+{r.routes.length - 5}</span>}
              </span>
              {!r.routes.length && <span className="text-xs text-muted">area</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
