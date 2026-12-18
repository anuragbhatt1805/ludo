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
    <main className="mx-auto flex min-h-[calc(100dvh-3.75rem)] w-full max-w-6xl flex-col justify-between px-4 py-8 sm:px-8 sm:py-12">
      <div className="grid w-full grid-cols-1 items-start gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        {/* Left Swiss Column: Editorial Title & Live Board Figure */}
        <section className="flex flex-col">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
            Private Rooms · 2 to 8 Players · 4 to 8 Houses
          </p>

          <h1 className="mt-3 text-5xl font-semibold leading-[1.02] tracking-tight text-[var(--ink-primary)] sm:text-6xl">
            Ludo
          </h1>

          <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--ink-muted)]">
            A classic tabletop race reimagined for custom polygonal boards,
            stacked pair moves, safe star sanctuaries, and unhurried private
            matches.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)]">
            <Link
              href="/how-to-play"
              className="border-b border-[var(--ink-primary)] pb-0.5 transition hover:border-[var(--ink-muted)] hover:text-[var(--ink-muted)]"
            >
              Read Rules &amp; Guide
            </Link>
            <span className="text-[var(--border-hairline)]" aria-hidden="true">
              /
            </span>
            <span className="text-[var(--ink-muted)]">Real-Time Table Sync</span>
          </div>

          <figure className="mt-8 hidden border-t border-[var(--border-hairline)] pt-8 lg:block">
            <LobbyBoardPreview
              players={SHOWCASE_PLAYERS}
              houseCount={4}
              youUserId="demo-you"
            />
            <figcaption className="mt-4 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              <span>Fig. 01 — Four-House Standard Layout</span>
              <span>Scalable up to Eight Houses</span>
            </figcaption>
          </figure>
        </section>

        {/* Right Swiss Column: Player Entry & Table Controls */}
        <section className="w-full lg:border-l lg:border-[var(--border-hairline)] lg:pl-12">
          <HomeFlow />
        </section>
      </div>

      <div className="mt-12 space-y-6">
        <AdSlot
          slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
          format="horizontal"
          className="mx-auto w-full max-w-3xl"
        />

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-5 text-[11px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          <span>Ludo — Editorial Tabletop Edition</span>
          <div className="flex items-center gap-6">
            <Link href="/how-to-play" className="transition hover:text-[var(--ink-primary)]">
              How to Play
            </Link>
            <Link href="/privacy" className="transition hover:text-[var(--ink-primary)]">
              Privacy Policy
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
