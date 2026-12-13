import { AuthGate } from "@/components/AuthGate";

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
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-10">
      <h1 className="mb-2 text-3xl font-bold">Join Room {normalizedCode}</h1>
      <p className="mb-6 text-sm text-white/75">
        Choose your display name and sign in to enter the lobby.
      </p>
      <AuthGate
        nextPath={`/room/${encodeURIComponent(normalizedCode)}`}
        initialError={authError ?? null}
      />
    </main>
  );
}
