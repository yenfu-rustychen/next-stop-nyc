import { ImageResponse } from "next/og";

const SIZES = [180, 192, 512];

export function generateStaticParams() {
  return SIZES.map((s) => ({ size: String(s) }));
}

/** App icon: subway-sign black tile with a green "next stop" bullet. */
export async function GET(_req: Request, ctx: RouteContext<"/icons/[size]">) {
  const { size: raw } = await ctx.params;
  const size = SIZES.includes(Number(raw)) ? Number(raw) : 192;
  const u = size / 100;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#111",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: `0 ${14 * u}px`,
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ height: 1.6 * u, background: "#fff", width: "100%", marginBottom: 9 * u, opacity: 0.85 }} />
        <div style={{ fontSize: 9.5 * u, fontWeight: 700, letterSpacing: 0.8 * u, opacity: 0.7, whiteSpace: "nowrap" }}>NEXT STOP</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 2 * u }}>
          <div style={{ fontSize: 25 * u, fontWeight: 800 }}>NYC</div>
          <div style={{ width: 5 * u, height: 1, flexShrink: 0 }} />
          <div
            style={{
              flexShrink: 0,
              width: 16 * u,
              height: 16 * u,
              borderRadius: 999,
              background: "#00a65a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13 * u,
              fontWeight: 800,
            }}
          >
            →
          </div>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
