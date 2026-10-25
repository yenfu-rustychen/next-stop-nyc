"use client";
import { useEffect, useRef, useState } from "react";
import { setTrip, useTrip, type Mode } from "@/lib/store";
import { PlanView } from "@/components/PlanView";
import { LiveView } from "@/components/LiveView";
import CityView from "@/components/CityView";
import { startAlerts } from "@/lib/alertsClient";
import { LogoLockup } from "@/components/Logo";
import { RecapModal } from "@/components/RecapModal";
import { Splash } from "@/components/Splash";
import { isToday } from "@/lib/actions";
import { prepareOffline } from "@/lib/offline";
import { screenInfo, trackAppHeight } from "@/lib/viewport";
import { locDebug } from "@/lib/hooks";
import { cityDebug } from "@/lib/city3d-debug";

const MODES: Mode[] = ["plan", "live", "3d"];
/** the tab a path names: /plan, /live, /3d (anything else, such as /, names none) */
const modeOf = (path: string) => MODES.find((m) => path === `/${m}` || path.startsWith(`/${m}/`));

export function App() {
  const trip = useTrip();
  // Before a day is built, PLAN holds the setup — but the 3D city is open to look around from the first launch
  const mode = trip.onboarded || trip.mode === "3d" ? trip.mode : "plan";
  const go = (m: Mode) => setTrip({ mode: m, onboarded: true });

  // The tabs live at /plan, /live and /3d. Opening one of those paths picks that tab (/3d always; /live once the trip
  // is set up — before that, PLAN holds the setup); switching tabs pushes the path, and the back button walks back through them.
  useEffect(() => {
    const onPop = () => {
      const m = modeOf(location.pathname);
      if (m) setTrip({ mode: m, onboarded: true });
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  const urlSynced = useRef(false);
  useEffect(() => {
    const fromPath = modeOf(location.pathname);
    if (!urlSynced.current) {
      urlSynced.current = true;
      if (fromPath && (trip.onboarded || fromPath === "3d") && fromPath !== mode) return setTrip({ mode: fromPath }); // the path wins on arrival
    }
    if (fromPath === mode) return;
    const url = `/${mode}${location.search}${location.hash}`;
    if (fromPath) history.pushState(null, "", url);
    else history.replaceState(null, "", url); // "/" just becomes the saved tab
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.body.dataset.mode = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "live" ? "#0b0c0f" : "#111111");
  }, [mode]);

  useEffect(() => startAlerts(), []);
  useEffect(() => trackAppHeight(), []);

  // Links to other sites always open in a new tab/window — never replace the app (incl. ones from libraries)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin || !/^https?:$/.test(url.protocol)) return;
      e.preventDefault();
      window.open(url.href, "_blank", "noopener,noreferrer");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // hidden diagnostics: triple-tap NEXT STOP to see the version and screen measurements
  const root = useRef<HTMLDivElement>(null);
  const taps = useRef<number[]>([]);
  const [info, setInfo] = useState<Record<string, string | boolean> | null>(null);
  const onLogoTap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 800), now];
    if (taps.current.length >= 3) {
      taps.current = [];
      setInfo({
        ...screenInfo(root.current),
        location: locDebug.tries.join(" · ") || "no tries yet",
        "3d": cityDebug.tier ? `${cityDebug.tier} · built in ${(cityDebug.buildMs / 1000).toFixed(1)} s · ${cityDebug.fps} fps · ${cityDebug.drawCalls} draws · ${Math.round(cityDebug.triangles / 1000)}k tris · shadows ${cityDebug.shadows ? "on" : "off"}` : "not opened yet",
      });
    }
  };

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);

  // Going LIVE with today's plan: save its map, art and code for underground (no-signal) use
  const planKey = trip.stops.map((x) => x.placeId).join(",");
  useEffect(() => {
    if (mode !== "live" || !isToday(trip) || !planKey) return;
    const run = () => prepareOffline(trip).catch(() => {});
    const t = setTimeout(run, 1500); // after the map's first tiles
    navigator.serviceWorker?.addEventListener("controllerchange", run);
    return () => {
      clearTimeout(t);
      navigator.serviceWorker?.removeEventListener("controllerchange", run);
    };
  }, [mode, planKey, trip.date]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={root}
      style={{ height: "var(--app-h, 100dvh)" }}
      className={`fixed inset-x-0 top-0 flex flex-col ${mode === "live" ? "bg-night text-white" : "bg-paper text-ink"}`}
    >
      <header className="sign z-[1100] shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-4">
          <button type="button" onClick={onLogoTap} aria-label="Next Stop NYC" className="shrink-0">
            <LogoLockup />
          </button>
          <ModeSwitch mode={mode} onChange={go} />
        </div>
      </header>
      <main className={`flex min-h-0 flex-1 flex-col ${mode === "plan" ? "overflow-y-auto" : ""}`}>
        {mode === "plan" ? <PlanView onGoLive={() => go("live")} /> : mode === "3d" ? <CityView /> : <LiveView />}
      </main>
      {trip.recapOpen && <RecapModal />}
      <Splash />
      {info && (
        <button
          type="button"
          onClick={() => setInfo(null)}
          className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+64px)] z-[2000] rounded-2xl bg-black p-3 text-left font-mono text-[11px] leading-relaxed text-white"
        >
          {Object.entries(info).map(([k, v]) => (
            <div key={k}>
              <span className="text-white/50">{k}</span> {String(v)}
            </div>
          ))}
          <div className="mt-1 text-white/50">tap to close · screenshot this</div>
        </button>
      )}
    </div>
  );
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  // 3D first: it's the tab people open to look around, LIVE for the day itself, PLAN to set it up
  const at = { "3d": "left-1 bg-[#db6a41]", live: "left-[calc(33.333%+1px)] bg-go", plan: "left-[calc(66.666%-1px)] bg-white" }[mode];
  return (
    <div className="relative flex rounded-full bg-white/10 p-1 text-xs font-bold tracking-[0.12em]" role="tablist" aria-label="Mode">
      <span className={`absolute top-1 bottom-1 w-[calc(33.333%-2px)] rounded-full transition-all duration-300 ${at}`} aria-hidden />
      {(["3d", "live", "plan"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          onClick={() => onChange(m)}
          className={`relative z-10 flex w-[58px] items-center justify-center gap-1 rounded-full py-2 uppercase transition-colors ${mode === m ? (m === "plan" ? "text-black" : "text-white") : "text-white/70"}`}
        >
          {m === "live" && <span className={`h-1.5 w-1.5 rounded-full ${mode === "live" ? "bg-white" : "bg-go"} animate-pulse`} />}
          {m}
        </button>
      ))}
    </div>
  );
}
