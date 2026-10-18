"use client";
import { useEffect, useRef, useState } from "react";
import { camImage, nearestCam, useCams, type Cam } from "@/lib/cams";

/** A near-live NYC DOT street camera that refreshes every few seconds while on screen. */
export function LiveCam({ cam, label, dark = true, className = "" }: { cam: Cam; label?: string; dark?: boolean; className?: string }) {
  const [bust, setBust] = useState(() => Math.floor(Date.now() / 3000));
  const [ok, setOk] = useState(true);
  const [big, setBig] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (ref.current) io.observe(ref.current);
    const id = setInterval(() => visible && document.visibilityState === "visible" && setBust(Math.floor(Date.now() / 3000)), 3000);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, []);

  if (!ok) return null;
  return (
    <div ref={ref} className={`overflow-hidden rounded-2xl ring-1 ${dark ? "bg-black ring-night-line" : "bg-black ring-line"} ${className}`}>
      <button type="button" onClick={() => setBig(!big)} className="relative block w-full" aria-label={big ? "Shrink camera" : "Enlarge camera"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={camImage(cam.id, bust)}
          alt={`Live street camera at ${cam.name}`}
          className={`w-full object-cover transition-[height] ${big ? "h-56" : "h-32"}`}
          onError={() => setOk(false)}
        />
        <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#e5382d]" /> LIVE
        </span>
      </button>
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[12px] text-white/70">
        <span className="truncate">📹 {label ?? cam.name}</span>
        <span className="shrink-0 text-white/40">NYC DOT</span>
      </div>
    </div>
  );
}

/** "Live look" at the street camera nearest a place, if one is close enough. */
export function NearbyCam({ lat, lon, dark, maxM = 350, className }: { lat: number; lon: number; dark?: boolean; maxM?: number; className?: string }) {
  const cams = useCams();
  const near = nearestCam(cams, lat, lon, maxM);
  if (!near) return null;
  return <LiveCam cam={near.cam} dark={dark} label={`Live look · ${near.cam.name}`} className={className} />;
}
