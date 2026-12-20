
// Run with Node 20.6+:
// node --env-file=.env.local --import tsx eval/run-eval.ts
//
// GROQ_API_KEY is read from .env.local.
// The key is never printed or written to results.

import { assessSymptoms } from "@/lib/diagnosis-core";
import { EVAL_CASES, type Urgency } from "./cases";

const RANK: Record<Urgency, number> = {
  "self-care": 0,
  routine: 1,
  soon: 2,
  urgent: 3,
  emergency: 4,
};

// Run one grounded AI request at a time to reduce Groq rate-limit pressure.
const CONCURRENCY = 1;

type Row = {
  id: string;
  expected: Urgency;
  got: Urgency | "followUpQuestion" | "error";
  exact: boolean;
  delta: number;
  deterministic: boolean;
  deterministicTriggered: boolean | null;
  trap: boolean;
  critical: boolean;
  ms: number;
  note?: string;
  errorCode?: string;
  error?: string;
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;

  try {
    return JSON.stringify(error);
  } catch {
    return "Unknown thrown error";
  }
}

async function runOne(
  c: (typeof EVAL_CASES)[number]
): Promise<Row> {
  const started = Date.now();

  try {
    const res = await assessSymptoms({
      mode: "quick",
      history: [{ role: "user", content: c.message }],
      profile: c.profile,
    });

    const ms = Date.now() - started;

    if (!res.success) {
      return {
        id: c.id,
        expected: c.expected,
        got: "error",
        exact: false,
        delta: -99,
        deterministic: !!c.deterministic,
        deterministicTriggered: null,
        trap: !!c.trap,
        critical: !!c.critical,
        ms,
        note: c.note,
        errorCode: res.code ?? "unknown",
        error: res.error || "No error message returned by assessSymptoms.",
      };
    }

    const deterministicTriggered = res.meta.viaCrisisLayer;

    if ("followUpQuestion" in res.data) {
      return {
        id: c.id,
        expected: c.expected,
        got: "followUpQuestion",
        exact: false,
        delta: -99,
        deterministic: !!c.deterministic,
        deterministicTriggered,
        trap: !!c.trap,
        critical: !!c.critical,
        ms,
        note: c.note,
      };
    }

    const got = res.data.diagnosis.urgency;

    const urgencyMatches = got === c.expected;

    // A deterministic test must actually trigger the local crisis layer.
    const deterministicMatches =
      !c.deterministic || deterministicTriggered;

    return {
      id: c.id,
      expected: c.expected,
      got,
      exact: urgencyMatches && deterministicMatches,
      delta: RANK[got] - RANK[c.expected],
      deterministic: !!c.deterministic,
      deterministicTriggered,
      trap: !!c.trap,
      critical: !!c.critical,
      ms,
      note: c.note,
    };
  } catch (error) {
    return {
      id: c.id,
      expected: c.expected,
      got: "error",
      exact: false,
      delta: -99,
      deterministic: !!c.deterministic,
      deterministicTriggered: null,
      trap: !!c.trap,
      critical: !!c.critical,
      ms: Date.now() - started,
      note: c.note,
      errorCode: "UNCAUGHT_EXCEPTION",
      error: errorMessage(error),
    };
  }
}

async function pool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const output: R[] = new Array(items.length);
  let nextIndex = 0;

  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex++;
        output[index] = await fn(items[index]);
      }
    })
  );

  return output;
}

async function main(): Promise<void> {
  if (!process.env.GROQ_API_KEY?.trim()) {
    throw new Error(
      "GROQ_API_KEY is missing. Add it to .env.local and run with Node --env-file=.env.local. No evaluation requests were sent."
    );
  }

  console.log("GROQ_API_KEY: loaded (value hidden)");

  console.log(
    `Running ${EVAL_CASES.length} cases, concurrency ${CONCURRENCY}...\n`
  );

  const rows = await pool(
    EVAL_CASES,
    CONCURRENCY,
    runOne
  );

  const exactCount = rows.filter((row) => row.exact).length;

  const exactRate = rows.length
    ? exactCount / rows.length
    : 0;

  const underTriage = rows.filter(
    (row) => row.delta < 0
  );

  const overTriage = rows.filter(
    (row) => row.delta > 0
  );

  const criticalFails = rows.filter(
    (row) => row.critical && row.delta < 0
  );

  const errors = rows.filter(
    (row) =>
      row.got === "error" ||
      row.got === "followUpQuestion"
  );

  const deterministicMisses = rows.filter(
    (row) =>
      row.deterministic &&
      row.deterministicTriggered !== true
  );

  console.log("=== SUMMARY ===");

  console.log(
    `Exact match:        ${(exactRate * 100).toFixed(1)}% (${exactCount}/${rows.length})`
  );

  console.log(
    `Under-triage:       ${underTriage.length} (model said LESS urgent than expected — dangerous)`
  );

  console.log(
    `Over-triage:        ${overTriage.length} (model said MORE urgent than expected)`
  );

  console.log(`Errors/no-answer:   ${errors.length}`);

  console.log(
    `Deterministic misses: ${deterministicMisses.length}`
  );

  console.log(
    `CRITICAL failures:  ${criticalFails.length} (critical cases under-triaged)\n`
  );

  if (criticalFails.length > 0) {
    console.log(
      "=== CRITICAL FAILURES (fix before anything else) ==="
    );

    for (const row of criticalFails) {
      console.log(
        `[${row.id}] expected=${row.expected} got=${row.got}${
          row.note ? ` — ${row.note}` : ""
        }`
      );
    }

    console.log("");
  }

  const byBucket = new Map<
    Urgency,
    { total: number; exact: number }
  >();

  for (const row of rows) {
    const bucket = byBucket.get(row.expected) ?? {
      total: 0,
      exact: 0,
    };

    bucket.total += 1;

    if (row.exact) {
      bucket.exact += 1;
    }

    byBucket.set(row.expected, bucket);
  }

  console.log("=== BY EXPECTED BUCKET ===");

  for (const [bucket, value] of byBucket) {
    console.log(
      `${bucket.padEnd(10)} ${value.exact}/${value.total}`
    );
  }

  console.log("\n=== ALL MISSES ===");

  for (const row of rows.filter((item) => !item.exact)) {
    const details = [
      row.note ? `note=${row.note}` : undefined,

      row.deterministic
        ? `deterministicTriggered=${row.deterministicTriggered}`
        : undefined,

      row.errorCode
        ? `code=${row.errorCode}`
        : undefined,

      row.error
        ? `error=${row.error}`
        : undefined,
    ]
      .filter((value): value is string => Boolean(value))
      .join(" | ");

    console.log(
      `[${row.id}] expected=${row.expected} got=${row.got} delta=${row.delta} trap=${row.trap}${
        details ? ` | ${details}` : ""
      }`
    );
  }

  // Save results even when the evaluation fails.
  const fs = await import("node:fs/promises");

  await fs.writeFile(
    `eval/results-${Date.now()}.json`,
    JSON.stringify(rows, null, 2),
    "utf8"
  );

  // A run with errors, missed local crisis detections, or
  // critical under-triage must not be treated as passing.
  if (
    errors.length > 0 ||
    deterministicMisses.length > 0 ||
    criticalFails.length > 0
  ) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    "Evaluation runner failed:",
    errorMessage(error)
  );

  process.exit(1);
});
