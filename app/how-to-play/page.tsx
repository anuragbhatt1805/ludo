import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/AdSlot";

export const metadata: Metadata = {
  title: "How to Play — Ludo Online",
  description:
    "Learn the rules of Ludo Online: 4 to 8 house boards, leaving Ghar on 6, pair movement, safe stars, bonus rolls, and captures.",
};

export default function HowToPlayPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-3xl flex-col px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            How to Play Ludo Online
          </h1>
          <p className="mt-1 text-sm text-white/75">
            Custom 4 to 8 house rules, pair stacks, bonus rolls, and captures.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-[#4f46e5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#6366f1]"
        >
          Back to Lobby
        </Link>
      </div>

      <div className="space-y-5 text-sm leading-relaxed text-white/85">
        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-lg font-bold text-white">1. Room Setup &amp; Turn Order</h2>
          <p className="mt-2">
            Up to 8 players join a private room via an 8-character invite code or link.
            The host selects a board size between 4 and 8 houses (at least as many houses
            as seated players). Before play begins, an opening roll-off decides who goes
            first, then turns rotate clockwise around the board.
          </p>
        </section>

        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-lg font-bold text-white">2. Leaving Ghar &amp; Bonus Rolls</h2>
          <p className="mt-2">
            Every player starts with 4 tokens in their Ghar (home yard). Roll a{" "}
            <strong className="text-white">6</strong> to bring a token out onto your
            coloured starting square. Rolling a 6 grants an instant bonus roll, and you
            keep rolling while 6s appear—until three consecutive 6s occur.
          </p>
          <p className="mt-2">
            Capturing an opponent token or landing cleanly in the center Goal also awards
            an immediate bonus roll.
          </p>
        </section>

        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-lg font-bold text-white">3. Stacked Pair Movement</h2>
          <p className="mt-2">
            When two or more of your tokens occupy the same square and you hold an even
            number (2, 4, or 6), you may choose <strong className="text-white">Pair</strong>{" "}
            to advance two tokens together by half the die value (1, 2, or 3 squares), or{" "}
            <strong className="text-white">Single</strong> to move one token the full
            distance.
          </p>
        </section>

        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-lg font-bold text-white">4. Captures, Safe Squares &amp; Goal</h2>
          <p className="mt-2">
            Starting squares and ★ Star squares are safe—no captures can happen there.
            On regular track squares, a lone moving token captures a lone opponent token
            and sends it back to its Ghar. Pairs cannot be captured by single tokens; only
            an opponent Pair can capture a Pair.
          </p>
          <p className="mt-2">
            An exact roll (or exact half-roll for a Pair) is required to enter the Goal.
            The first player to move all 4 tokens into Goal wins 1st place.
          </p>
        </section>
      </div>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
        format="horizontal"
        className="mt-6 w-full"
      />
    </main>
  );
}
