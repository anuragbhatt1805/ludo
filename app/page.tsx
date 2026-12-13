import { HomeFlow } from "@/components/HomeFlow";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-2xl flex-col items-center justify-center px-4 py-8">
      <h1 className="text-4xl font-bold tracking-tight">Ludo</h1>
      <p className="mb-8 mt-2 text-center text-white/80">
        Private rooms for 2 to 8 players on a custom 4 to 8 house board.
      </p>
      <HomeFlow />
    </main>
  );
}
