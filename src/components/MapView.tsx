"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";
import { ROUTES, SHAPES, STATIONS, routeById, routeLabel, stationById } from "@/lib/subway";
import type { LiveTrain } from "@/lib/hooks";

export type Pin = { id: string; lat: number; lon: number; label: string; tone?: "stop" | "done" | "next" | "place"; title?: string };

type Props = {
  dark?: boolean;
  trains?: LiveTrain[];
  focusRoute?: string | null;
  /** NYC DOT cameras to show as a layer */
  cams?: { id: string; lat: number; lon: number; name: string }[];
  onCam?: (id: string) => void;
  /** the train you're riding — drawn larger and kept in view */
  highlightTrain?: string | null;
  pins?: Pin[];
  path?: [number, number][];
  me?: { lat: number; lon: number } | null;
  /** change this to re-fit the view to `fit` */
  fitKey?: string;
  fit?: [number, number][];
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
const ATTR = "Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap contributors · Data: MTA, NWS";
const TILE_OPTS = { attribution: ATTR, maxNativeZoom: 16, maxZoom: 19 };

/** Interpolated position of a live train at `nowSec`. */
export function trainLatLon(t: LiveTrain, nowSec: number): [number, number] | null {
  const next = stationById.get(t.next);
  if (!next) return null;
  const prev = t.prev ? stationById.get(t.prev) : null;
  if (t.status === "at" || !prev) return [next.lat, next.lon];
  const progress = Math.min(1, Math.max(0, 1 - (t.eta - nowSec) / Math.max(30, t.run)));
  return [prev.lat + (next.lat - prev.lat) * progress, prev.lon + (next.lon - prev.lon) * progress];
}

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
  const latest = useRef(props);
  latest.current = props;
  const ready = useRef(false);

  // init once
  useEffect(() => {
    let cancelled = false;
    const markers = trainMarkers.current;
    (async () => {
      const mod = await import("leaflet");
      if (cancelled || !el.current || map.current) return;
      L.current = mod.default ?? mod;
      const Lf = L.current;
      const m = Lf.map(el.current, { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([40.735, -73.99], 12);
      map.current = m;
      const theme = latest.current.dark ? TILES.dark : TILES.light;
      tiles.current = Lf.tileLayer(theme.base, TILE_OPTS).addTo(m);
      labels.current = Lf.tileLayer(theme.ref, { ...TILE_OPTS, attribution: "", pane: "overlayPane", opacity: 0.9 }).addTo(m);
      lines.current = Lf.layerGroup().addTo(m);
      stations.current = Lf.layerGroup().addTo(m);
      trainLayer.current = Lf.layerGroup().addTo(m);
      camLayer.current = Lf.layerGroup().addTo(m);
      overlay.current = Lf.layerGroup().addTo(m);
      m.on("zoomend", () => drawStations());
      ready.current = true;
      drawLines();
      drawStations();
      drawOverlay();
      drawTrains();
      drawCams();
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

  function drawLines() {
    const Lf = L.current, g = lines.current;
    if (!Lf || !g) return;
    g.clearLayers();
    const { dark, focusRoute } = latest.current;
    for (const r of ROUTES) {
      const pts = SHAPES[r.id];
      if (!pts) continue;
      const focused = focusRoute === r.id;
      Lf.polyline(pts, {
        color: r.color,
        weight: focused ? 6 : dark ? 3 : 2.5,
        opacity: focusRoute ? (focused ? 1 : 0.15) : dark ? 0.85 : 0.55,
        interactive: false,
      }).addTo(g);
    }
  }

  function drawStations() {
    const Lf = L.current, g = stations.current, m = map.current;
    if (!Lf || !g || !m) return;
    g.clearLayers();
    const z = m.getZoom();
    if (z < 13) return;
    const { dark, focusRoute } = latest.current;
    for (const s of STATIONS) {
      if (focusRoute && !s.routes.includes(focusRoute)) continue;
      const c = Lf.circleMarker([s.lat, s.lon], {
        radius: z >= 15 ? 5 : 3.5,
        color: dark ? "#fff" : "#111",
        weight: 1.5,
        fillColor: dark ? "#111" : "#fff",
        fillOpacity: 1,
      }).addTo(g);
      c.bindTooltip(`${s.name} · ${s.routes.map(routeLabel).join(" ")}`, { direction: "top", offset: [0, -4] });
      c.on("click", () => latest.current.onStation?.(s.id));
    }
  }

  function trainIcon(t: LiveTrain, big: boolean, mine = false) {
    const r = routeById.get(t.route);
    const size = mine ? 30 : big ? 22 : 15;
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
    const { trains = [], focusRoute } = latest.current;
    const now = Date.now() / 1000;
    const seen = new Set<string>();
    for (const t of trains) {
      if (focusRoute && t.route !== focusRoute) continue;
      const pos = trainLatLon(t, now);
      if (!pos) continue;
      seen.add(t.id);
      const mine = latest.current.highlightTrain === t.id;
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
        m.on("click", () => latest.current.onTrain?.(rec.t));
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
      const mk = Lf.circleMarker([c.lat, c.lon], { radius: 5, color: "#fff", weight: 1.5, fillColor: "#e5382d", fillOpacity: 1 }).addTo(g);
      mk.bindTooltip(`📹 ${c.name}`, { direction: "top", offset: [0, -4] });
      mk.on("click", () => latest.current.onCam?.(c.id));
    }
  }

  function drawOverlay() {
    const Lf = L.current, g = overlay.current;
    if (!Lf || !g) return;
    g.clearLayers();
    const { pins = [], path, me, dark } = latest.current;
    if (path && path.length > 1) {
      Lf.polyline(path, { color: dark ? "#fff" : "#111", weight: 3, dashArray: "6 8", opacity: 0.9 }).addTo(g);
    }
    for (const p of pins) {
      const bg = p.tone === "done" ? "#9b9b9b" : p.tone === "next" ? "#00a65a" : p.tone === "place" ? "#ff6319" : "#111";
      const icon = Lf.divIcon({
        className: "pin-icon",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:28px;height:28px;border-radius:999px;background:${bg};color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)">${p.label}</div>`,
      });
      const mk = Lf.marker([p.lat, p.lon], { icon, zIndexOffset: 1000 }).addTo(g);
      if (p.title) mk.bindTooltip(p.title, { direction: "top", offset: [0, -14] });
      mk.on("click", () => latest.current.onPin?.(p.id));
    }
    if (me) {
      Lf.marker([me.lat, me.lon], {
        icon: Lf.divIcon({ className: "me-icon", iconSize: [16, 16], html: '<div class="me-dot"></div>' }),
        zIndexOffset: 2000,
      }).addTo(g);
    }
  }

  function fitView() {
    const m = map.current, Lf = L.current;
    const fit = latest.current.fit;
    if (!m || !Lf || !fit?.length) return;
    if (fit.length === 1) m.setView(fit[0], 15);
    else m.fitBounds(Lf.latLngBounds(fit), { padding: [40, 40], maxZoom: 15 });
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
     
  }, [props.dark, props.focusRoute]);

  useEffect(() => {
    if (!ready.current) return;
    drawTrains();
    // Follow the train you're riding
    const mine = props.highlightTrain ? trainMarkers.current.get(props.highlightTrain) : null;
    if (mine && map.current) map.current.panTo(mine.m.getLatLng(), { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.trains, props.focusRoute, props.highlightTrain]);

  useEffect(() => {
    if (ready.current) drawOverlay();
     
  }, [props.pins, props.path, props.me]);

  useEffect(() => {
    if (ready.current) drawCams();
     
  }, [props.cams]);

  useEffect(() => {
    if (ready.current) fitView();
     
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
