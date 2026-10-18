/** NYC drawn as three subway lines — N, Y and C linked by transfers, ending at the next stop. */
export function LogoMark({ className = "", title = "Next Stop NYC" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="1 6 133 48" className={className} role="img" aria-label={title}>
      <g fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="#00a65a" d="M8 46V14l28 32V14h10" />
        <path stroke="#ff6319" d="M46 14h4l14 16 14-16M64 30v4a10 10 0 0 0 10 10h28" />
        <path stroke="#3d8bff" d="M126 14h-20a14 14 0 0 0-14 14v4a12 12 0 0 0 12 12h22" />
      </g>
      <g fill="#fff" stroke="#111" strokeWidth="2.2">
        <circle cx="8" cy="46" r="5.2" />
        <circle cx="46" cy="14" r="5.2" />
        <circle cx="64" cy="30" r="5.2" />
        <circle cx="78" cy="14" r="5.2" />
        <circle cx="102" cy="44" r="5.2" />
        <circle cx="126" cy="14" r="5.2" />
      </g>
      <circle cx="126" cy="44" r="5.2" fill="#fff" stroke="#111" strokeWidth="2.2" />
    </svg>
  );
}

/** Header logo: the mark, a thin divider, then NEXT / STOP stacked like a station sign. */
export function LogoLockup() {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <LogoMark className="h-[30px] w-auto" />
      <div aria-hidden className="border-l-[1.5px] border-[#555] pl-[9px] text-[11px] leading-[1.05] font-extrabold tracking-[0.16em] text-white">
        NEXT
        <br />
        STOP
      </div>
    </div>
  );
}
