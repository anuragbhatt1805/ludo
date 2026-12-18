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
    <main className="mx-auto flex min-h-[calc(100dvh-3.75rem)] max-w-xl flex-col justify-center px-4 py-10 sm:px-8">
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
        Private Table Invitation · Code {normalizedCode}
      </p>
      <h1 className="mt-2 text-4xl font-semibold leading-tight tracking-tight text-[var(--ink-primary)] sm:text-5xl">
        Join Room {normalizedCode}
      </h1>
      <p className="mt-3 mb-8 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
        Enter your name below to take an open seat at the table.
      </p>
      <JoinFlow code={normalizedCode} initialError={authError ?? null} />
    </main>
  );
}
