import "server-only";
import { routeById, stationsBetween, type NetworkConditions } from "@/lib/subway";

const FEED = "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts.json";

/** suspended: avoid the line · partial: part of the line is out · delays: slower · info: heads-up */
export type Severity = "suspended" | "partial" | "delays" | "info";

export type ServiceAlert = {
  id: string;
  routes: string[];
  stops: string[];
  severity: Severity;
  type: string;
  header: string;
  description: string | null;
  planned: boolean;
  /** for partial suspensions: the stations with no service */
  segment?: string[];
};

export type AlertsPayload = { ts: number; alerts: ServiceAlert[]; conditions: NetworkConditions };

const DELAY_PENALTY = 6 * 60;
const PARTIAL_PENALTY = 4 * 60;

/** "No [1] between 137 St-City College and 168 St-Washington Hts" → the stations in between. */
function segmentOf(route: string, header: string) {
  const m = header.split("\n")[0].match(/between (.+?) and (.+?)(?:[.,;(]|$|\n)/i);
  return m ? stationsBetween(route, m[1].trim(), m[2].trim()) : null;
}

function severityOf(type: string): Severity {
  const t = type.toLowerCase();
  if (t.includes("part suspended")) return "partial";
  if (t.includes("suspended") || t.includes("no scheduled service")) return "suspended";
  if (t.includes("delay") || t.includes("reduced service")) return "delays";
  return "info";
}

const baseRoute = (r: string) => (r.endsWith("X") && routeById.has(r.slice(0, -1)) ? r.slice(0, -1) : r);

type Translation = { text: string; language: string };
type RawAlert = {
  active_period?: { start?: number | string; end?: number | string }[];
  informed_entity?: { route_id?: string; stop_id?: string; agency_id?: string }[];
  header_text?: { translation?: Translation[] };
  description_text?: { translation?: Translation[] };
  "transit_realtime.mercury_alert"?: { alert_type?: string };
};

const plain = (t?: { translation?: Translation[] }) => t?.translation?.find((x) => x.language === "en")?.text?.trim() || null;

let cache: { at: number; data: AlertsPayload } | null = null;

/** Currently active subway alerts, cached for 60s. */
export async function getAlerts(): Promise<AlertsPayload> {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  const res = await fetch(FEED, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(String(res.status));
  const json = (await res.json()) as { entity: { id: string; alert: RawAlert }[] };
  const now = Math.floor(Date.now() / 1000);
  const alerts: ServiceAlert[] = [];
  for (const { id, alert: a } of json.entity) {
    const active = (a.active_period ?? []).some((p) => Number(p.start ?? 0) <= now && (!p.end || now <= Number(p.end)));
    if (!active) continue;
    const ents = (a.informed_entity ?? []).filter((e) => !e.agency_id || e.agency_id === "MTASBWY");
    const routes = [...new Set(ents.map((e) => e.route_id && baseRoute(e.route_id)).filter((r): r is string => !!r && routeById.has(r)))];
    if (!routes.length) continue;
    const type = a["transit_realtime.mercury_alert"]?.alert_type ?? "Notice";
    const header = plain(a.header_text);
    if (!header) continue;
    const severity = severityOf(type);
    const segment = severity === "partial" && routes.length === 1 ? segmentOf(routes[0], header) : null;
    alerts.push({
      id,
      ...(segment ? { segment } : {}),
      routes,
      stops: [...new Set(ents.map((e) => e.stop_id?.replace(/[NS]$/, "")).filter((s): s is string => !!s))],
      severity,
      type,
      header,
      description: plain(a.description_text),
      planned: type.startsWith("Planned"),
    });
  }
  const rank: Record<Severity, number> = { suspended: 0, partial: 1, delays: 2, info: 3 };
  alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
  const conditions: NetworkConditions = { blocked: {}, penalty: {}, suspended: [] };
  for (const a of alerts) {
    for (const r of a.routes) {
      if (a.severity === "suspended") conditions.suspended.push(r);
      else if (a.severity === "partial" && a.segment) conditions.blocked[r] = [...(conditions.blocked[r] ?? []), ...a.segment];
      else if (a.severity === "partial") conditions.penalty[r] = Math.max(conditions.penalty[r] ?? 0, PARTIAL_PENALTY);
      else if (a.severity === "delays") conditions.penalty[r] = Math.max(conditions.penalty[r] ?? 0, DELAY_PENALTY);
    }
  }
  conditions.suspended = [...new Set(conditions.suspended)];
  const data = { ts: now, alerts, conditions };
  cache = { at: Date.now(), data };
  return data;
}
