"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type * as Leaflet from "leaflet";
import { ROUTES, SHAPES, STATIONS, routeById, routeLabel, trainLatLon } from "@/lib/subway";
import type { LiveTrain } from "@/lib/hooks";

export type Pin = { id: string; lat: number; lon: number; label: string; tone?: "stop" | "done" | "next" | "place"; title?: string };

/** A drawn segment of a trip: subway legs in line colors, walks dashed. */
export type RouteLine = { pts: [number, number][]; color: string; dashed?: boolean };

/** NYC Ferry and Staten Island Ferry routes and landings, for the Ferry layer. */
export type FerryMap = { routes: { id: string; name: string; color: string; shapes: [number, number][][] }[]; landings: { id: string; name: string; lat: number; lon: number; routes: string[] }[] };
export type BusStopPin = { id: string; name: string; lat: number; lon: number; routes: string[] };
export type Viewport = { zoom: number; bbox: [number, number, number, number] };
/** A bus or ferry on the move, drawn like a train. */
export type VehiclePin = { id: string; kind: "bus" | "ferry"; route: string; name: string; color: string; lat: number; lon: number; bearing: number | null; to: string };

export type MapHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  /** frame these points inside the visible area (between top bar and sheet) */
  frame: (pts: [number, number][], maxZoom?: number) => void;
};

type Props = {
  /** imperative controls (zoom, frame) */
  handle?: Ref<MapHandle>;
  dark?: boolean;
  trains?: LiveTrain[];
  focusRoute?: string | null;
  /** NYC DOT cameras to show as a layer */
  cams?: { id: string; lat: number; lon: number; name: string }[];
  onCam?: (id: string) => void;
  /** ferry routes and landings to draw (the Ferry toggle) */
  ferry?: FerryMap;
  onLanding?: (id: string) => void;
  /** bus stops to draw (the Bus toggle, zoomed in) */
  busStops?: BusStopPin[];
  onBusStop?: (id: string) => void;
  /** live buses and ferries */
  vehicles?: VehiclePin[];
  /** one bus route being followed: its line and stops */
  busRoute?: { color: string; stops: BusStopPin[]; path: [number, number][][] } | null;
  /** following one bus or ferry route: the subway lines, stations and trains step aside */
  hideSubway?: boolean;
  /** the map moved or zoomed: its zoom and bounds (minLat, minLon, maxLat, maxLon) */
  onViewport?: (v: Viewport) => void;
  /** the train you're riding — drawn larger */
  highlightTrain?: string | null;
  /** keep the highlighted train in view */
  followTrain?: boolean;
  pins?: Pin[];
  path?: [number, number][];
  routeLines?: RouteLine[];
  /** declutter: only these lines' trains and these stations (while a trip is shown) */
  onlyRoutes?: string[];
  onlyStations?: string[];
  me?: { lat: number; lon: number } | null;
  /** the "me" dot is a stand-in (no location fix): draw it hollow */
  meApprox?: boolean;
  /** how sure the phone is of `me`, in meters — drawn as a soft circle like Maps */
  meAcc?: number;
  /** change this to re-fit the view to `fit` */
  fitKey?: string;
  fit?: [number, number][];
  /** pixels hidden under overlays, so framing keeps things visible */
  padTop?: number;
  padBottom?: number;
  /** the user dragged or tapped the map itself */
  onInteract?: () => void;
  /** show +/- buttons (PLAN map) */
  zoomButtons?: boolean;
  onTrain?: (t: LiveTrain) => void;
  onStation?: (id: string) => void;
  onPin?: (id: string) => void;
  className?: string;
};

// Esri canvas basemaps: keyless, calm, and they come in light + dark.
const esri = (name: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${name}/MapServer/tile/{z}/{y}/{x}`;
const TILES = {
  light: { base: esri("World_Light_Gray_Base"), ref: esri("World_Light_Gray_Reference") },
  dark: { base: esri("World_Dark_Gray_Base"), ref: esri("World_Dark_Gray_Reference") },
};
const ATTR = "Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap contributors · Data: MTA, NYC Ferry, NWS";
// crossOrigin so the service worker can keep tiles for underground use
const TILE_OPTS = { attribution: ATTR, maxNativeZoom: 16, maxZoom: 19, crossOrigin: true };

/** Interpolated position of a live train at `nowSec`. */
export { trainLatLon };

export default function MapView(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const tiles = useRef<Leaflet.TileLayer | null>(null);
  const labels = useRef<Leaflet.TileLayer | null>(null);
  const lines = useRef<Leaflet.LayerGroup | null>(null);
  const stations = useRef<Leaflet.LayerGroup | null>(null);
  const trainLayer = useRef<Leaflet.LayerGroup | null>(null);
  const trainMarkers = useRef(new Map<string, { m: Leaflet.Marker; t: LiveTrain; key: string }>());
  const overlay = useRef<Leaflet.LayerGroup | null>(null);
  const camLayer = useRef<Leaflet.LayerGroup | null>(null);
  const ferryLayer = useRef<Leaflet.LayerGroup | null>(null);
  const busLayer = useRef<Leaflet.LayerGroup | null>(null);
  const vehicleLayer = useRef<Leaflet.LayerGroup | null>(null);
  const routeLayer = useRef<Leaflet.LayerGroup | null>(null);
  const vehicleMarkers = useRef(new Map<string, { m: Leaflet.Marker; key: string }>());
  const latest = useRef(props);
  latest.current = props;
  const ready = useRef(false);
  const lastFit = useRef(0);

  useImperativeHandle(props.handle, () => ({
    zoomIn: () => map.current?.zoomIn(),
    zoomOut: () => map.current?.zoomOut(),
    frame: (pts, maxZoom = 16) => frame(pts, maxZoom),
  }));

  // init once
  useEffect(() => {
    let cancelled = false;
    const markers = trainMarkers.current;
    (async () => {
      const mod = await import("leaflet");
      if (cancelled || !el.current || map.current) return;
      L.current = mod.default ?? mod;
      const Lf = L.current;
      const m = Lf.map(el.current, { zoomControl: false, attributionControl: true, preferCanvas: true, tapTolerance: 20 }).setView([40.735, -73.99], 12);
      // the "Leaflet" credit link must open in a new tab, never replace the app
      m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
      map.current = m;
      if (latest.current.zoomButtons) Lf.control.zoom({ position: "bottomright" }).addTo(m);
      const theme = latest.current.dark ? TILES.dark : TILES.light;
      tiles.current = Lf.tileLayer(theme.base, TILE_OPTS).addTo(m);
      labels.current = Lf.tileLayer(theme.ref, { ...TILE_OPTS, attribution: "", pane: "overlayPane", opacity: 0.9 }).addTo(m);
      lines.current = Lf.layerGroup().addTo(m);
      stations.current = Lf.layerGroup().addTo(m);
      trainLayer.current = Lf.layerGroup().addTo(m);
      ferryLayer.current = Lf.layerGroup().addTo(m);
      busLayer.current = Lf.layerGroup().addTo(m);
      routeLayer.current = Lf.layerGroup().addTo(m);
      vehicleLayer.current = Lf.layerGroup().addTo(m);
      camLayer.current = Lf.layerGroup().addTo(m);
      overlay.current = Lf.layerGroup().addTo(m);
      m.on("zoomend", () => { drawStations(); drawFerry(); });
      m.on("moveend", () => {
        const b = m.getBounds();
        latest.current.onViewport?.({ zoom: m.getZoom(), bbox: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()] });
      });
      // Only user gestures count as "interacting" (programmatic moves don't fire these)
      m.on("dragstart", () => latest.current.onInteract?.());
      m.on("click", () => latest.current.onInteract?.());
      ready.current = true;
      drawLines();
      drawStations();
      drawOverlay();
      drawTrains();
      drawCams();
      drawFerry();
      drawBus();
      drawVehicles();
      drawRoute();
      fitView();
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      ready.current = false;
      markers.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function frame(pts: [number, number][], maxZoom = 16) {
    const m = map.current, Lf = L.current;
    if (!m || !Lf || !pts.length) return;
    const top = (latest.current.padTop ?? 0) + 16, bottom = (latest.current.padBottom ?? 0) + 16;
    if (pts.length === 1) {
      // center the point in the visible band between the top bar and the sheet
      const z = Math.min(maxZoom, 15);
      const target = m.project(pts[0], z).add([0, (bottom - top) / 2]);
      m.setView(m.unproject(target, z), z, { animate: true });
    } else {
      m.fitBounds(Lf.latLngBounds(pts), { paddingTopLeft: [28, top], paddingBottomRight: [64, bottom], maxZoom, animate: true });
    }
  }

  function drawLines() {
    const Lf = L.current, g = lines.current;
    if (!Lf || !g) return;
    g.clearLayers();
    if (latest.current.hideSubway) return;
    const { dark, focusRoute, routeLines } = latest.current;
    const dim = !!focusRoute || !!routeLines?.length;
    for (const r of ROUTES) {
      const pts = SHAPES[r.id];
      if (!pts) continue;
      const focused = focusRoute === r.id;
      Lf.polyline(pts, {
        color: r.color,
        dashArray: r.id === "FERRY" ? "6 8" : undefined,
        weight: focused ? 6 : dark ? 3 : 2.5,
        opacity: dim ? (focused ? 1 : 0.18) : dark ? 0.85 : 0.55,
        interactive: false,
      }).addTo(g);
    }
  }

  function drawStations() {
    const Lf = L.current, g = stations.current, m = map.current;
    if (!Lf || !g || !m) return;
    g.clearLayers();
    if (latest.current.hideSubway) return;
    const z = m.getZoom();
    if (z < 13) return;
    const { dark, focusRoute, onlyStations } = latest.current;
    const only = onlyStations?.length ? new Set(onlyStations) : null;
    for (const s of STATIONS) {
      if (only ? !only.has(s.id) : focusRoute && !s.routes.includes(focusRoute)) continue;
      const c = Lf.circleMarker([s.lat, s.lon], {
        radius: z >= 15 ? 6 : 4.5,
        color: dark ? "#fff" : "#111",
        weight: 1.5,
        fillColor: dark ? "#111" : "#fff",
        fillOpacity: 1,
      }).addTo(g);
      c.bindTooltip(`${s.name} · ${s.routes.map(routeLabel).join(" ")}`, { direction: "top", offset: [0, -4] });
      c.on("click", (e) => {
        Lf.DomEvent.stopPropagation(e);
        latest.current.onStation?.(s.id);
      });
    }
  }

  function trainIcon(t: LiveTrain, big: boolean, mine = false) {
    const r = routeById.get(t.route);
    const size = mine ? 30 : big ? 22 : 16;
    const label = routeLabel(t.route);
    return L.current!.divIcon({
      className: "train-icon",
      iconSize: [size, size],
      html: `<div class="train-dot${mine ? " pulse-go" : ""}" style="width:${size}px;height:${size}px;background:${r?.color};color:${r?.text};font-size:${big ? (label.length > 1 ? 9 : 12) : 8}px">${big || label.length === 1 ? label : ""}</div>`,
    });
  }

  function drawTrains() {
    const Lf = L.current, g = trainLayer.current;
    if (!Lf || !g) return;
    const { focusRoute, highlightTrain, onlyRoutes, hideSubway } = latest.current;
    const trains = hideSubway ? [] : (latest.current.trains ?? []);
    const now = Date.now() / 1000;
    const seen = new Set<string>();
    for (const t of trains) {
      const mine = highlightTrain === t.id;
      if (focusRoute && t.route !== focusRoute && !mine) continue;
      if (onlyRoutes?.length && !onlyRoutes.includes(t.route) && !mine) continue;
      const pos = trainLatLon(t, now);
      if (!pos) continue;
      seen.add(t.id);
      const big = !!focusRoute || mine;
      const key = `${t.route}|${big}|${mine}`;
      const existing = trainMarkers.current.get(t.id);
      if (existing) {
        existing.t = t;
        existing.m.setLatLng(pos);
        if (existing.key !== key) {
          existing.m.setIcon(trainIcon(t, big, mine));
          existing.m.setZIndexOffset(mine ? 1500 : 500);
          existing.key = key;
        }
      } else {
        const m = Lf.marker(pos, { icon: trainIcon(t, big, mine), zIndexOffset: mine ? 1500 : 500 }).addTo(g);
        const rec = { m, t, key };
        m.on("click", (e) => {
          Lf.DomEvent.stopPropagation(e);
          latest.current.onTrain?.(rec.t);
        });
        trainMarkers.current.set(t.id, rec);
      }
    }
    for (const [id, rec] of trainMarkers.current) {
      if (!seen.has(id)) {
        rec.m.remove();
        trainMarkers.current.delete(id);
      }
    }
  }

  function drawCams() {
    const Lf = L.current, g = camLayer.current;
    if (!Lf || !g) return;
    g.clearLayers();
    for (const c of latest.current.cams ?? []) {
      const mk = Lf.circleMarker([c.lat, c.lon], { radius: 6, color: "#fff", weight: 1.5, fillColor: "#e5382d", fillOpacity: 1 }).addTo(g);
      mk.bindTooltip(`📹 ${c.name}`, { direction: "top", offset: [0, -4] });
      mk.on("click", (e) => {
        Lf.DomEvent.stopPropagation(e);
        latest.current.onCam?.(c.id);
      });
    }
  }

  /** The Ferry layer: each route's line in its colour, landings as rings in the colour of their first route. */
  function drawFerry() {
    const Lf = L.current, g = ferryLayer.current, m = map.current;
    if (!Lf || !g || !m) return;
    g.clearLayers();
    const { ferry, dark } = latest.current;
    if (!ferry) return;
    const z = m.getZoom();
    for (const r of ferry.routes) for (const pts of r.shapes) Lf.polyline(pts, { color: r.color, weight: z >= 13 ? 4 : 3, opacity: 0.9, lineCap: "round", interactive: false }).addTo(g);
    const colorOf = new Map(ferry.routes.map((r) => [r.id, r.color]));
    for (const s of ferry.landings) {
      const c = Lf.circleMarker([s.lat, s.lon], { radius: z >= 13 ? 7 : 5, color: colorOf.get(s.routes[0]) ?? "#fff", weight: 3, fillColor: dark ? "#111" : "#fff", fillOpacity: 1 }).addTo(g);
      c.bindTooltip(`⛴ ${s.name} · ${s.routes.join(" ")}`, { direction: "top", offset: [0, -6] });
      c.on("click", (e) => {
        Lf.DomEvent.stopPropagation(e);
        latest.current.onLanding?.(s.id);
      });
    }
  }

  /** The Bus layer: stops as small dots, their routes in the tooltip. */
  function drawBus() {
    const Lf = L.current, g = busLayer.current;
    if (!Lf || !g) return;
    g.clearLayers();
    for (const s of latest.current.busStops ?? []) {
      const live = s.routes.length > 0;
      const c = Lf.circleMarker([s.lat, s.lon], { radius: 5, color: "#fff", weight: 1.5, fillColor: live ? "#2d7ff9" : "#5b6577", fillOpacity: 1 }).addTo(g);
      c.bindTooltip(`🚌 ${s.name}${live ? " · " + s.routes.join(" ") : ""}`, { direction: "top", offset: [0, -4] });
      c.on("click", (e) => {
        Lf.DomEvent.stopPropagation(e);
        latest.current.onBusStop?.(s.id);
      });
    }
  }

  /** The one bus route being followed: its line through its stops, in its colour, and the stops as dots. */
  function drawRoute() {
    const Lf = L.current, g = routeLayer.current;
    if (!Lf || !g) return;
    g.clearLayers();
    const r = latest.current.busRoute;
    if (!r) return;
    for (const pts of r.path) {
      Lf.polyline(pts, { color: "#000", weight: 9, opacity: 0.35, interactive: false }).addTo(g);
      Lf.polyline(pts, { color: r.color, weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round", interactive: false }).addTo(g);
    }
    for (const s of r.stops) {
      const c = Lf.circleMarker([s.lat, s.lon], { radius: 4.5, color: "#fff", weight: 1.5, fillColor: r.color, fillOpacity: 1 }).addTo(g);
      c.bindTooltip(`🚌 ${s.name}`, { direction: "top", offset: [0, -4] });
      c.on("click", (e) => {
        Lf.DomEvent.stopPropagation(e);
        latest.current.onBusStop?.(s.id);
      });
    }
  }

  /** Live buses and ferries: a dot in the route's colour with its name, nudged to the new position each poll. */
  function drawVehicles() {
    const Lf = L.current, g = vehicleLayer.current;
    if (!Lf || !g) return;
    const seen = new Set<string>();
    for (const v of latest.current.vehicles ?? []) {
      seen.add(v.id);
      const key = `${v.route}|${v.color}|${v.to}`;
      const existing = vehicleMarkers.current.get(v.id);
      if (existing) {
        existing.m.setLatLng([v.lat, v.lon]);
        if (existing.key !== key) {
          existing.m.setIcon(vehicleIcon(v));
          existing.m.setTooltipContent(vehicleTip(v));
          existing.key = key;
        }
      } else {
        const m = Lf.marker([v.lat, v.lon], { icon: vehicleIcon(v), zIndexOffset: 400, interactive: true }).addTo(g);
        m.bindTooltip(vehicleTip(v), { direction: "top", offset: [0, -10] });
        vehicleMarkers.current.set(v.id, { m, key });
      }
    }
    for (const [id, rec] of vehicleMarkers.current) {
      if (!seen.has(id)) {
        rec.m.remove();
        vehicleMarkers.current.delete(id);
      }
    }
  }
  function vehicleIcon(v: VehiclePin) {
    const size = v.kind === "ferry" ? 24 : 20;
    const label = v.kind === "ferry" ? "⛴" : v.route.replace(/-SBS$/, "+"); // M86-SBS → M86+, the MTA's own shorthand for Select Bus Service
    return L.current!.divIcon({
      className: "train-icon",
      iconSize: [size, size],
      html: `<div class="train-dot" style="width:${size}px;height:${size}px;background:${v.color};color:#fff;font-size:${label.length > 3 ? 7 : label.length > 2 ? 8 : 10}px;border-radius:${v.kind === "ferry" ? "999px" : "6px"}">${label}</div>`,
    });
  }
  const vehicleTip = (v: VehiclePin) => `${v.kind === "ferry" ? "⛴ " : "🚌 "}${v.name}${v.to ? ` → ${v.to}` : ""}`;

  function drawOverlay() {
    const Lf = L.current, g = overlay.current;
    if (!Lf || !g) return;
    g.clearLayers();
    const { pins = [], path, me, dark, routeLines } = latest.current;
    for (const seg of routeLines ?? []) {
      if (seg.pts.length < 2) continue;
      if (!seg.dashed) Lf.polyline(seg.pts, { color: dark ? "#000" : "#fff", weight: 10, opacity: 0.6, interactive: false }).addTo(g);
      Lf.polyline(seg.pts, { color: seg.color, weight: seg.dashed ? 4 : 6, dashArray: seg.dashed ? "2 9" : undefined, lineCap: "round", opacity: 1, interactive: false }).addTo(g);
    }
    if (path && path.length > 1) {
      Lf.polyline(path, { color: dark ? "#fff" : "#111", weight: 3, dashArray: "6 8", opacity: 0.9 }).addTo(g);
    }
    for (const p of pins) {
      const bg = p.tone === "done" ? "#9b9b9b" : p.tone === "next" ? "#00a65a" : p.tone === "place" ? "#ff6319" : "#111";
      const icon = Lf.divIcon({
        className: "pin-icon",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: `<div style="width:32px;height:32px;border-radius:999px;background:${bg};color:#fff;display:grid;place-items:center;font-weight:700;font-size:14px;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)">${p.label}</div>`,
      });
      const mk = Lf.marker([p.lat, p.lon], { icon, zIndexOffset: 1000 }).addTo(g);
      if (p.title) mk.bindTooltip(p.title, { direction: "top", offset: [0, -16] });
      mk.on("click", (e) => {
        Lf.DomEvent.stopPropagation(e);
        latest.current.onPin?.(p.id);
      });
    }
    if (me) {
      const acc = latest.current.meAcc;
      if (acc && acc > 25) Lf.circle([me.lat, me.lon], { radius: acc, color: "#2f80ff", weight: 1, opacity: 0.4, fillOpacity: 0.1, interactive: false }).addTo(g);
      Lf.marker([me.lat, me.lon], {
        icon: Lf.divIcon({ className: "me-icon", iconSize: [16, 16], html: `<div class="me-dot${latest.current.meApprox ? " approx" : ""}"></div>` }),
        zIndexOffset: 2000,
      }).addTo(g);
    }
  }

  function fitView() {
    const fit = latest.current.fit;
    if (!fit?.length) return;
    lastFit.current = Date.now();
    frame(fit, 16);
  }

  // reactive updates
  useEffect(() => {
    if (!ready.current || !tiles.current) return;
    const theme = props.dark ? TILES.dark : TILES.light;
    tiles.current.setUrl(theme.base);
    labels.current?.setUrl(theme.ref);
    el.current?.classList.toggle("dark", !!props.dark);
    drawLines();
    drawStations();
    drawTrains();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.dark, props.focusRoute, props.routeLines, props.onlyStations?.join(), props.onlyRoutes?.join(), props.hideSubway]);

  useEffect(() => {
    if (ready.current) drawRoute();
  }, [props.busRoute]);

  useEffect(() => {
    if (!ready.current) return;
    drawTrains();
    const mine = props.followTrain && props.highlightTrain ? trainMarkers.current.get(props.highlightTrain) : null;
    if (mine) frame([[mine.m.getLatLng().lat, mine.m.getLatLng().lng]], 15);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.trains, props.focusRoute, props.highlightTrain, props.followTrain]);

  useEffect(() => {
    if (ready.current) drawOverlay();
     
  }, [props.pins, props.path, props.me, props.meApprox, props.meAcc, props.routeLines]);

  useEffect(() => {
    if (ready.current) drawCams();

  }, [props.cams]);

  useEffect(() => {
    if (ready.current) drawFerry();
  }, [props.ferry, props.dark]);

  useEffect(() => {
    if (ready.current) drawBus();
  }, [props.busStops]);

  useEffect(() => {
    if (ready.current) drawVehicles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.vehicles]);

  // The sheet often resizes right after a new framing — re-frame so nothing hides under it
  useEffect(() => {
    if (ready.current && Date.now() - lastFit.current < 1500) frame(latest.current.fit ?? [], 16);
     
  }, [props.padBottom]);

  useEffect(() => {
    if (ready.current) fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.fitKey]);

  // animate trains between polls
  useEffect(() => {
    const id = setInterval(() => {
      if (!ready.current) return;
      const now = Date.now() / 1000;
      for (const rec of trainMarkers.current.values()) {
        const pos = trainLatLon(rec.t, now);
        if (pos) rec.m.setLatLng(pos);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return <div ref={el} className={`h-full w-full ${props.dark ? "dark" : ""} ${props.className ?? ""}`} />;
}
