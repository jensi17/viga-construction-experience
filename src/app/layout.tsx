import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Outfit, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Barlow_Condensed({ variable: "--f-display", subsets: ["latin"], weight: ["600", "700", "800"] });
const sans = Outfit({ variable: "--f-sans", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--f-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "VIGA Construction Group — Engineering built to last",
  description:
    "An independent creative concept: a scroll-driven, real-time 3D story of a fictional construction group — crane, trucks, a 15-storey build and an explorable interior. Designed & developed by Jenshi Ghori.",
};
export const viewport: Viewport = { themeColor: "#111214", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
