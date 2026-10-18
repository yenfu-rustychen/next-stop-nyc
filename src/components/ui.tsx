"use client";
import type { ReactNode } from "react";
import { routeById, routeLabel, stationById, type Leg } from "@/lib/subway";
import type { Trip } from "@/lib/subway";

export function Bullet({ route, size = 22 }: { route: string; size?: number }) {
  const r = routeById.get(route);
  const label = routeLabel(route);
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-bold leading-none"
      style={{
        width: size,
        height: size,
        background: r?.color ?? "#808183",
        color: r?.text ?? "#fff",
        fontSize: size * (label.length > 1 ? 0.42 : 0.6),
      }}
      aria-label={`${label} train`}
    >
      {label}
    </span>
  );
}

export function Chip({
  active,
  onClick,
  children,
  dark,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  dark?: boolean;
}) {
  const base = "shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition active:scale-95 whitespace-nowrap";
  const tone = dark
    ? active
      ? "bg-white text-black"
      : "bg-night-2 text-white/85 ring-1 ring-night-line"
    : active
      ? "bg-ink text-white"
      : "bg-white text-ink ring-1 ring-line";
  return (
    <button type="button" onClick={onClick} className={`${base} ${tone}`} aria-pressed={active}>
      {children}
    </button>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-full bg-white p-1 ring-1 ring-line">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-full px-2 py-1.5 text-sm font-medium transition ${value === o.value ? "bg-ink text-white" : "text-ink/70"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">{children}</div>;
}

/** "🚶 6 min" or "6 · 3 stops · 9 min" — the connective tissue between stops. */
export function TripLine({ trip, dark, compact }: { trip: Trip; dark?: boolean; compact?: boolean }) {
  const muted = dark ? "text-white/60" : "text-muted";
  if (trip.walkOnly) return <span className={`text-sm ${muted}`}>🚶 Walk {trip.min} min</span>;
  const rides = trip.legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride");
  return (
    <span className={`flex flex-wrap items-center gap-1.5 text-sm ${muted}`}>
      {trip.walkStartMin > 2 && !compact && <span>🚶{trip.walkStartMin}′ →</span>}
      {rides.map((l, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span>→</span>}
          <Bullet route={l.route} size={18} />
          {!compact && <span>{l.stops} stop{l.stops > 1 ? "s" : ""}</span>}
        </span>
      ))}
      <span>· {trip.min} min</span>
      {!compact && trip.alight && <span className="truncate">· off at {trip.alight.name}</span>}
    </span>
  );
}

export const stationName = (id: string) => stationById.get(id)?.name ?? id;

/** Poster illustration for a curated place (generated with Higgsfield). */
export const placeArt = (id: string) => `/art/places/${id}.webp`;

export function PlaceArt({ id, name, className = "" }: { id: string; name: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={placeArt(id)} alt={`Illustration of ${name}`} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}

export function priceLabel(p: number) {
  return p === 0 ? "Free" : "$".repeat(p);
}
