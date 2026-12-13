import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ludo — Private Room Online Ludo",
  description: "Online custom Ludo for 2 to 8 players with pairs, bonus rolls, and live rooms.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
