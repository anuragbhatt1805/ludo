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
          className="w-full border border-[#991b1b]/35 bg-[#991b1b]/5 px-4 py-3 text-sm text-[#7f1d1d]"
        >
          {error}
        </p>
      )}
      {joining && (
        <p className="border-l-2 border-[#171512] pl-3 text-xs font-medium uppercase tracking-[0.16em] text-[#6B655D]">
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
