"use client";
import { useEffect, useState } from "react";

/**
 * Launch animation, every time the app opens: the N, Y and C lines draw in like subway lines,
 * the stations pop on, NEXT STOP fades up, then it dissolves into the app (~1.6 s; tap to skip).
 * Reduced-motion users get a short fade.
 */
export function Splash() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // dev only: ?splash=slow plays it 10× slower to check the frames
    const slow = process.env.NODE_ENV !== "production" && /splash=slow/.test(location.search);
    if (slow) document.querySelector(".splash")?.getAnimations({ subtree: true }).forEach((a) => (a.playbackRate = 0.1));
    const t = setTimeout(() => setShow(false), slow ? 20_000 : reduce ? 500 : 2000);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="splash" onClick={() => setShow(false)} aria-hidden>
      <div className="flex items-center gap-4">
        <svg viewBox="1 6 125 48" className="h-[60px] w-auto" role="img" aria-label="Next Stop NYC">
          <g fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
            <path className="line l1" pathLength={1} stroke="#00a65a" d="M8 46V14l28 32V14h10" />
            <path className="line l2" pathLength={1} stroke="#ff6319" d="M46 14h4l14 16 14-16M64 30v4a10 10 0 0 0 10 10h20" />
            <path className="line l3" pathLength={1} stroke="#3d8bff" d="M118 14h-20a14 14 0 0 0-14 14v4a12 12 0 0 0 12 12h22" />
          </g>
          <g fill="#fff" stroke="#111" strokeWidth="2.2">
            {[
              [8, 46],
              [46, 14],
              [64, 30],
              [78, 14],
              [94, 44],
              [118, 14],
              [118, 44],
            ].map(([cx, cy], i) => (
              <circle key={i} className="stop" style={{ animationDelay: `${0.35 + i * 0.09}s` }} cx={cx} cy={cy} r="5.2" />
            ))}
          </g>
        </svg>
        <div className="word border-l-[1.5px] border-[#555] pl-3 text-[17px] leading-[1.05] font-extrabold tracking-[0.16em] text-white">
          NEXT
          <br />
          STOP
        </div>
      </div>
    </div>
  );
}
