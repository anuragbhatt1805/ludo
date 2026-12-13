import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { HomeFlow } from "@/components/HomeFlow";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-2xl flex-col items-center justify-center px-3 py-5 sm:px-4 sm:py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Ludo</h1>
      <p className="mb-6 mt-2 text-center text-sm text-white/80 sm:mb-8 sm:text-base">
        Private rooms for 2 to 8 players on a custom 4 to 8 house board.
      </p>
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
