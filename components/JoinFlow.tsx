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
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      {error && (
        <p
          role="alert"
          className="w-full rounded-xl border border-red-400/30 bg-red-950/80 px-4 py-3 text-sm text-red-100"
        >
          {error}
        </p>
      )}
      {joining && (
        <p className="text-sm text-white/80">Joining room {code}…</p>
      )}
      <AuthGate
        nextPath={`/join/${encodeURIComponent(code)}`}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
