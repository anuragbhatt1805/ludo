export function BrandLogo() {
  return (
    <div
      className="inline-flex select-none items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-3 py-1.5 shadow-[0_6px_18px_rgba(2,6,23,0.55)] backdrop-blur-sm"
      aria-label="Ludo"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="9.5" height="9.5" rx="2.5" fill="#ef233c" />
        <rect x="12.5" y="2" width="9.5" height="9.5" rx="2.5" fill="#16a34a" />
        <rect x="2" y="12.5" width="9.5" height="9.5" rx="2.5" fill="#0ea5e9" />
        <rect x="12.5" y="12.5" width="9.5" height="9.5" rx="2.5" fill="#facc15" />
      </svg>
      <span className="font-display text-base font-bold tracking-wider text-white">
        LUDO
      </span>
    </div>
  );
}
