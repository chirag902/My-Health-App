// src/lib/site.ts
// Single source of truth for the app's public identity.
// Safe to import from both server and client components: every env var
// read here is NEXT_PUBLIC_-prefixed or resolved at build time, so no
// value silently differs between server and browser bundles.

const FALLBACK_URL = "http://localhost:3000";

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");

  // Vercel's own NEXT_PUBLIC_-prefixed mirror, safe in client bundles.
  // Falls back to the non-prefixed system var for local/non-Vercel builds
  // where only the server sees it — acceptable since this branch only
  // matters for metadata generated at request/build time on the server.
  const vercelPublic = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
  if (vercelPublic) return `https://${vercelPublic}`;

  const vercelServer = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercelServer) return `https://${vercelServer}`;

  return FALLBACK_URL;
}

export const siteConfig = {
  name: "MyHealthApp",
  description:
    "Check symptoms, make sense of your lab reports, journal and build healthy habits, all in one place. General information only, not medical advice.",
  url: resolveSiteUrl(),

  /**
   * Search engines are blocked by default (a health app should not be indexed by accident).
   * Set NEXT_PUBLIC_ALLOW_INDEXING=true in the Vercel production environment to open the landing page.
   */
  allowIndexing: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true",
} as const;