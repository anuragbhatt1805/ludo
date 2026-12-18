import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { AdSenseScript } from "@/components/AdSenseScript";
import { BrandLogo } from "@/components/BrandLogo";
import { isValidAdSenseClient } from "@/lib/ads";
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
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-dvh antialiased selection:bg-[#171512] selection:text-[#F9F7F2]">
        <AdSenseScript />
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-[#E5E1D9] px-4 py-3.5 sm:px-8">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#6B655D]">
            Tabletop Edition · No. 01
          </span>
          <BrandLogo />
        </header>
        {children}
      </body>
    </html>
  );
}
