import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { AdSenseScript } from "@/components/AdSenseScript";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { isValidAdSenseClient } from "@/lib/ads";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const adSenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

export const metadata: Metadata = {
  title: "Ludo — Private Tabletop Edition",
  description:
    "Online custom Ludo for 2 to 8 players with pairs, bonus rolls, and live private rooms.",
  ...(isValidAdSenseClient(adSenseClient)
    ? { other: { "google-adsense-account": adSenseClient } }
    : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${playfair.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased selection:bg-[var(--ink-primary)] selection:text-[var(--bg-surface)]">
        <ThemeProvider>
          <AdSenseScript />
          <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5 sm:px-8">
            <span className="truncate text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
              Tabletop Edition · No. 01
            </span>
            <div className="flex shrink-0 items-center gap-4">
              <ThemeToggle />
              <BrandLogo />
            </div>
          </header>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
