"use client";
import { useSyncExternalStore } from "react";
import type { AlertsPayload, ServiceAlert, Severity } from "@/lib/alerts";
import { applyNetworkConditions } from "@/lib/engine";

export type { ServiceAlert, Severity };

let data: AlertsPayload = { ts: 0, alerts: [], conditions: { blocked: {}, penalty: {}, suspended: [] } };
const listeners = new Set<() => void>();
let started = false;

async function refresh() {
  try {
    const res = await fetch("/api/alerts");
    if (!res.ok) return;
    data = (await res.json()) as AlertsPayload;
    // Feed live service changes into every route estimate
    applyNetworkConditions(data.conditions);
    listeners.forEach((l) => l());
  } catch {}
}

/** Poll MTA service alerts every 2 minutes for the whole app. */
export function startAlerts() {
  if (started) return;
  started = true;
  refresh();
  setInterval(refresh, 120_000);
}

const empty: AlertsPayload = data;
export function useAlerts() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => data,
    () => empty,
  );
}

const RANK: Record<Severity, number> = { suspended: 0, partial: 1, delays: 2, info: 3 };

/** Alerts that matter for a set of lines (and optionally stations), worst first. Info-level only when it names one of the stations. */
export function alertsFor(all: ServiceAlert[], routes: string[], stations: string[] = []) {
  return all
    .filter((a) => a.routes.some((r) => routes.includes(r)))
    .filter((a) => a.severity !== "info" || a.stops.some((s) => stations.includes(s)))
    .sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}

export function worstByRoute(all: ServiceAlert[]) {
  const m = new Map<string, Severity>();
  for (const a of all) {
    if (a.severity === "info") continue;
    for (const r of a.routes) if (!m.has(r) || RANK[a.severity] < RANK[m.get(r)!]) m.set(r, a.severity);
  }
  return m;
}
