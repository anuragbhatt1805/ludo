"use client";

import { useEffect, useRef, useState } from "react";
import { isValidAdSenseClient } from "@/lib/ads";

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

interface AdSlotProps {
  slot?: string;
  format?: "auto" | "horizontal" | "rectangle";
  desktopOnly?: boolean;
  className?: string;
}

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

export function AdSlot({
  slot,
  format = "auto",
  desktopOnly = false,
  className = "",
}: AdSlotProps) {
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const [unfilled, setUnfilled] = useState(false);
  const cleanSlot = slot?.trim() ?? "";
  const enabled = isValidAdSenseClient(ADSENSE_CLIENT) && cleanSlot.length > 0;

  useEffect(() => {
    if (!enabled) return;
    const el = insRef.current;
    if (!el) return;

    const syncStatus = () => {
      const status = el.getAttribute("data-ad-status");
      if (status === "unfilled") {
        setUnfilled(true);
      } else if (status === "filled") {
        setUnfilled(false);
      }
    };

    const observer = new MutationObserver(syncStatus);
    observer.observe(el, {
      attributes: true,
      attributeFilter: ["data-ad-status"],
    });

    if (!pushedRef.current && !el.getAttribute("data-adsbygoogle-status")) {
      try {
        pushedRef.current = true;
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ignore ad-blocker or transient script load errors
      }
    }

    return () => observer.disconnect();
  }, [enabled, cleanSlot]);

  if (!enabled || unfilled) {
    return null;
  }

  const minHeightClass =
    format === "rectangle" ? "min-h-[250px]" : "min-h-[90px]";
  const visibilityClass = desktopOnly ? "hidden lg:block" : "";

  return (
    <aside
      aria-label="Advertisement"
      className={`border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3 text-center ${visibilityClass} ${className}`.trim()}
    >
      <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
        Advertisement
      </p>
      <div className={`w-full overflow-hidden ${minHeightClass}`}>
        <ins
          ref={insRef}
          className="adsbygoogle block h-full w-full"
          style={{ display: "block" }}
          data-ad-client={ADSENSE_CLIENT}
          data-ad-slot={cleanSlot}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
