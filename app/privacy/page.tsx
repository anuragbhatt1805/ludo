import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Ludo",
  description:
    "Privacy policy covering guest and Google sign-in accounts, gameplay sessions, security verification, and Google AdSense advertising.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-[calc(100dvh-3.75rem)] max-w-3xl px-4 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
            Legal &amp; Disclosures
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
            Privacy Policy
          </h1>
        </div>
        <Link
          href="/"
          className="border border-[var(--ink-primary)] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)] transition hover:bg-[var(--ink-primary)] hover:text-[var(--bg-surface)]"
        >
          Back Home
        </Link>
      </div>

      <div className="divide-y divide-[var(--border-hairline)] text-[15px] leading-relaxed text-[var(--ink-muted)]">
        <section className="py-7">
          <h2 className="text-xl font-semibold text-[var(--ink-primary)]">
            1. Accounts &amp; Display Names
          </h2>
          <p className="mt-2.5">
            You may participate as a guest using a temporary anonymous session and display
            name, or sign in via Google OAuth to preserve match history and recover active
            seats across page reloads. Room state records are removed automatically after
            matches conclude.
          </p>
        </section>

        <section className="py-7">
          <h2 className="text-xl font-semibold text-[var(--ink-primary)]">
            2. Security &amp; Reliability
          </h2>
          <p className="mt-2.5">
            Guest sign-in may use Cloudflare Turnstile to prevent automated abuse. Minimal
            operational logs and request identifiers are stored to diagnose errors.
          </p>
        </section>

        <section className="py-7">
          <h2 className="text-xl font-semibold text-[var(--ink-primary)]">
            3. Advertising (Google AdSense)
          </h2>
          <p className="mt-2.5">
            To help offset server and database hosting costs, desktop and lobby views may
            display advertisements served by Google AdSense. Google and its partners may
            use cookies or device identifiers to serve ads based on prior visits.
          </p>
          <p className="mt-2.5">
            Manage or opt out of personalized ads at{" "}
            <a
              href="https://adssettings.google.com"
              target="_blank"
              rel="noreferrer"
              className="border-b border-[var(--ink-primary)] text-[var(--ink-primary)] transition hover:opacity-70"
            >
              Google Ads Settings
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
