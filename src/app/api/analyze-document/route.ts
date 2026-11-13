// src/app/api/analyze-document/route.ts
//
// Next.js only allows a few named exports from a route file (HTTP methods and route config),
// so every bit of real logic lives in @/lib/analyze-document-handler where it can be tested.

import { createAnalyzeDocumentHandler } from "@/lib/analyze-document-handler";

const ALLOWED_ORIGIN = "https://my-health-app-drab.vercel.app"; // ⚠️ VERIFY exact production URL, no trailing slash

const handler = createAnalyzeDocumentHandler();

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== ALLOWED_ORIGIN) {
    return new Response("Forbidden", { status: 403 });
  }
  return handler(req);
}

export const runtime = "nodejs";

// The handler stops starting new work after 50s (TIME_BUDGET_MS) so it can still answer before this limit.
export const maxDuration = 60;