import "server-only";

/**
 * NYC Open Data "Permitted Event Information" (tvpp-9vvx): every city-permitted parade, street fair,
 * greenmarket and plaza event, about a year ahead. Free, no key. It has no coordinates — only text like
 * "LEXINGTON AVENUE between EAST 42 STREET and EAST 57 STREET" or "Tompkins Square Park: Tompkins Square Park" —
 * so we place each one ourselves:
 * - street segments: where the street meets each cross street, from the city's street centerline (inkn-q76z), and take the middle
 * - parks, plazas and street addresses: NYC Planning's GeoSearch
 */

export type Permit = {
  id: string;
  name: string;
  type: string;
  date: string; // YYYY-MM-DD, NYC
  start: number | null; // minutes
  end: number | null;
  lat: number;
  lon: number;
  where: string;
};

const PERMITS = "https://data.cityofnewyork.us/resource/tvpp-9vvx.json";
const CENTERLINE = "https://data.cityofnewyork.us/resource/inkn-q76z.json";
const GEOSEARCH = "https://geosearch.planninglabs.nyc/v2/search";

// what's worth going to; skips sports permits, film shoots, sidewalk sales, clean-ups, private block parties
const TYPES = ["Parade", "Street Festival", "Single Block Festival", "BID Multi-Block", "Farmers Market", "Plaza Partner Event", "Plaza Event", "Open Street Partner Event", "Religious Event", "Street Event"];
// "Street Event" and plazas include health-insurance tables, enrollment drives and closures
const NOT_FUN = /enrollment|insurance|medicaid|health plan|metroplus|fidelis|healthfirst|emblem|closure|load[- ]?in|filming|sampling|promo(tion)?\b|voter|census|blood drive|testing|vaccin|answer the call|league|miscellaneous|recycl|afterschool|after school|structure|tabling|outreach|wedding|funeral|memorial|gala\b|class\b|wellness|race for|walk for|walk to end|silent march|candy cart|info(rmation)? (table|session)|^celebration$|^event$/i;
// the catch-all types ("Street Event", plazas, Open Streets) only when the name says it's something to go to
const CATCH_ALL = /Street Event|Plaza|Open Street/;
const FUN = /fest|fair|parade|market|bazaar|carnival|celebrat|music|concert|jazz|dance|salsa|art|film|movie|cinema|food|taste|harvest|halloween|holiday|lunar|diwali|pride|heritage|culture|block party|night|day\b|show|perform|theat|comedy|games|play street|boombox|open streets?/i;

const BORO: Record<string, string> = { Manhattan: "1", Bronx: "2", Brooklyn: "3", Queens: "4", "Staten Island": "5" };

/** "EAST   32 STREET" → "E 32 ST", the way the centerline names streets. */
export function streetKey(s: string) {
  const words = s.toUpperCase().replace(/[.,]/g, " ").trim().split(/\s+/);
  const DIR: Record<string, string> = { EAST: "E", WEST: "W", NORTH: "N", SOUTH: "S" };
  const SUF: Record<string, string> = {
    STREET: "ST", AVENUE: "AVE", BOULEVARD: "BLVD", PLACE: "PL", ROAD: "RD", DRIVE: "DR", PARKWAY: "PKWY", LANE: "LN",
    TERRACE: "TER", COURT: "CT", SQUARE: "SQ", HIGHWAY: "HWY", EXPRESSWAY: "EXPY", PLAZA: "PLZ", TURNPIKE: "TPKE", CONCOURSE: "CONC",
  };
  return words
    .map((w, i) => (i === 0 && DIR[w] && words.length > 2 ? DIR[w] : SUF[w] ?? w.replace(/^(\d+)(ST|ND|RD|TH)$/, "$1")))
    .join(" ");
}

type Line = number[][]; // [lon, lat][]

/** Where two streets meet: the closest pair of points between their segments (if they really touch). */
function meet(a: Line[], b: Line[]): [number, number] | null {
  let best: [number, number] | null = null, bestD = 1e9;
  for (const la of a) for (const pa of [la[0], la[la.length - 1]])
    for (const lb of b) for (const pb of [lb[0], lb[lb.length - 1]]) {
      const d = Math.hypot((pa[0] - pb[0]) * 84_000, (pa[1] - pb[1]) * 111_000);
      if (d < bestD) [bestD, best] = [d, [(pa[1] + pb[1]) / 2, (pa[0] + pb[0]) / 2]];
    }
  return bestD < 40 ? best : null;
}

async function centerline(boro: string, names: string[]) {
  const q = new URLSearchParams({
    $select: "stname_label,the_geom",
    $where: `boroughcode='${boro}' AND stname_label in (${names.map((n) => `'${n.replace(/'/g, "''")}'`).join(",")})`,
    $limit: "3000",
  });
  const res = await fetch(`${CENTERLINE}?${q}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`centerline ${res.status}`);
  const rows = (await res.json()) as { stname_label: string; the_geom: { coordinates: Line[] } }[];
  const by = new Map<string, Line[]>();
  for (const r of rows) by.set(r.stname_label, [...(by.get(r.stname_label) ?? []), ...r.the_geom.coordinates]);
  return by;
}

/** "X between A and B" → the middle of that block (or stretch). */
async function segment(boro: string, street: string, a: string, b: string): Promise<[number, number] | null> {
  const [s, x, y] = [street, a, b].map(streetKey);
  const lines = await centerline(boro, [s, x, y]);
  const main = lines.get(s);
  if (!main) return null;
  const p = lines.get(x) && meet(main, lines.get(x)!), q = lines.get(y) && meet(main, lines.get(y)!);
  if (p && q) return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  return p || q || null;
}

async function geosearch(text: string, boroName: string): Promise<[number, number] | null> {
  const q = new URLSearchParams({ text: `${text}, ${boroName}`, size: "1" });
  const res = await fetch(`${GEOSEARCH}?${q}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const f = ((await res.json()) as { features?: { geometry: { coordinates: [number, number] }; properties: { borough?: string } }[] }).features?.[0];
  if (!f || (f.properties.borough && f.properties.borough !== boroName)) return null;
  return [f.geometry.coordinates[1], f.geometry.coordinates[0]];
}

// places don't move: remember them for the life of the server
const placed = new Map<string, [number, number] | null>();

/** Where an event is, from its location text. Parades list their whole route; we use where it starts. */
export async function locate(where: string, boroName: string): Promise<[number, number] | null> {
  const key = `${boroName}|${where}`;
  if (placed.has(key)) return placed.get(key)!;
  const boro = BORO[boroName];
  const first = where.split(/,\s{0,2}(?=[A-Z0-9])/)[0].trim();
  let at: [number, number] | null = null;
  try {
    const seg = first.match(/^(.+?) between (.+?) and (.+)$/i);
    const park = first.match(/^([^:]+):/);
    if (seg && boro) at = await segment(boro, seg[1], seg[2], seg[3]);
    else if (park) at = await geosearch(park[1].trim(), boroName);
    else if (/^\d/.test(first)) at = await geosearch(first, boroName);
    if (!at && park) at = await geosearch(park[1].trim(), boroName);
  } catch {
    return null; // a network hiccup: try again next time rather than remembering "nowhere"
  }
  placed.set(key, at);
  return at;
}

type Raw = { event_id: string; event_name: string; event_type: string; start_date_time: string; end_date_time?: string; event_borough: string; event_location?: string };

const ord = (n: string) => n + (/1[123]$/.test(n) ? "th" : n.endsWith("1") ? "st" : n.endsWith("2") ? "nd" : n.endsWith("3") ? "rd" : "th");
const cap = (w: string) => (/^[A-Z0-9.'-]+$/.test(w) && w.length > 1 ? w[0] + w.slice(1).toLowerCase() : w);
/** "2 AVENUE between EAST   32 STREET and EAST   33 STREET" → "2nd Avenue at East 32nd Street"; "Tompkins Square Park: …" → "Tompkins Square Park" */
function pretty(where: string) {
  const first = where.split(/,\s{0,2}(?=[A-Z0-9])/)[0].replace(/\s+/g, " ").trim();
  const park = first.match(/^([^:]+):/);
  const seg = first.match(/^(.+?) between (.+?) and (.+)$/i);
  // "32 STREET" → "32nd Street", but a house number stays a number ("1230 65 STREET" → "1230 65th Street")
  const SUFFIX = /^(STREET|AVENUE|ROAD|PLACE|DRIVE|TERRACE|LANE|COURT|ST|AVE|RD|PL)$/i;
  const words = (s: string) => s.split(" ").map((w, i, a) => (/^\d+$/.test(w) && SUFFIX.test(a[i + 1] ?? "") ? ord(w) : cap(w))).join(" ");
  if (park) return words(park[1].trim());
  if (seg) return `${words(seg[1])} at ${words(seg[2])}`;
  return words(first);
}

const mins = (t?: string) => (t ? +t.slice(11, 13) * 60 + +t.slice(14, 16) : null);
const title = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s).replace(/\s+/g, " ").trim();

/** Permitted public events from `from` to `to` (YYYY-MM-DD, inclusive), placed on the map. */
export async function permits(from: string, to: string): Promise<Permit[]> {
  const q = new URLSearchParams({
    $select: "event_id,event_name,event_type,start_date_time,end_date_time,event_borough,event_location",
    $where: `start_date_time >= '${from}T00:00:00' AND start_date_time <= '${to}T23:59:59' AND event_type in (${TYPES.map((t) => `'${t}'`).join(",")})`,
    $order: "start_date_time",
    $limit: "2000",
  });
  const res = await fetch(`${PERMITS}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`permits ${res.status}`);
  const rows = ((await res.json()) as Raw[]).filter(
    (r) => r.event_location && !NOT_FUN.test(r.event_name) && (!CATCH_ALL.test(r.event_type) || FUN.test(r.event_name)),
  );

  // one lookup per distinct place, a few at a time
  const places = [...new Set(rows.map((r) => `${r.event_borough}|${r.event_location}`))];
  const queue = [...places];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        const [b, ...w] = p.split("|");
        await locate(w.join("|"), b);
      }
    }),
  );

  const seen = new Set<string>();
  return rows.flatMap((r) => {
    const at = placed.get(`${r.event_borough}|${r.event_location}`);
    if (!at) return [];
    const date = r.start_date_time.slice(0, 10);
    const name = title(r.event_name);
    // greenmarkets and multi-day fairs are filed once per day (and sometimes twice)
    const k = `${name}|${date}|${at.map((x) => x.toFixed(3))}`;
    if (seen.has(k)) return [];
    seen.add(k);
    const start = mins(r.start_date_time), end = mins(r.end_date_time);
    return [
      {
        id: `permit-${r.event_id}-${date}`,
        name,
        type: r.event_type,
        date,
        start: start === 0 ? null : start, // midnight means "all day"
        end: end === 0 || (end != null && start != null && end <= start) ? null : end,
        lat: at[0],
        lon: at[1],
        where: pretty(r.event_location!),
      },
    ];
  });
}
