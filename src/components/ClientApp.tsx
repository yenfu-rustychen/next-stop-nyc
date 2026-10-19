"use client";
import dynamic from "next/dynamic";

// Everything depends on NYC-now, geolocation and the saved trip, so skip the server render.
export const ClientApp = dynamic(() => import("@/components/App").then((m) => m.App), {
  ssr: false,
  // plain black while the app loads; the launch animation (Splash) plays as soon as it's ready
  loading: () => <div className="fixed inset-0 bg-[#111]" />,
});
