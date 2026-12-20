
import { createAnalyzeDocumentHandler } from "@/lib/analyze-document-handler";

const DEFAULT_PRODUCTION_ORIGIN = "https://my-health-app-drab.vercel.app";

const allowedOrigins = new Set(
  (
    process.env.ANALYZE_ALLOWED_ORIGINS ||
    DEFAULT_PRODUCTION_ORIGIN
  )
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean)
);

const handler = createAnalyzeDocumentHandler();

export async function POST(req: Request) {
  const origin = req.headers.get("origin");

  // Firebase Studio development previews use a different origin.
  // Keep the strict allowlist for production deployments.
  if (
    process.env.NODE_ENV === "production" &&
    (!origin || !allowedOrigins.has(origin))
  ) {
    return Response.json(
      { success: false, error: "Forbidden", code: "forbidden" },
      { status: 403 }
    );
  }

  return handler(req);
}

export const runtime = "nodejs";
export const maxDuration = 60;
