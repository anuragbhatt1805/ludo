"use client";

import { useEffect, useRef } from "react";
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
  const cleanSlot = slot?.trim() ?? "";
  const enabled = isValidAdSenseClient(ADSENSE_CLIENT) && cleanSlot.length > 0;

  useEffect(() => {
    if (!enabled || pushedRef.current) return;
    const el = insRef.current;
    if (!el || el.getAttribute("data-adsbygoogle-status")) {
      return;
    }

    try {
      pushedRef.current = true;
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore ad-blocker or transient script load errors
    }
  }, [enabled, cleanSlot]);

  if (!enabled) {
    return null;
  }

  const minHeightClass =
    format === "rectangle" ? "min-h-[250px]" : "min-h-[90px]";
  const visibilityClass = desktopOnly ? "hidden lg:block" : "";

  return (
    <aside
      aria-label="Advertisement"
      className={`rounded-2xl border border-white/10 bg-black/20 p-2.5 text-center ${visibilityClass} ${className}`.trim()}
    >
      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-widest text-white/40">
        Advertisement
      </p>
      <div className={`w-full overflow-hidden rounded-xl ${minHeightClass}`}>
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
