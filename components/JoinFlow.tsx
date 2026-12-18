"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinRoomApi } from "@/lib/client/api";
import { AuthGate } from "./AuthGate";

interface JoinFlowProps {
  code: string;
  initialError?: string | null;
}

export function JoinFlow({ code, initialError = null }: JoinFlowProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(initialError);
  const [joining, setJoining] = useState(false);

  async function handleAuthenticated(info: { displayName: string }) {
    setError(null);
    setJoining(true);
    try {
      await joinRoomApi(code, info.displayName);
      router.push(`/room/${encodeURIComponent(code)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to join room.");
      setJoining(false);
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-5">
      {error && (
        <p
          role="alert"
          className="w-full border border-[var(--ink-danger)]/40 bg-[var(--bg-danger-subtle)] px-4 py-3 text-sm text-[var(--ink-danger)]"
        >
          {error}
        </p>
      )}
      {joining && (
        <p className="border-l-2 border-[var(--ink-primary)] pl-3 text-xs font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          Joining room {code}…
        </p>
      )}
      <AuthGate
        nextPath={`/join/${encodeURIComponent(code)}`}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
