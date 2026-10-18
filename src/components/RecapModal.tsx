"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildRecap, type Recap } from "@/lib/recap";
import { getTrip, setTrip, useTrip } from "@/lib/store";
import { audienceLine } from "@/lib/engine";
import { fmtDate, fmtMin } from "@/lib/time";
import { placeArt } from "@/components/ui";

const W = 1080, H = 1350;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draw the "Your NYC Day" poster. */
async function draw(canvas: HTMLCanvasElement, r: Recap, meta: { date: string; title: string; line: string | null }) {
  const ctx = canvas.getContext("2d")!;
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, W, H);

  const mark = await loadImage("/logo/mark.svg");
  if (mark) ctx.drawImage(mark, 66, 60, 230, 86);
  ctx.fillStyle = "#8a8a8a";
  ctx.font = `600 28px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(meta.date.toUpperCase(), W - 72, 112);
  ctx.textAlign = "left";

  // Title + AI one-liner
  ctx.fillStyle = "#f6f4ef";
  ctx.font = `800 76px ${FONT}`;
  wrap(ctx, meta.title, W - 144).slice(0, 2).forEach((l, i) => ctx.fillText(l, 72, 250 + i * 84));
  const titleLines = Math.min(2, wrap(ctx, meta.title, W - 144).length);
  let y = 250 + (titleLines - 1) * 84 + 58;
  if (meta.line) {
    ctx.fillStyle = "#b5b5b5";
    ctx.font = `400 32px ${FONT}`;
    for (const l of wrap(ctx, meta.line, W - 144).slice(0, 2)) {
      ctx.fillText(l, 72, y);
      y += 42;
    }
  }

  // Route map
  // Everything below the map needs ~384px plus the footer; the map takes what's left
  const mapY = Math.max(y + 10, 380), mapX = 72, mapW = W - 144;
  const mapH = Math.max(300, Math.min(470, H - 96 - 384 - mapY));
  ctx.fillStyle = "#1b1d22";
  roundRect(ctx, mapX, mapY, mapW, mapH, 36);
  ctx.fill();
  const all = [...r.points, ...r.lines.flatMap((l) => l.pts)];
  const lats = all.map((p) => p[0]), lons = all.map((p) => p[1]);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  const minX = Math.min(...lons) * k, maxX = Math.max(...lons) * k, minY = Math.min(...lats), maxY = Math.max(...lats);
  const pad = 56;
  const s = Math.min((mapW - pad * 2) / Math.max(1e-6, maxX - minX), (mapH - pad * 2) / Math.max(1e-6, maxY - minY));
  const ox = mapX + (mapW - (maxX - minX) * s) / 2, oy = mapY + (mapH - (maxY - minY) * s) / 2;
  const P = ([la, lo]: [number, number]) => [ox + (lo * k - minX) * s, oy + (maxY - la) * s] as const;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const seg of r.lines) {
    if (seg.pts.length < 2) continue;
    ctx.beginPath();
    seg.pts.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p))));
    ctx.setLineDash(seg.dashed ? [2, 16] : []);
    ctx.strokeStyle = seg.dashed ? "rgba(255,255,255,.55)" : seg.color;
    ctx.lineWidth = seg.dashed ? 6 : 12;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // start + numbered stops
  const [sx, sy] = P(r.points[0]);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(sx, sy, 10, 0, Math.PI * 2);
  ctx.fill();
  r.places.forEach(({ place }, i) => {
    const [x, yy] = P([place.lat, place.lon]);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, yy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#111";
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), x, yy + 8);
    ctx.textAlign = "left";
  });

  // Stats
  const stats: [string, string][] = [
    [String(r.places.length), r.places.length === 1 ? "place" : "places"],
    [String(r.rides), r.rides === 1 ? "subway ride" : "subway rides"],
    [String(r.hoods.length), r.hoods.length === 1 ? "neighborhood" : "neighborhoods"],
    [r.miles.toFixed(1), "miles"],
  ];
  const tY = mapY + mapH + 28, tW = (mapW - 3 * 20) / 4;
  stats.forEach(([n, label], i) => {
    const x = mapX + i * (tW + 20);
    ctx.fillStyle = "#1b1d22";
    roundRect(ctx, x, tY, tW, 150, 28);
    ctx.fill();
    ctx.fillStyle = "#f6f4ef";
    ctx.font = `800 62px ${FONT}`;
    ctx.fillText(n, x + 26, tY + 82);
    ctx.fillStyle = "#9a9a9a";
    ctx.font = `500 24px ${FONT}`;
    ctx.fillText(label, x + 26, tY + 122);
  });

  // Steps + scenes + places strip
  let lineY = tY + 150 + 56;
  ctx.fillStyle = "#cfcfcf";
  ctx.font = `500 30px ${FONT}`;
  const extra = [`≈ ${r.steps.toLocaleString()} steps`, r.scenes.length ? `${r.scenes.length} film & TV spot${r.scenes.length > 1 ? "s" : ""}` : null, r.routes.length ? `lines: ${r.routes.join(" · ")}` : null].filter(Boolean).join("   ·   ");
  ctx.fillText(extra, 72, lineY);
  lineY += 30;
  const thumbs = r.places.slice(0, 5);
  const thW = (mapW - (thumbs.length - 1) * 14) / Math.max(1, thumbs.length);
  const imgs = await Promise.all(thumbs.map((p) => loadImage(placeArt(p.place.id))));
  imgs.forEach((img, i) => {
    if (!img) return;
    const x = mapX + i * (thW + 14);
    ctx.save();
    roundRect(ctx, x, lineY, thW, 96, 18);
    ctx.clip();
    const scale = Math.max(thW / img.width, 96 / img.height);
    ctx.drawImage(img, x + (thW - img.width * scale) / 2, lineY + (96 - img.height * scale) / 2, img.width * scale, img.height * scale);
    ctx.restore();
  });

  // Footer
  ctx.fillStyle = "#6f6f6f";
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText(r.planned ? "Planned with Next Stop NYC" : "Made with Next Stop NYC", 72, H - 52);
  ctx.textAlign = "right";
  ctx.fillText("next-stop-nyc.vercel.app", W - 72, H - 52);
  ctx.textAlign = "left";
}

export function RecapModal() {
  const trip = useTrip();
  const recap = useMemo(() => buildRecap(trip), [trip]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [png, setPng] = useState<string | null>(null);
  const [ai, setAi] = useState<{ title: string; line: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const date = fmtDate(trip.date || new Date().toISOString().slice(0, 10));

  // A Claude-written title and one-liner for the day
  useEffect(() => {
    if (!recap.places.length) return;
    let alive = true;
    fetch("/api/ai/narrate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: "recap",
        context: `${date}. ${recap.rides} subway rides, ${recap.miles} miles, neighborhoods: ${recap.hoods.join(", ")}.${recap.planned ? " (This is the plan, not done yet.)" : ""} ${audienceLine(getTrip().prefs)}`,
        stops: recap.places.slice(0, 10).map(({ place, start }) => ({ name: place.name, hood: place.hood, time: fmtMin(start), tip: place.blurb, seen: place.screen?.map((x) => x.title).join(", ") })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((n) => alive && n && setAi({ title: n.title, line: n.intro }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [recap.places.length, recap.planned]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!canvas.current || !recap.places.length) return;
    const title = ai?.title ?? (recap.planned ? "My NYC Day, planned" : "My NYC Day");
    draw(canvas.current, recap, { date, title, line: ai?.line ?? null }).then(() => setPng(canvas.current!.toDataURL("image/png")));
  }, [recap, ai, date]);

  const close = () => setTrip({ recapOpen: false });

  const share = async () => {
    if (!canvas.current) return;
    const blob = await new Promise<Blob | null>((res) => canvas.current!.toBlob(res, "image/png"));
    if (!blob) return;
    const file = new File([blob], "my-nyc-day.png", { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "My NYC Day", text: ai?.line ?? "My day in NYC, by subway." });
        return;
      } catch {
        return;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "my-nyc-day.png";
    a.click();
    setStatus("Saved to your downloads.");
  };

  return (
    <div className="fixed inset-0 z-[3000] flex flex-col bg-black/90 backdrop-blur-sm" role="dialog" aria-label="Your NYC Day">
      <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2 text-white">
        <div className="text-[11px] font-bold tracking-[0.16em] text-white/60 uppercase">Your NYC Day</div>
        <button type="button" onClick={close} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
          Close
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-4">
        <canvas ref={canvas} className="hidden" />
        {!recap.places.length ? (
          <p className="text-white/70">Add a few stops to your day first.</p>
        ) : png ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={png} alt="Your NYC Day recap poster" className="max-h-full max-w-full rounded-2xl shadow-2xl" />
        ) : (
          <div className="h-2/3 w-2/3 max-w-sm animate-pulse rounded-2xl bg-white/10" />
        )}
      </div>
      <div className="flex gap-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <button type="button" onClick={share} disabled={!png} className="flex-1 rounded-full bg-go py-3.5 text-[15px] font-bold text-white disabled:opacity-40">
          Share my day
        </button>
      </div>
      {status && <p className="pb-3 text-center text-sm text-white/60">{status}</p>}
    </div>
  );
}
