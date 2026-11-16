import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Next Stop NYC",
    short_name: "Next Stop",
    description: "Plan a day in New York, then go live: Build my day, Pick for me, live subway, bus and ferry times, street cams, and the city in 3D.",
    start_url: "/3d", // the installed app opens on the 3D city
    display: "standalone",
    orientation: "portrait",
    background_color: "#111111",
    theme_color: "#111111",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
