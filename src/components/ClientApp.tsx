"use client";
import dynamic from "next/dynamic";

// Everything depends on NYC-now, geolocation and the saved trip, so skip the server render.
export const ClientApp = dynamic(() => import("@/components/App").then((m) => m.App), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="sign h-14" />
    </div>
  ),
});
