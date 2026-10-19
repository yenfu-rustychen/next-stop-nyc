"use client";
import { useState, type ReactNode } from "react";
import { useAlerts, worstByRoute, type ServiceAlert, type Severity } from "@/lib/alertsClient";
import { routeById, routeLabel, stationById, type Leg } from "@/lib/subway";
import type { Trip } from "@/lib/subway";
import type { Screen } from "@/data/places";
import { placeById } from "@/lib/engine";

export function Bullet({ route, size = 22, flag }: { route: string; size?: number; flag?: Severity }) {
  const r = routeById.get(route);
  const label = routeLabel(route);
  if (flag && flag !== "info") {
    return (
      <span className="relative inline-flex shrink-0">
        <Bullet route={route} size={size} />
        <span
          className="absolute -top-1 -right-1 grid place-items-center rounded-full font-bold text-white ring-2 ring-current"
          style={{ width: size * 0.5, height: size * 0.5, fontSize: size * 0.36, background: SEV[flag].color, color: "inherit" }}
          aria-label={SEV[flag].label}
        >
          !
        </span>
      </span>
    );
  }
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

export const SEV: Record<Severity, { color: string; label: string; icon: string }> = {
  suspended: { color: "#e5382d", label: "No service", icon: "⛔" },
  partial: { color: "#ff6319", label: "Part suspended", icon: "⚠️" },
  delays: { color: "#f5a623", label: "Delays", icon: "⏱" },
  info: { color: "#8a8f98", label: "Service change", icon: "ℹ️" },
};

/** MTA alert text with [A]-style tokens rendered as line bullets. */
export function AlertText({ text, size = 16 }: { text: string; size?: number }) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[([A-Z0-9]+)\]$/);
        if (m && routeById.has(m[1])) return <Bullet key={i} route={m[1]} size={size} />;
        if (/^\[.*\]$/.test(p)) return p.includes("shuttle") ? <span key={i}>🚌</span> : p.includes("accessib") ? <span key={i}>♿</span> : null;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

export function AlertCard({ alert, dark }: { alert: ServiceAlert; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const sev = SEV[alert.severity];
  const [first, ...rest] = alert.header.split("\n");
  return (
    <div
      className={`rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug ring-1 ${dark ? "bg-night-2 text-white ring-night-line" : "bg-white ring-line"}`}
      style={{ boxShadow: `inset 3px 0 0 ${sev.color}` }}
    >
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] uppercase" style={{ color: sev.color }}>
        {sev.icon} {alert.type.replace("Planned - ", "Planned · ")}
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 [&>span]:align-middle">
        <AlertText text={first} />
      </div>
      {(rest.length > 0 || alert.description) && (
        <>
          {open && (
            <div className={`mt-1.5 text-[13px] whitespace-pre-line ${dark ? "text-white/70" : "text-muted"}`}>
              <AlertText text={[...rest, alert.description ?? ""].join("\n").trim()} size={14} />
            </div>
          )}
          <button type="button" onClick={() => setOpen(!open)} className={`mt-1 text-[12px] font-semibold ${dark ? "text-white/60" : "text-muted"}`}>
            {open ? "Less" : "Details"}
          </button>
        </>
      )}
    </div>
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
  const { alerts } = useAlerts();
  const worst = worstByRoute(alerts);
  const muted = dark ? "text-white/60" : "text-muted";
  if (trip.walkOnly) return <span className={`text-sm ${muted}`}>🚶 Walk {trip.min} min</span>;
  const rides = trip.legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride");
  return (
    <span className={`flex flex-wrap items-center gap-1.5 text-sm ${muted}`}>
      {trip.walkStartMin > 2 && !compact && <span>🚶{trip.walkStartMin}′ →</span>}
      {rides.map((l, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span>→</span>}
          <Bullet route={l.route} size={18} flag={worst.get(l.route)} />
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
/** Art for a place: its own poster, or the category art a live event carries. */
export const placeArt = (id: string) => placeById.get(id)?.art ?? `/art/places/${id}.webp`;

/** Small "NEW" tag for places that opened in the last year. */
export function NewBadge() {
  return <span className="ml-1.5 inline-block translate-y-[-2px] rounded bg-warn px-1.5 py-px align-middle text-[10px] font-extrabold tracking-[0.12em] text-white">NEW</span>;
}

export const FALLBACK_ART = "/art/events/generic.webp";

/** Small "🔥 HOT" tag for places in the Trending now list. */
export function HotBadge() {
  return <span className="ml-1.5 inline-block translate-y-[-2px] rounded bg-[#d6336c] px-1.5 py-px align-middle text-[10px] font-extrabold tracking-[0.12em] text-white">🔥 HOT</span>;
}

export function PlaceArt({ id, name, art, className = "" }: { id: string; name: string; art?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={art ?? placeArt(id)}
      alt={`Illustration of ${name}`}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        if (!e.currentTarget.src.endsWith(FALLBACK_ART)) e.currentTarget.src = FALLBACK_ART;
      }}
      className={`object-cover ${className}`}
    />
  );
}

/** "As seen in" credits for film and TV locations. */
export function ScreenCredits({ screen, dark, compact }: { screen?: Screen[]; dark?: boolean; compact?: boolean }) {
  if (!screen?.length) return null;
  const list = compact ? screen.slice(0, 1) : screen;
  return (
    <div className="space-y-1.5">
      {list.map((s) => (
        <div
          key={s.title}
          className={`rounded-2xl px-3 py-2 text-[13px] leading-snug ${dark ? "bg-[#2a1f0e] text-[#ffd9a8] ring-1 ring-[#5a3d14]" : "bg-[#fff4e6] text-[#7a4a12] ring-1 ring-[#f3d9b5]"}`}
        >
          <span className="font-bold">
            🎬 {s.title} <span className="font-normal opacity-75">({s.year} · {s.kind === "tv" ? "TV" : "film"})</span>
          </span>
          {!compact && <span className="block opacity-90">{s.scene}</span>}
        </div>
      ))}
    </div>
  );
}

export function priceLabel(p: number) {
  return p === 0 ? "Free" : "$".repeat(p);
}
