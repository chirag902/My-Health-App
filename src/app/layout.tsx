import type { Metadata, Viewport } from "next";


import "./globals.css";

import RootProvider from "@/components/root-provider";
import { FirebaseClientProvider } from "@/firebase";
import { FirebaseErrorListener } from "@/components/FirebaseErrorListener";
import { siteConfig } from "@/lib/site";

import { Inter, Lexend } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const lexend = Lexend({ subsets: ["latin"], variable: "--font-headline", display: "swap" });

export const metadata: Metadata = {
  title: "MyHealthApp — AI Health Companion",
  description: "AI-powered symptom triage, habit tracking, and wellness guidance for Indian users.",
  openGraph: {
    title: "MyHealthApp — AI Health Companion",
    description: "AI-powered symptom triage, habit tracking, and wellness guidance for Indian users.",
    url: "https://my-health-app-drab.vercel.app/",
    siteName: "MyHealthApp",
    images: [{ url: "https://my-health-app-drab.vercel.app/og-image.png", width: 1200, height: 630 }],
    locale: "en_IN",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#161618" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
     
      <body className={`${inter.variable} ${lexend.variable} min-h-screen bg-background font-body text-foreground antialiased`}>
        {/* Keyboard users can jump past the header. Each page's <main> needs id="main-content". */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:shadow-lg focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>

        <FirebaseClientProvider>
          <FirebaseErrorListener />
          <RootProvider>{children}</RootProvider>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}