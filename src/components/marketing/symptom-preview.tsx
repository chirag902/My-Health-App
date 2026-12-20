import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Static preview avoids a perpetual client-side typing/deleting loop on the landing page. */
export default function SymptomPreview() {
  return (
    <Link
      href="/signup"
      className="group mx-auto flex min-h-14 max-w-xl items-center gap-3 rounded-2xl border bg-card px-5 py-4 text-left shadow-sm transition-colors duration-150 hover:border-brand/50"
      aria-label="Try the AI symptom checker — describe how you feel"
    >
      <span className="min-w-0 flex-1 text-sm text-muted-foreground sm:text-base">
        Describe a symptom or ask a health question…
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand">
        Try it
        <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}
