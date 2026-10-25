import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site";

// Social link-preview crawlers (LinkedIn, Facebook, Twitter/X, WhatsApp, Slack, Discord)
// must always be allowed, even while general search-engine indexing is off. These bots
// only fetch the one URL a person shares — they don't crawl or index the site — so
// allowing them doesn't conflict with keeping the app out of Google/Bing results.
const PREVIEW_BOTS = [
  "LinkedInBot",
  "facebookexternalhit",
  "Twitterbot",
  "WhatsApp",
  "Slackbot",
  "Discordbot",
  "TelegramBot",
];

// Routes that require auth or expose personal/health data — never indexed or previewed,
// regardless of allowIndexing, since a preview bot fetching these would be fetching a
// sign-in wall or an error page anyway.
const PRIVATE_PATHS = [
  "/api/",
  "/account",
  "/diagnosis",
  "/habits",
  "/journal",
  "/doctor",
  "/forgot-password",
];

export default function robots(): MetadataRoute.Robots {
  const previewBotRules: MetadataRoute.Robots["rules"] = Array.isArray(PREVIEW_BOTS)
    ? PREVIEW_BOTS.map((userAgent) => ({ userAgent, allow: "/" }))
    : [];

  if (!siteConfig.allowIndexing) {
    return {
      rules: [
        { userAgent: "*", disallow: "/" },
        ...previewBotRules,
      ],
    };
  }

  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      ...previewBotRules,
    ],
    
  };
}