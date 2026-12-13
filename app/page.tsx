import { HomeFlow } from "@/components/HomeFlow";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-2xl flex-col items-center justify-center px-3 py-5 sm:px-4 sm:py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Ludo</h1>
      <p className="mb-6 mt-2 text-center text-sm text-white/80 sm:mb-8 sm:text-base">
        Private rooms for 2 to 8 players on a custom 4 to 8 house board.
      </p>
      <HomeFlow />
    </main>
  );
}
