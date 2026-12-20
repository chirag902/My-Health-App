
/**
 * src/app/layout.tsx
 *
 * MyHealthApp — Pine & Marigold
 * Root layout, typography, global metadata, viewport, and providers.
 */

import type { Metadata, Viewport } from "next";

import "./globals.css";

import RootProvider from "@/components/root-provider";
import { FirebaseClientProvider } from "@/firebase";
import { FirebaseErrorListener } from "@/components/FirebaseErrorListener";
import OfflineBanner from "@/components/offline-banner";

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

/* Hindi fallback — not preloaded on every page. */
const deva = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-deva",
  display: "swap",
  preload: false,
});

/* ============================================================
   GLOBAL SEO METADATA
   ============================================================ */

const siteUrl = "https://my-health-app-drab.vercel.app";
const siteName = "MyHealthApp";

const siteTitle = "MyHealthApp — AI Health Companion";

const siteDescription =
  "AI-assisted symptom guidance, lab report insights, and wellness support to help you better understand your health.";

const socialImage = "/og-image.png";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  applicationName: siteName,

  title: {
    default: siteTitle,
    template: "%s | MyHealthApp",
  },

  description: siteDescription,

  icons: {
    icon: [
      {
        url: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    apple: "/apple-touch-icon.png",
  },

  openGraph: {
    title: siteTitle,
    description: siteDescription,
    siteName,
    images: [
      {
        url: socialImage,
        width: 1200,
        height: 630,
        alt: "MyHealthApp — AI Health Companion",
      },
    ],
    locale: "en_IN",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [
      {
        url: socialImage,
        alt: "MyHealthApp — AI Health Companion",
      },
    ],
  },
};

/* ============================================================
   VIEWPORT
   ============================================================ */

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",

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
        className={`${display.variable} ${body.variable} ${deva.variable} min-h-screen min-h-svh bg-background font-body text-foreground antialiased`}
      >
        <OfflineBanner />

        {/* Keyboard accessibility: skip directly to main content. */}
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
