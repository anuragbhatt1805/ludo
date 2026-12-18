import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/AdSlot";

export const metadata: Metadata = {
  title: "How to Play — Ludo",
  description:
    "Learn the rules of Ludo Online: 4 to 8 house boards, leaving Ghar on 6, pair movement, safe stars, bonus rolls, and captures.",
};

export default function HowToPlayPage() {
  return (
    <main className="mx-auto min-h-[calc(100dvh-3.75rem)] max-w-3xl px-4 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
            Rulebook &amp; Edition Notes
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
            How to Play Ludo
          </h1>
        </div>
        <Link
          href="/"
          className="border border-[var(--ink-primary)] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)] transition hover:bg-[var(--ink-primary)] hover:text-[var(--bg-surface)]"
        >
          Back to Table
        </Link>
      </div>

      <div className="divide-y divide-[var(--border-hairline)] text-[15px] leading-relaxed text-[var(--ink-muted)]">
        <section className="py-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            01 · Assembly
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            Room Setup &amp; Turn Order
          </h2>
          <p className="mt-3">
            Up to 8 players join a private room via an 8-character invite code or link.
            The host selects a board geometry between 4 and 8 houses (at least as many
            houses as seated players). An opening roll-off decides the first player, and
            turns proceed clockwise around the board.
          </p>
        </section>

        <section className="py-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            02 · Opening &amp; Momentum
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            Leaving Ghar &amp; Bonus Rolls
          </h2>
          <p className="mt-3">
            Each player begins with 4 tokens in their Ghar. Roll a{" "}
            <strong className="font-semibold text-[var(--ink-primary)]">6</strong> to move a token
            onto your coloured starting square. Rolling a 6 awards an immediate bonus
            roll, continuing until a non-6 appears or three consecutive 6s occur.
          </p>
          <p className="mt-3">
            Capturing an opponent or reaching Goal with an exact roll also grants an
            extra roll added to any remaining unused dice.
          </p>
        </section>

        <section className="py-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            03 · Formations
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            Stacked Pair Movement
          </h2>
          <p className="mt-3">
            When two or more of your tokens occupy the same square and you hold an even
            number (2, 4, or 6), choose <strong className="font-semibold text-[var(--ink-primary)]">Pair</strong>{" "}
            to advance two tokens together by half the die value (1, 2, or 3 squares), or{" "}
            <strong className="font-semibold text-[var(--ink-primary)]">Single</strong> to advance one
            token the full distance.
          </p>
        </section>

        <section className="py-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            04 · Captures &amp; Victory
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            Safe Squares, Captures &amp; Goal
          </h2>
          <p className="mt-3">
            Starting squares and ★ Star squares are protected sanctuaries. On standard
            squares, a lone token captures a lone opponent token and returns it to its
            Ghar. Pairs resist single attackers and can only be captured by an opponent
            Pair.
          </p>
          <p className="mt-3">
            Exact movement is required to enter the center Goal. The first player to place
            all 4 tokens in Goal claims 1st place.
          </p>
        </section>
      </div>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
        format="horizontal"
        className="mt-4 w-full"
      />
    </main>
  );
}
