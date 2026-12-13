"use client";

import Script from "next/script";
import { isValidAdSenseClient } from "@/lib/ads";

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

export function AdSenseScript() {
  if (!isValidAdSenseClient(ADSENSE_CLIENT)) {
    return null;
  }

  return (
    <Script
      id="google-adsense"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}
