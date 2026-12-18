import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HomeFlow } from "@/components/HomeFlow";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-2xl flex-col items-center justify-center px-3 py-5 sm:px-4 sm:py-8">
      {/* Playful Ludo board & die crest */}
      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-slate-950/80 shadow-[0_14px_30px_rgba(2,6,23,0.7)]">
        <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
          <rect x="6" y="6" width="24" height="24" rx="5" fill="#ef233c" />
          <rect x="34" y="6" width="24" height="24" rx="5" fill="#16a34a" />
          <rect x="6" y="34" width="24" height="24" rx="5" fill="#0ea5e9" />
          <rect x="34" y="34" width="24" height="24" rx="5" fill="#facc15" />
          <rect x="20" y="20" width="24" height="24" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="27" cy="27" r="2.3" fill="#dc2626" />
          <circle cx="37" cy="27" r="2.3" fill="#dc2626" />
          <circle cx="32" cy="32" r="2.3" fill="#dc2626" />
          <circle cx="27" cy="37" r="2.3" fill="#dc2626" />
          <circle cx="37" cy="37" r="2.3" fill="#dc2626" />
        </svg>
      </div>

      <h1 className="text-center text-4xl font-bold tracking-tight sm:text-5xl">
        Ludo
      </h1>
      <p className="mt-2 max-w-md text-center text-sm text-white/80 sm:text-base">
        Gather 2 to 8 players on custom boards with pairs, safe stars, and live turns.
      </p>

      <div className="mb-6 mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
        <Link
          href="/how-to-play"
          className="rounded-full border border-amber-300/35 bg-amber-500/15 px-3 py-1 text-amber-200 transition hover:bg-amber-500/25"
        >
          ? Rules &amp; How to Play
        </Link>
      </div>

      <HomeFlow />

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
        format="horizontal"
        className="mt-6 w-full max-w-md"
      />

      <footer className="mt-8 flex items-center gap-4 text-xs text-white/60">
        <Link href="/how-to-play" className="underline-offset-4 hover:text-white hover:underline">
          How to Play
        </Link>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="underline-offset-4 hover:text-white hover:underline">
          Privacy Policy
        </Link>
      </footer>
    </main>
  );
}
