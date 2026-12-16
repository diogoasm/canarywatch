import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import PageTransition from "@/components/PageTransition";
import "./globals.css";

// All three families are self-hosted (app/fonts, SIL Open Font License), so a
// build never depends on Google Fonts answering. Latin only.

// Headings. Instrument Serif comes in one weight; it's drawn to be used large.
const instrumentSerif = localFont({
  variable: "--font-instrument-serif",
  src: [
    { path: "./fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
  fallback: ["Georgia", "serif"],
});

const dmSans = localFont({
  variable: "--font-dm-sans",
  src: [
    { path: "./fonts/dm-sans-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/dm-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dm-sans-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/dm-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/dm-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const dmMono = localFont({
  variable: "--font-dm-mono",
  src: [
    { path: "./fonts/dm-mono-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/dm-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dm-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});

// cover lets env(safe-area-inset-*) report the notch and home indicator, so
// the bottom nav can pad itself clear of them (see .safe-area-pb).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Canary — Know before it moves",
  description:
    "Canary watches the stocks you hold and tells you before their earnings, so you don't miss the dates that matter.",
  keywords: ["stock portfolio", "AI trading coach", "earnings alerts", "retail investor"],
  openGraph: {
    title: "Canary — Know before it moves",
    description:
      "Canary watches the stocks you hold and tells you before their earnings.",
    siteName: "Canary",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${instrumentSerif.variable} ${dmSans.variable} ${dmMono.variable} antialiased bg-background`}
      >
        <PageTransition />
        {children}
      </body>
    </html>
  );
}
