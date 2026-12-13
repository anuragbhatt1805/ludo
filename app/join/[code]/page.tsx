import { JoinFlow } from "@/components/JoinFlow";

interface JoinPageProps {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ auth_error?: string }>;
}

export default async function JoinRoomPage({
  params,
  searchParams,
}: JoinPageProps) {
  const { code } = await params;
  const { auth_error: authError } = await searchParams;
  const normalizedCode = code.toUpperCase();

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.25rem)] max-w-xl flex-col items-center justify-center px-3 py-5 sm:px-4 sm:py-8">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3.5 py-1 text-xs font-semibold text-indigo-100 shadow">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
        <span>Room Invite</span>
        <span className="font-mono font-bold tracking-widest text-white">
          {normalizedCode}
        </span>
      </div>

      <h1 className="mb-2 text-center text-3xl font-bold tracking-tight sm:text-4xl">
        Join Room {normalizedCode}
      </h1>
      <p className="mb-6 max-w-sm text-center text-sm text-white/75">
        Pick your player tag below to claim an open seat at the table.
      </p>
      <JoinFlow code={normalizedCode} initialError={authError ?? null} />
    </main>
  );
}
