"use client";
import dynamic from "next/dynamic";

// Everything depends on NYC-now, geolocation and the saved trip, so skip the server render.
export const ClientApp = dynamic(() => import("@/components/App").then((m) => m.App), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#111]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/tile.svg" alt="Next Stop NYC" className="h-24 w-24" />
    </div>
  ),
});
