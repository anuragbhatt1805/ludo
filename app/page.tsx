import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HomeFlow } from "@/components/HomeFlow";
import { LobbyBoardPreview } from "@/components/LobbyBoardPreview";
import type { LobbyPlayerView } from "@/lib/server/repo";

const SHOWCASE_PLAYERS: LobbyPlayerView[] = [
  {
    userId: "demo-you",
    displayName: "You",
    seat: 0,
    colour: "red",
    ready: true,
    state: "active",
    rank: null,
    isHost: true,
  },
  {
    userId: "demo-2",
    displayName: "Maya",
    seat: 1,
    colour: "green",
    ready: true,
    state: "active",
    rank: null,
    isHost: false,
  },
  {
    userId: "demo-3",
    displayName: "Sam",
    seat: 2,
    colour: "yellow",
    ready: true,
    state: "active",
    rank: null,
    isHost: false,
  },
  {
    userId: "demo-4",
    displayName: "Riya",
    seat: 3,
    colour: "blue",
    ready: false,
    state: "active",
    rank: null,
    isHost: false,
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] w-full max-w-6xl flex-col items-center justify-center px-3 py-5 sm:px-6 sm:py-8">
      <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-[1.05fr_430px] lg:gap-12">
        {/* Left: Tabletop Board Showcase (Desktop) */}
        <section className="hidden flex-col items-center lg:flex" aria-label="Board preview">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white/75">
            <span className="rounded-full border border-white/15 bg-slate-950/70 px-3 py-1">
              4 to 8 Houses
            </span>
            <span className="rounded-full border border-white/15 bg-slate-950/70 px-3 py-1">
              2 to 8 Players
            </span>
            <Link
              href="/how-to-play"
              className="rounded-full border border-amber-300/35 bg-amber-500/15 px-3 py-1 text-amber-200 transition hover:bg-amber-500/25"
            >
              ? Rules &amp; Guide
            </Link>
          </div>

          <LobbyBoardPreview
            players={SHOWCASE_PLAYERS}
            houseCount={4}
            youUserId="demo-you"
          />
        </section>

        {/* Right: Title & Play Controls */}
        <section className="mx-auto flex w-full max-w-md flex-col items-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-slate-950/80 shadow-xl lg:hidden">
            <svg viewBox="0 0 64 64" className="h-10 w-10" aria-hidden="true">
              <rect x="6" y="6" width="24" height="24" rx="5" fill="#ef233c" />
              <rect x="34" y="6" width="24" height="24" rx="5" fill="#16a34a" />
              <rect x="6" y="34" width="24" height="24" rx="5" fill="#0ea5e9" />
              <rect x="34" y="34" width="24" height="24" rx="5" fill="#facc15" />
              <rect x="20" y="20" width="24" height="24" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
              <circle cx="32" cy="32" r="3" fill="#dc2626" />
            </svg>
          </div>

          <h1 className="text-center text-4xl font-bold tracking-tight sm:text-5xl">
            Ludo
          </h1>
          <p className="mb-5 mt-2 text-center text-sm text-white/80 sm:text-base">
            Gather friends on custom boards with stacked pairs, safe stars, and live turns.
          </p>

          <div className="mb-4 flex items-center gap-2 lg:hidden">
            <Link
              href="/how-to-play"
              className="rounded-full border border-amber-300/35 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              ? Rules &amp; How to Play
            </Link>
          </div>

          <HomeFlow />
        </section>
      </div>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
        format="horizontal"
        className="mt-8 w-full max-w-2xl"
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
