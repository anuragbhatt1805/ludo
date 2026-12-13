import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Ludo Online",
  description:
    "Privacy policy covering guest and Google sign-in accounts, gameplay sessions, security verification, and Google AdSense advertising.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-3xl flex-col px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-1 text-sm text-white/75">
            How Ludo Online handles player sessions, game rooms, and ads.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-[#4f46e5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#6366f1]"
        >
          Back to Home
        </Link>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-white/85">
        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-base font-bold text-white">1. Accounts &amp; Display Names</h2>
          <p className="mt-2">
            You can play as a guest with a temporary anonymous session and display name,
            or sign in with Google OAuth to preserve match history and recover active
            seats across reloads. Private room records and match state are cleaned up
            automatically after matches conclude.
          </p>
        </section>

        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-base font-bold text-white">2. Bot Protection &amp; Reliability</h2>
          <p className="mt-2">
            Guest sign-in may use Cloudflare Turnstile to protect game servers from
            automated abuse. Minimal operational telemetry and request IDs may be logged
            to diagnose server errors.
          </p>
        </section>

        <section className="rounded-2xl border border-white/15 bg-black/25 p-5 shadow-xl">
          <h2 className="text-base font-bold text-white">3. Advertising (Google AdSense)</h2>
          <p className="mt-2">
            To help cover server and hosting costs, website views may display third-party
            advertisements served by Google AdSense. Google and its partners may use
            cookies or device identifiers to serve personalized or non-personalized ads
            based on your prior visits to this or other websites.
          </p>
          <p className="mt-2">
            You may manage or opt out of personalized advertising at any time via{" "}
            <a
              href="https://adssettings.google.com"
              target="_blank"
              rel="noreferrer"
              className="text-indigo-300 underline hover:text-indigo-200"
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
