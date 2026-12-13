"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/client/supabase";

interface AuthGateProps {
  nextPath: string;
  initialError?: string | null;
  onAuthenticated?: (info: { displayName: string; isAnonymous: boolean }) => void;
}

export function AuthGate({
  nextPath,
  initialError = null,
  onAuthenticated,
}: AuthGateProps) {
  const [displayName, setDisplayName] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    isAnonymous: boolean;
    email: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createBrowserSupabaseClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!active || !data.user) {
        return;
      }
      const metaName =
        typeof data.user.user_metadata?.display_name === "string"
          ? data.user.user_metadata.display_name
          : typeof data.user.user_metadata?.full_name === "string"
            ? data.user.user_metadata.full_name.slice(0, 20)
            : "";
      if (metaName && !displayName) {
        setDisplayName(metaName);
      }
      setCurrentUser({
        id: data.user.id,
        isAnonymous: Boolean(data.user.is_anonymous),
        email: data.user.email ?? null,
      });
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function validateName(): string | null {
    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      setStatusMessage("Display name must be 2 to 20 characters.");
      return null;
    }
    return trimmed;
  }

  async function handleGuestSignIn(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = validateName();
    if (!trimmed) return;

    setBusy(true);
    setStatusMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      if (currentUser) {
        onAuthenticated?.({
          displayName: trimmed,
          isAnonymous: currentUser.isAnonymous,
        });
        return;
      }

      const tokenToSend =
        captchaToken.trim() ||
        process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY ||
        undefined;

      const { data, error } = await supabase.auth.signInAnonymously({
        options: {
          captchaToken: tokenToSend,
          data: { display_name: trimmed },
        },
      });
      if (error || !data.user) {
        setStatusMessage(error?.message ?? "Guest sign-in failed.");
        return;
      }

      setCurrentUser({
        id: data.user.id,
        isAnonymous: true,
        email: null,
      });
      onAuthenticated?.({ displayName: trimmed, isAnonymous: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleAuth() {
    setBusy(true);
    setStatusMessage(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      if (currentUser?.isAnonymous) {
        const { error: linkError } = await supabase.auth.linkIdentity({
          provider: "google",
          options: { redirectTo },
        });
        if (!linkError) {
          return;
        }
        // If Google account already exists, fall back to direct Google sign-in (FR-03)
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        setStatusMessage(error.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/15 bg-black/25 p-6 shadow-xl">
      <h2 className="text-xl font-semibold">Player Sign-In</h2>
      <p className="mt-1 text-sm text-white/75">
        {currentUser
          ? currentUser.isAnonymous
            ? "Playing as guest. Upgrade with Google to rejoin mid-game and keep match history."
            : `Signed in as ${currentUser.email ?? "Google user"}.`
          : "Enter a display name (2–20 characters) to continue as a guest or sign in with Google."}
      </p>

      <form onSubmit={handleGuestSignIn} className="mt-4 space-y-4">
        <div>
          <label htmlFor="displayName" className="block text-sm font-medium">
            Display Name
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            minLength={2}
            maxLength={20}
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            className="mt-1 w-full rounded-lg border border-white/25 bg-black/30 px-3 py-2 text-white placeholder:text-white/40 focus:border-white focus:outline-none"
          />
        </div>

        {!currentUser && process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY && (
          <div className="rounded-lg border border-white/10 bg-black/20 p-3 text-xs text-white/75">
            <label htmlFor="captchaToken" className="block font-medium">
              CAPTCHA verification token
            </label>
            <input
              id="captchaToken"
              type="text"
              value={captchaToken}
              onChange={(e) => setCaptchaToken(e.target.value)}
              placeholder="Turnstile token (auto-provided in production)"
              className="mt-1 w-full rounded border border-white/20 bg-black/30 px-2 py-1 text-white"
            />
          </div>
        )}

        {statusMessage && (
          <p role="alert" className="rounded-lg bg-red-950/70 px-3 py-2 text-sm text-red-200">
            {statusMessage}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#a4161a] px-4 py-2.5 font-semibold text-white transition hover:bg-[#ba181b] disabled:opacity-50"
          >
            {currentUser ? "Continue" : "Continue as Guest"}
          </button>

          {(!currentUser || currentUser.isAnonymous) && (
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleAuth}
              className="w-full rounded-lg border border-white/30 bg-white px-4 py-2.5 font-semibold text-[#5a0f1b] transition hover:bg-white/90 disabled:opacity-50"
            >
              {currentUser?.isAnonymous
                ? "Upgrade Guest with Google"
                : "Sign in with Google"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
