
// src/app/layout.tsx

import type { Metadata, Viewport } from "next";

import "./globals.css";

import RootProvider from "@/components/root-provider";
import { FirebaseClientProvider } from "@/firebase";
import { FirebaseErrorListener } from "@/components/FirebaseErrorListener";
import OfflineBanner from "@/components/offline-banner";
import { siteConfig } from "@/lib/site";

import {
  Bricolage_Grotesque,
  Figtree,
  Noto_Sans_Devanagari,
} from "next/font/google";

/* ============================================================
   TYPOGRAPHY
   ============================================================ */

/* Display font — major headings. */
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

/* Body font — application-wide interface and content. */
const body = Figtree({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

/* Hindi fallback — not preloaded on every page.
   Used when Devanagari characters are actually rendered. */
const deva = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-deva",
  display: "swap",
  preload: false,
});

/* ============================================================
   SEO METADATA
   Existing metadata preserved.
   ============================================================ */

export const metadata: Metadata = {
  title: "MyHealthApp — AI Health Companion",

  description:
    "AI-powered symptom triage, habit tracking, and wellness guidance for Indian users.",

  openGraph: {
    title: "MyHealthApp — AI Health Companion",

    description:
      "AI-powered symptom triage, habit tracking, and wellness guidance for Indian users.",

    url: "https://my-health-app-drab.vercel.app/",

    siteName: "MyHealthApp",

    images: [
      {
        url: "https://my-health-app-drab.vercel.app/og-image.png",
        width: 1200,
        height: 630,
      },
    ],

    locale: "en_IN",
    type: "website",
  },
};

/* ============================================================
   VIEWPORT
   Theme colors updated to Pine & Marigold surfaces.
   ============================================================ */

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,

  colorScheme: "light dark",

  themeColor: [
    {
      media: "(prefers-color-scheme: light)",
      color: "#F6F8F7",
    },
    {
      media: "(prefers-color-scheme: dark)",
      color: "#0B1411",
    },
  ],
};

/* ============================================================
   ROOT LAYOUT
   ============================================================ */

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
     <body
  className={`${display.variable} ${body.variable} ${deva.variable} min-h-screen bg-background font-body text-foreground antialiased`}
>
        <OfflineBanner />

        {/* Keyboard users can jump past the header.
            Each page's <main> needs id="main-content". */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:shadow-lg focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>

        <FirebaseClientProvider>
          <FirebaseErrorListener />

          <RootProvider>
            {children}
          </RootProvider>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
