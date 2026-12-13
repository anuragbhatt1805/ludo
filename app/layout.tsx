import type { Metadata } from "next";
import { Fredoka, Plus_Jakarta_Sans } from "next/font/google";
import { AdSenseScript } from "@/components/AdSenseScript";
import { BrandLogo } from "@/components/BrandLogo";
import { isValidAdSenseClient } from "@/lib/ads";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const adSenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

export const metadata: Metadata = {
  title: "Ludo Online — Private Room Tabletop Ludo",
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
    <html lang="en" className={`${plusJakarta.variable} ${fredoka.variable}`}>
      <body className="min-h-dvh antialiased">
        <AdSenseScript />
        <header className="mx-auto flex w-full max-w-[96vw] items-center justify-end px-3 pt-2.5 sm:px-4 sm:pt-3 xl:max-w-[86vw]">
          <BrandLogo />
        </header>
        {children}
      </body>
    </html>
  );
}
