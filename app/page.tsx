import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HomeFlow } from "@/components/HomeFlow";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-2xl flex-col items-center justify-center px-3 py-5 sm:px-4 sm:py-8">
      {/* Playful Ludo tabletop crest */}
      <div className="mb-3 flex items-center gap-2 rounded-full border border-white/15 bg-slate-900/80 px-3 py-1.5 shadow-lg">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ef233c]" aria-hidden="true" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#16a34a]" aria-hidden="true" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#facc15]" aria-hidden="true" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#0ea5e9]" aria-hidden="true" />
        <span className="ml-1 text-[11px] font-semibold uppercase tracking-widest text-white/75">
          Tabletop Arena
        </span>
      </div>

      <h1 className="text-center text-4xl font-bold tracking-tight sm:text-5xl">
        Ludo
      </h1>
      <p className="mt-2 max-w-md text-center text-sm text-white/80 sm:text-base">
        Host private rooms for 2 to 8 players on custom 4 to 8 house boards with
        pairs, safe stars, and live turns.
      </p>

      <div className="mb-6 mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-white/75 sm:mb-7">
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
          2–8 Players
        </span>
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
          4–8 House Boards
        </span>
        <Link
          href="/how-to-play"
          className="rounded-full border border-amber-300/30 bg-amber-500/10 px-2.5 py-1 text-amber-200 transition hover:bg-amber-500/20"
        >
          ? Rules &amp; Guide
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
