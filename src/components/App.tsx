"use client";
import { useEffect } from "react";
import { setTrip, useTrip, type Mode } from "@/lib/store";
import { PlanView } from "@/components/PlanView";
import { LiveView } from "@/components/LiveView";
import { startAlerts } from "@/lib/alertsClient";

export function App() {
  const trip = useTrip();
  const mode = trip.onboarded ? trip.mode : "plan";
  const go = (m: Mode) => setTrip({ mode: m, onboarded: true });

  useEffect(() => {
    document.body.dataset.mode = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "live" ? "#0b0c0f" : "#111111");
  }, [mode]);

  useEffect(() => startAlerts(), []);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);

  return (
    <div className={`flex h-dvh flex-col ${mode === "live" ? "bg-night text-white" : "bg-paper text-ink"}`}>
      <header className="sign z-[1100] shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-4">
          <div className="leading-none">
            <div className="text-[10px] font-bold tracking-[0.2em] text-white/60">NEXT STOP</div>
            <div className="text-[19px] font-bold tracking-tight">NYC</div>
          </div>
          <ModeSwitch mode={mode} onChange={go} />
        </div>
      </header>
      <main className={`flex min-h-0 flex-1 flex-col ${mode === "plan" ? "overflow-y-auto" : ""}`}>
        {mode === "plan" ? <PlanView onGoLive={() => go("live")} /> : <LiveView />}
      </main>
    </div>
  );
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div className="relative flex rounded-full bg-white/10 p-1 text-xs font-bold tracking-[0.14em]" role="tablist" aria-label="Mode">
      <span
        className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-all duration-300 ${mode === "plan" ? "left-1 bg-white" : "left-1/2 bg-go"}`}
        aria-hidden
      />
      {(["plan", "live"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          onClick={() => onChange(m)}
          className={`relative z-10 flex w-[72px] items-center justify-center gap-1.5 rounded-full py-2 uppercase transition-colors ${mode === m ? (m === "plan" ? "text-black" : "text-white") : "text-white/70"}`}
        >
          {m === "live" && <span className={`h-1.5 w-1.5 rounded-full ${mode === "live" ? "bg-white" : "bg-go"} animate-pulse`} />}
          {m}
        </button>
      ))}
    </div>
  );
}
