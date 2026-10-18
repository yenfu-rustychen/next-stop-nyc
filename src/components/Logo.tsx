/** NYC drawn as three subway lines — N, Y and C linked by transfers, ending at the green next stop. */
export function LogoMark({ className = "", title = "Next Stop NYC" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="6 6 128 48" className={className} role="img" aria-label={title}>
      <g fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="#00a65a" d="M14 46V14l28 32V14h4" />
        <path stroke="#ff6319" d="M46 14h4l14 16 14-16M64 30v4a10 10 0 0 0 10 10h28" />
        <path stroke="#3d8bff" d="M126 14h-20a14 14 0 0 0-14 14v4a12 12 0 0 0 12 12h22" />
      </g>
      <g fill="#fff" stroke="#111" strokeWidth="2.2">
        <circle cx="14" cy="46" r="5.2" />
        <circle cx="46" cy="14" r="5.2" />
        <circle cx="64" cy="30" r="5.2" />
        <circle cx="78" cy="14" r="5.2" />
        <circle cx="102" cy="44" r="5.2" />
        <circle cx="126" cy="14" r="5.2" />
      </g>
      <circle cx="126" cy="44" r="5.2" fill="#00a65a" stroke="#111" strokeWidth="2.2" />
    </svg>
  );
}

/** Header lockup: small NEXT STOP over the route-line NYC. */
export function LogoLockup() {
  return (
    <div className="flex flex-col items-start gap-0.5 leading-none">
      <span className="pl-[3px] text-[8px] font-bold tracking-[0.26em] text-white/70">NEXT STOP</span>
      <LogoMark className="h-[30px] w-auto" />
    </div>
  );
}
