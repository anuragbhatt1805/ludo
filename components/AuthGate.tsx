"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/client/supabase";

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "light" | "dark" | "auto";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface AuthGateProps {
  nextPath: string;
  initialError?: string | null;
  onAuthenticated?: (info: { displayName: string; isAnonymous: boolean }) => void;
}

const SITE_KEY = process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY;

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

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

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
      if (metaName) {
        setDisplayName((prev) => prev || metaName);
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
  }, []);

  useEffect(() => {
    if (currentUser || !SITE_KEY || !turnstileRef.current) {
      return;
    }

    let cancelled = false;

    const renderWidget = () => {
      if (
        cancelled ||
        !window.turnstile ||
        !turnstileRef.current ||
        widgetIdRef.current !== null
      ) {
        return;
      }
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: SITE_KEY,
        theme: "dark",
        callback: (token) => {
          setCaptchaToken(token);
          setStatusMessage((prev) =>
            prev?.includes("CAPTCHA") ? null : prev,
          );
        },
        "expired-callback": () => {
          setCaptchaToken("");
        },
        "error-callback": () => {
          setCaptchaToken("");
          setStatusMessage("CAPTCHA verification failed. Please retry.");
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]',
      );
      if (existingScript) {
        existingScript.addEventListener("load", renderWidget, { once: true });
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [currentUser]);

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

    if (!currentUser && SITE_KEY && !captchaToken) {
      setStatusMessage("Please complete the CAPTCHA check first.");
      return;
    }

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

      const { data, error } = await supabase.auth.signInAnonymously({
        options: {
          captchaToken: captchaToken || undefined,
          data: { display_name: trimmed },
        },
      });
      if (error || !data.user) {
        setStatusMessage(error?.message ?? "Guest sign-in failed.");
        if (widgetIdRef.current !== null && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
          setCaptchaToken("");
        }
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
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.65)] backdrop-blur-md">
      <div
        className="h-1 w-full bg-gradient-to-r from-[#ef233c] via-[#16a34a] via-[#facc15] to-[#0ea5e9]"
        aria-hidden="true"
      />
      <div className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-300">
              {currentUser ? "Player Profile" : "Step 1 · Player Tag"}
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-white">Player Sign-In</h2>
          </div>
          {currentUser && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                currentUser.isAnonymous
                  ? "border border-amber-300/30 bg-amber-500/15 text-amber-200"
                  : "border border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              {currentUser.isAnonymous ? "Guest Pass" : "Google Verified"}
            </span>
          )}
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-white/75 sm:text-sm">
          {currentUser
            ? currentUser.isAnonymous
              ? "Playing as guest. Upgrade with Google to rejoin mid-game and keep match history."
              : `Signed in as ${currentUser.email ?? "Google user"}.`
            : "Enter a display name (2–20 characters) to continue as a guest or sign in with Google."}
        </p>

        <form onSubmit={handleGuestSignIn} className="mt-4 space-y-4">
          <div>
            <label htmlFor="displayName" className="block text-xs font-semibold uppercase tracking-wider text-white/80">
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
              placeholder="e.g. AceRoller"
              className="mt-1.5 w-full rounded-xl border border-white/20 bg-slate-950/70 px-3.5 py-2.5 text-base font-medium text-white placeholder:text-white/35 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 focus:outline-none sm:text-sm"
            />
          </div>

          {!currentUser && SITE_KEY && (
            <div className="flex justify-center rounded-xl border border-white/10 bg-black/25 p-2">
              <div ref={turnstileRef} />
            </div>
          )}

          {statusMessage && (
            <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/75 px-3.5 py-2 text-sm text-red-200">
              {statusMessage}
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="w-full touch-manipulation rounded-xl bg-[#4f46e5] px-4 py-2.5 font-semibold text-white shadow-[0_3px_0_0_#312e81] transition hover:bg-[#6366f1] active:translate-y-[1px] disabled:opacity-50"
            >
              {currentUser ? "Continue" : "Continue as Guest"}
            </button>

            {(!currentUser || currentUser.isAnonymous) && (
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleAuth}
                className="flex w-full touch-manipulation items-center justify-center gap-2 rounded-xl border border-white/25 bg-white px-4 py-2.5 font-semibold text-[#0f172a] transition hover:bg-white/90 active:translate-y-[1px] disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5H1.2v3.1A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4-3.1Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.9 11.9 0 0 0 1.2 6.6l4 3.1c1-2.9 3.7-4.9 6.8-4.9Z"
                  />
                </svg>
                <span>
                  {currentUser?.isAnonymous
                    ? "Upgrade Guest with Google"
                    : "Sign in with Google"}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
