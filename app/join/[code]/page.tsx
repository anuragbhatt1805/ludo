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
      <h1 className="mb-2 text-center text-2xl font-bold sm:text-3xl">Join Room {normalizedCode}</h1>
      <p className="mb-5 text-center text-sm text-white/75 sm:mb-6">
        Choose your display name and sign in to enter the lobby.
      </p>
      <JoinFlow code={normalizedCode} initialError={authError ?? null} />
    </main>
  );
}
