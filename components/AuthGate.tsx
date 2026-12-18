"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/client/supabase";
import { useTheme } from "./ThemeProvider";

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
  const { resolvedTheme } = useTheme();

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
        theme: resolvedTheme,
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
  }, [currentUser, resolvedTheme]);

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
    <div className="w-full max-w-md border-b border-[var(--border-hairline)] pb-8">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          {currentUser ? "Player Identity" : "01 · Player Identity"}
        </p>
        {currentUser && !currentUser.isAnonymous && (
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)]">
            Google Linked
          </span>
        )}
      </div>

      <h2 className="mt-2 text-2xl font-semibold text-[var(--ink-primary)]">
        {currentUser ? "Your Table Name" : "Enter Your Name"}
      </h2>

      <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
        {currentUser
          ? currentUser.isAnonymous
            ? "Playing as guest. Link Google to retain your match archive and rejoin mid-game."
            : `Signed in as ${currentUser.email ?? "Google player"}.`
          : "Choose a display name (2–20 characters) to continue as a guest or sign in with Google."}
      </p>

      <form onSubmit={handleGuestSignIn} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="displayName"
            className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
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
            className="mt-2 w-full border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3.5 py-2.5 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink-primary)] focus:outline-none sm:text-sm"
          />
        </div>

        {!currentUser && SITE_KEY && (
          <div className="flex justify-center border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-2.5">
            <div ref={turnstileRef} />
          </div>
        )}

        {statusMessage && (
          <p role="alert" className="border border-[var(--ink-danger)]/40 bg-[var(--bg-danger-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-danger)]">
            {statusMessage}
          </p>
        )}

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="w-full touch-manipulation bg-[var(--ink-primary)] px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[var(--bg-surface)] transition hover:bg-[var(--ink-hover)] disabled:opacity-45"
          >
            {currentUser ? "Continue" : "Continue as Guest"}
          </button>

          {(!currentUser || currentUser.isAnonymous) && (
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleAuth}
              className="w-full touch-manipulation border border-[var(--ink-primary)] bg-transparent px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[var(--ink-primary)] transition hover:bg-[var(--ink-primary)] hover:text-[var(--bg-surface)] disabled:opacity-45"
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
