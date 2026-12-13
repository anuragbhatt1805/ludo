import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const connectExtras = isProd ? "" : " http://127.0.0.1:54321 ws://127.0.0.1:54321";
const hasAdSense = Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);

const adScriptSrc = hasAdSense
  ? " https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.googleadservices.com https://adservice.google.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google"
  : "";
const adConnectSrc = hasAdSense
  ? " https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google"
  : "";
const adFrameSrc = hasAdSense
  ? " https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.safeframe.googlesyndication.com https://www.google.com https://ep2.adtrafficquality.google"
  : "";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${adScriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://accounts.google.com https://challenges.cloudflare.com${adConnectSrc}${connectExtras}`,
  `frame-src https://challenges.cloudflare.com https://accounts.google.com${adFrameSrc}`,
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
