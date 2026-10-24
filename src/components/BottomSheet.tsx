"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type Snap = "peek" | "half" | "full";

const PEEK_PX = 148;
const ratio: Record<Exclude<Snap, "peek">, number> = { half: 0.5, full: 0.86 };

/** Map-style bottom sheet: drag the handle (or tap it) between peek, half and full. */
export function BottomSheet({
  snap,
  onSnap,
  onHeight,
  resetKey,
  tone = "dark",
  children,
}: {
  /** when this changes (new card), scroll the panel back to its top */
  resetKey?: string;
  snap: Snap;
  onSnap: (s: Snap) => void;
  /** visible sheet height in px, so the map can keep things above it */
  onHeight?: (px: number) => void;
  /** dark for LIVE's night map, light (paper) for the 3D tab */
  tone?: "dark" | "light";
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [parentH, setParentH] = useState(700);
  const [drag, setDrag] = useState<{ startY: number; startH: number; h: number } | null>(null);

  useEffect(() => {
    const parent = box.current?.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(() => setParentH(parent.clientHeight));
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  const heightFor = (s: Snap) => (s === "peek" ? PEEK_PX : Math.round(parentH * ratio[s]));
  const height = drag ? drag.h : heightFor(snap);

  // Peek always shows the top of the panel, and so does a new card
  useEffect(() => {
    if (snap === "peek") body.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [snap]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  useEffect(() => {
    if (!drag) onHeight?.(heightFor(snap));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, parentH, drag]);

  const onDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ startY: e.clientY, startH: height, h: height });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const h = Math.min(heightFor("full"), Math.max(PEEK_PX - 40, drag.startH + (drag.startY - e.clientY)));
    setDrag({ ...drag, h });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const moved = Math.abs(e.clientY - drag.startY);
    setDrag(null);
    if (moved < 6) {
      // a tap on the handle toggles between peek and half
      onSnap(snap === "peek" ? "half" : "peek");
      return;
    }
    const snaps: Snap[] = ["peek", "half", "full"];
    const best = snaps.reduce((b, s) => (Math.abs(heightFor(s) - drag.h) < Math.abs(heightFor(b) - drag.h) ? s : b), "peek" as Snap);
    onSnap(best);
  };

  return (
    <div
      ref={box}
      className={`absolute inset-x-0 bottom-0 z-[1000] mx-auto flex max-w-xl flex-col rounded-t-[28px] ${tone === "light" ? "bg-white/95 text-ink shadow-[0_-10px_40px_rgba(74,42,20,0.2)] ring-1 ring-black/5 backdrop-blur" : "bg-night text-white shadow-[0_-10px_40px_rgba(0,0,0,0.5)] ring-1 ring-night-line"} ${drag ? "" : "transition-[height] duration-300 ease-out"}`}
      style={{ height }}
    >
      <div
        role="slider"
        aria-label="Resize panel"
        aria-valuenow={snap === "peek" ? 0 : snap === "half" ? 50 : 100}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") onSnap(snap === "peek" ? "half" : "full");
          if (e.key === "ArrowDown") onSnap(snap === "full" ? "half" : "peek");
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => setDrag(null)}
        className="flex shrink-0 cursor-grab touch-none justify-center pt-2.5 pb-2 active:cursor-grabbing"
      >
        <span className={`h-1.5 w-11 rounded-full ${tone === "light" ? "bg-black/15" : "bg-white/30"}`} />
      </div>
      <div ref={body} className={`min-h-0 flex-1 px-4 pb-[max(16px,env(safe-area-inset-bottom))] ${snap === "peek" && !drag ? "overflow-hidden" : "overflow-y-auto overscroll-contain"}`}>
        {children}
      </div>
    </div>
  );
}
