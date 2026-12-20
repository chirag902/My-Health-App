// document-analysis-results.test.tsx
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AnalyzeDocumentOutput } from "@/lib/types";

const firebaseMocks = vi.hoisted(() => ({
  db: {},
  user: { uid: "test-user-123" as string } as { uid: string } | null,
  addDoc: vi.fn(),
  collection: vi.fn(),
  serverTimestamp: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/firebase", () => ({
  useFirestore: () => firebaseMocks.db,
  useUser: () => ({ user: firebaseMocks.user, isUserLoading: false, userError: null }),
}));

vi.mock("firebase/firestore", () => ({
  addDoc: firebaseMocks.addDoc,
  collection: firebaseMocks.collection,
  serverTimestamp: firebaseMocks.serverTimestamp,
}));

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: firebaseMocks.toast }) }));

vi.mock("@/app/actions", () => ({ getTestInsightAction: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ getIdToken: vi.fn() }));

import { getTestInsightAction } from "@/app/actions";
import { getIdToken } from "@/lib/auth-client";
import DocumentAnalysisResults from "./document-analysis-results";

const insightAction = vi.mocked(getTestInsightAction);
const idToken = vi.mocked(getIdToken);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* ============================================================
   FIXTURES
   ============================================================ */

const RESULT = {
  summary: "Most values are in range.\n\nFasting glucose is above the printed range.",
  keyDataPoints: [
    { metric: "Haemoglobin", value: "13.5", unit: "g/dL", referenceRange: "13.0 - 17.0", range: "13.0 - 17.0", flag: "Normal", confidence: 0.92 },
    { metric: "Fasting Blood Sugar", value: "126", unit: "mg/dL", referenceRange: "70 - 100", range: "70 - 100", flag: "High", confidence: 0.92 },
    { metric: "Calcium", value: "7.9", unit: "mg/dL", referenceRange: "8.6 - 10.2", range: "8.6 - 10.2", flag: "Low", confidence: 0.6 },
    { metric: "TSH", value: "2.4", unit: "Not specified", referenceRange: "Not specified", range: "Not specified", flag: "N/A", confidence: 0.55 },
  ],
  recommendations: ["Review these results with a qualified healthcare professional."],
} satisfies AnalyzeDocumentOutput;

const renderResult = (result: unknown = RESULT) =>
  render(<DocumentAnalysisResults result={result as AnalyzeDocumentOutput} />);

const rowOf = (metric: string) => {
  const table = screen.getByRole("table");
  return within(table).getByText(metric).closest("tr") as HTMLElement;
};

/* ============================================================
   WHAT THE OLD TABLE DROPPED
   ============================================================ */

describe("values table", () => {
  it("shows the UNIT next to each value (the old table showed '126' with no unit)", () => {
    renderResult();

    const row = rowOf("Fasting Blood Sugar");

    expect(within(row).getByText("126")).toBeTruthy();
    expect(within(row).getByText("mg/dL")).toBeTruthy();
    expect(within(rowOf("Haemoglobin")).getByText("g/dL")).toBeTruthy();
  });

  it("shows the STATUS as text, not only as colour", () => {
    renderResult();

    expect(within(rowOf("Fasting Blood Sugar")).getByText("High")).toBeTruthy();
    expect(within(rowOf("Calcium")).getByText("Low")).toBeTruthy();
    expect(within(rowOf("Haemoglobin")).getByText("Normal")).toBeTruthy();
    expect(within(rowOf("TSH")).getByText("Not compared")).toBeTruthy();
  });

  it("gives screen readers the meaning of each status", () => {
    renderResult();

    expect(rowOf("Fasting Blood Sugar").textContent).toMatch(/above the reference range/);
    expect(rowOf("Calcium").textContent).toMatch(/below the reference range/);
  });

  it("never shows the raw placeholder 'Not specified'; missing data becomes a dash", () => {
    renderResult();

    expect(document.body.textContent).not.toContain("Not specified");
    expect(within(rowOf("TSH")).getByText(/Not stated on the report/)).toBeTruthy();
    expect(within(rowOf("TSH")).queryByText("Not specified")).toBeNull();
  });

  it("marks only hard-to-read values with 'Check'", () => {
    renderResult();

    expect(within(rowOf("Calcium")).getByText("Check")).toBeTruthy();
    expect(within(rowOf("TSH")).getByText("Check")).toBeTruthy();
    expect(within(rowOf("Haemoglobin")).queryByText("Check")).toBeNull();
    expect(within(rowOf("Fasting Blood Sugar")).queryByText("Check")).toBeNull();

    expect(screen.getByText(/were hard to read/)).toBeTruthy();
  });

  it("falls back to the legacy `range` field", () => {
    renderResult({ ...RESULT, keyDataPoints: [{ metric: "X", value: "1", range: "0 - 5" }] });

    expect(within(rowOf("X")).getByText("0 - 5")).toBeTruthy();
  });
});

/* ============================================================
   OVERVIEW + FILTER
   ============================================================ */

describe("overview and filter", () => {
  it("summarizes how many values are outside the range", () => {
    renderResult();

    expect(screen.getByText("4 values extracted")).toBeTruthy();
    expect(screen.getByText("1 above range")).toBeTruthy();
    expect(screen.getByText("1 below range")).toBeTruthy();
  });

  it("filters to values outside the range and announces the result", async () => {
    renderResult();
    const user = userEvent.setup();

    const toggle = screen.getByRole("button", { name: /outside range only \(2\)/i });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getAllByRole("row")).toHaveLength(5); // header + 4

    await user.click(toggle);

    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("row")).toHaveLength(3); // header + High + Low
    expect(screen.queryAllByText("Haemoglobin")).toHaveLength(0);
    expect(screen.getByText(/Showing 2 of 4 values/)).toBeTruthy();

    await user.click(toggle);

    expect(screen.getAllByRole("row")).toHaveLength(5);
  });

  it("hides the filter when it would be pointless (nothing flagged, or everything flagged)", () => {
    const normal = { metric: "A", value: "1", flag: "Normal" };
    const high = { metric: "B", value: "2", flag: "High" };

    const { unmount } = renderResult({ ...RESULT, keyDataPoints: [normal, { ...normal, metric: "C" }] });
    expect(screen.queryByRole("button", { name: /outside range only/i })).toBeNull();
    unmount();

    renderResult({ ...RESULT, keyDataPoints: [high, { ...high, metric: "D" }] });
    expect(screen.queryByRole("button", { name: /outside range only/i })).toBeNull();
  });
});

/* ============================================================
   SUMMARY + RECOMMENDATIONS
   ============================================================ */

describe("summary and recommendations", () => {
  it("keeps the AI's paragraphs and says it was AI-generated", () => {
    renderResult();

    const summary = screen.getByText(/Most values are in range/);

    expect(summary.textContent).toContain("Fasting glucose is above the printed range.");
    expect(summary.className).toMatch(/whitespace-pre-line/);
    expect(screen.getByText(/Generated by AI/i)).toBeTruthy();
  });

  it("renders AI text as plain text (no HTML injection)", () => {
    const { container } = renderResult({
      ...RESULT,
      summary: '<img src=x onerror="window.__pwned = true"> <script>window.__pwned = true</script>',
      recommendations: ['<b onmouseover="window.__pwned = true">bold</b>'],
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined();
    expect(container.textContent).toContain("<img src=x");
  });

  it("shows the recommendations and hides the section when there are none", () => {
    const { unmount } = renderResult();
    expect(screen.getByText("Review these results with a qualified healthcare professional.")).toBeTruthy();
    expect(screen.getByText(/This is not medical advice/)).toBeTruthy();
    unmount();

    renderResult({ ...RESULT, recommendations: [] });
    expect(screen.queryByText("Recommendations")).toBeNull();
  });

  it("has a sensible message when the summary is empty", () => {
    renderResult({ ...RESULT, summary: "   " });

    expect(screen.getByText(/No summary was generated/)).toBeTruthy();
  });
});

/* ============================================================
   EMPTY AND MALFORMED DATA
   ============================================================ */

describe("empty and malformed data", () => {
  it("explains what to do when no values could be read, instead of showing nothing", () => {
    renderResult({ ...RESULT, keyDataPoints: [] });

    expect(screen.getByText(/No laboratory values could be read/)).toBeTruthy();
    expect(screen.getByText(/clearer photo/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("does not crash or print 'undefined' on garbage input", () => {
    const garbage = [
      { summary: undefined, keyDataPoints: undefined, recommendations: undefined },
      { summary: 42, keyDataPoints: "nope", recommendations: "nope" },
      { summary: "ok", keyDataPoints: [null, 1, "x", {}, { metric: 5, value: {} }], recommendations: [null, 3, {}, ""] },
      {},
    ];

    for (const result of garbage) {
      const { container, unmount } = renderResult(result);

      expect(container.textContent).not.toMatch(/undefined|null|NaN|\[object/);
      unmount();
    }
  });

  it("copes with a missing result object", () => {
    expect(() => renderResult(undefined)).not.toThrow();
  });
});

/* ============================================================
   ACCESSIBILITY
   ============================================================ */

describe("accessibility", () => {
  it("gives the table a caption and column headers", () => {
    renderResult();

    const table = screen.getByRole("table");

    expect(table.querySelector("caption")?.textContent).toMatch(/Laboratory values extracted/);
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Metric",
      "Result",
      "Reference range",
      "Status",
      "Learn",
    ]);
  });

  it("uses real heading levels for the three sections", () => {
    renderResult();

    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent?.trim())).toEqual([
      "AI Summary",
      "Key Data Points",
      "Recommendations",
    ]);
  });

  it("hides decorative icons from assistive technology", () => {
    const { container } = renderResult();

    const icons = container.querySelectorAll("svg");

    expect(icons.length).toBeGreaterThan(0);
    icons.forEach((icon) => expect(icon.getAttribute("aria-hidden")).toBe("true"));
  });

  it("offers on-demand test explanations only for high and low results", () => {
    renderResult();

    expect(within(rowOf("Fasting Blood Sugar")).getByRole("button", { name: "Learn" })).toBeTruthy();
    expect(within(rowOf("Calcium")).getByRole("button", { name: "Learn" })).toBeTruthy();
    expect(within(rowOf("Haemoglobin")).queryByRole("button", { name: "Learn" })).toBeNull();
    expect(within(rowOf("TSH")).queryByRole("button", { name: "Learn" })).toBeNull();
  });

  it("lets the table scroll sideways on narrow screens instead of breaking the layout", () => {
    renderResult();

    expect(screen.getByRole("table").closest('[class*="overflow-"]')).not.toBeNull();
  });
});

/* ============================================================
   TEST INSIGHTS: RELIABILITY, CACHE, AND SAFE RECOVERY
   ============================================================ */

type TestInsightActionResult = Awaited<ReturnType<typeof getTestInsightAction>>;
type TestInsightSuccess = Extract<TestInsightActionResult, { success: true }>;

const GOOD_INSIGHT = {
  success: true as const,
  data: {
    content: {
      testName: "Fasting Blood Sugar",
      whatItMeasures: "This test measures glucose in a blood sample after fasting.",
      roleInBody: "Glucose is an important source of energy used by cells throughout the body.",
      whyItMatters: "A result outside the laboratory range should be interpreted with clinical context.",
      possibleReasons: ["A medically recognized possible reason.", "Another possible reason to discuss with a clinician."],
      possibleSymptoms: [],
      whatToDiscuss: ["Ask whether repeat or related testing is appropriate."],
      urgentWarning: "Seek urgent care for severe or rapidly worsening symptoms.",
    },
    contents: {},
    sources: [{ title: "MedlinePlus", url: "https://medlineplus.gov/example" }],
    cached: false,
  },
} satisfies TestInsightSuccess;

const insightFailure = (code: string, retryAfterSeconds?: number) => ({
  success: false as const,
  error: "The explanation service is temporarily unavailable.",
  code: code as never,
  ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
});

let reliabilityMetric = 0;
const reliabilityResult = (...metrics: string[]) => ({
  summary: "Summary",
  keyDataPoints: metrics.map((metric) => ({
    metric,
    value: "126",
    unit: "mg/dL",
    referenceRange: "70 - 100",
    flag: "High",
    confidence: 0.95,
  })),
  recommendations: [],
}) as unknown as AnalyzeDocumentOutput;
const clickLearn = (index = 0) => fireEvent.click(screen.getAllByRole("button", { name: "Learn" })[index]);
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const flushTimers = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });

beforeEach(() => {
  firebaseMocks.user = { uid: "test-user-123" };
  firebaseMocks.addDoc.mockReset().mockResolvedValue({ id: "saved-record-1" });
  firebaseMocks.collection.mockReset().mockImplementation((...args: unknown[]) => ({ path: args }));
  firebaseMocks.serverTimestamp.mockReset().mockReturnValue("mock-server-timestamp");
  firebaseMocks.toast.mockReset();
  insightAction.mockReset();
  idToken.mockResolvedValue("test-token");
  window.sessionStorage.clear();
});

describe("Test Insights reliability and safe recovery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("loads a verified explanation on the first request", async () => {
    insightAction.mockResolvedValue(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Reliability ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();

    expect(screen.getByText(/This test measures glucose/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "MedlinePlus" })).toBeTruthy();
    expect(insightAction).toHaveBeenCalledTimes(1);
  });

  it("retries one transient failure once, then displays the verified explanation", async () => {
    insightAction
      .mockResolvedValueOnce(insightFailure("unavailable"))
      .mockResolvedValueOnce(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Retry ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    expect(screen.getByText(/Retrying automatically \(attempt 2 of 2\)/)).toBeTruthy();
    await advance(1_500);

    expect(screen.getByText(/This test measures glucose/)).toBeTruthy();
    expect(insightAction).toHaveBeenCalledTimes(2);
  });

  it("shows clearly labelled general guidance after two transient failures without inventing test-specific causes", async () => {
    insightAction
      .mockResolvedValueOnce(insightFailure("unavailable"))
      .mockResolvedValueOnce(insightFailure("timeout"));
    render(<DocumentAnalysisResults result={reliabilityResult(`Fallback ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    await advance(1_500);

    expect(screen.getAllByText(/Showing general guidance for now/)).toHaveLength(2);
    expect(screen.getByText(/general guidance, not specific to this test/i)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    expect(insightAction).toHaveBeenCalledTimes(2);

    await advance(30_000);
    expect(insightAction).toHaveBeenCalledTimes(2);
  });

  it("lets the user explicitly request a detailed explanation after fallback", async () => {
    insightAction
      .mockResolvedValueOnce(insightFailure("unavailable"))
      .mockResolvedValueOnce(insightFailure("timeout"))
      .mockResolvedValueOnce(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Manual retry ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    await advance(1_500);
    fireEvent.click(screen.getByRole("button", { name: /Get detailed explanation/ }));
    await flushTimers();

    expect(screen.getByText(/This test measures glucose/)).toBeTruthy();
    expect(insightAction).toHaveBeenCalledTimes(3);
  });

  it("does not retry a rate-limited request and blocks other metrics until Retry-After expires", async () => {
    insightAction.mockResolvedValue(insightFailure("rate_limited", 90));
    render(<DocumentAnalysisResults result={reliabilityResult(`Limited A ${++reliabilityMetric}`, `Limited B ${++reliabilityMetric}`)} />);
    clickLearn(0);
    await flushTimers();
    expect(insightAction).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/about 2 minutes/i)).toBeTruthy();

    clickLearn(1);
    await flushTimers();
    expect(insightAction).toHaveBeenCalledTimes(1);
  });

  it("uses a successful session cache when the same metric and language is reopened", async () => {
    insightAction.mockResolvedValue(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Session cache ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    clickLearn();
    await flushTimers();

    expect(insightAction).toHaveBeenCalledTimes(1);
  });

  it("rejects a tampered session cache with an unapproved HTTPS source host", async () => {
    const metric = `Tampered cache ${++reliabilityMetric}`;
    window.sessionStorage.setItem(`mha:test-insight:v1:${metric.toLowerCase()}|high|en`, JSON.stringify({
      expiresAt: Date.now() + 60_000,
      content: GOOD_INSIGHT.data.content,
      sources: [{ title: "Untrusted", url: "https://example.com/phishing" }],
    }));
    insightAction.mockResolvedValue(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(metric)} />);
    clickLearn();
    await flushTimers();

    expect(insightAction).toHaveBeenCalledTimes(1);
    expect(document.querySelector('a[href="https://example.com/phishing"]')).toBeNull();
  });

  it("does not call the server while offline and provides general guidance", async () => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    render(<DocumentAnalysisResults result={reliabilityResult(`Offline ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();

    expect(insightAction).not.toHaveBeenCalled();
    expect(screen.getByText(/appear to be offline/i)).toBeTruthy();
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  });

  it("stops a pending automatic retry when the insight panel is closed", async () => {
    insightAction.mockResolvedValue(insightFailure("unavailable"));
    render(<DocumentAnalysisResults result={reliabilityResult(`Close retry ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    await advance(5_000);

    expect(insightAction).toHaveBeenCalledTimes(1);
  });

  it("retries a thrown network error once and recovers", async () => {
    insightAction
      .mockRejectedValueOnce(new Error("network disconnected"))
      .mockResolvedValueOnce(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Thrown network ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    await advance(1_500);

    expect(screen.getByText(/This test measures glucose/)).toBeTruthy();
    expect(insightAction).toHaveBeenCalledTimes(2);
  });

  it("counts down a rate limit and enables a user-initiated retry afterwards", async () => {
    insightAction
      .mockResolvedValueOnce(insightFailure("rate_limited", 2))
      .mockResolvedValueOnce(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Cooldown ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    const retryButton = () => screen.getByRole("button", { name: /Get detailed explanation/ }) as HTMLButtonElement;
    expect(retryButton().disabled).toBe(true);
    await advance(2_500);
    expect(retryButton().disabled).toBe(false);
    fireEvent.click(retryButton());
    await flushTimers();

    expect(screen.getByText(/This test measures glucose/)).toBeTruthy();
    expect(insightAction).toHaveBeenCalledTimes(2);
  });

  it("reuses the English session cache after loading another language", async () => {
    insightAction.mockResolvedValue(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(`Language cache ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    fireEvent.click(screen.getByRole("button", { name: "Hinglish" }));
    await flushTimers();
    expect(insightAction).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await flushTimers();

    expect(insightAction).toHaveBeenCalledTimes(2);
  });

  it("rejects a tampered session cache containing a javascript URL", async () => {
    const metric = `Unsafe URL ${++reliabilityMetric}`;
    window.sessionStorage.setItem(`mha:test-insight:v1:${metric.toLowerCase()}|high|en`, JSON.stringify({
      expiresAt: Date.now() + 60_000,
      content: GOOD_INSIGHT.data.content,
      sources: [{ title: "Unsafe", url: "javascript:alert(1)" }],
    }));
    insightAction.mockResolvedValue(GOOD_INSIGHT);
    render(<DocumentAnalysisResults result={reliabilityResult(metric)} />);
    clickLearn();
    await flushTimers();

    expect(insightAction).toHaveBeenCalledTimes(1);
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it("renders the Hindi fallback without undefined or null text", async () => {
    insightAction.mockResolvedValue(insightFailure("not_configured"));
    const { container } = render(<DocumentAnalysisResults result={reliabilityResult(`Hindi fallback ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    await flushTimers();

    expect(screen.getAllByText(/फ़िलहाल सामान्य जानकारी दिखाई जा रही है/)).toHaveLength(2);
    expect(container.textContent).not.toMatch(/undefined|null|NaN|\[object/);
  });

  it("stops a pending retry when the component unmounts", async () => {
    insightAction.mockResolvedValue(insightFailure("unavailable"));
    const { unmount } = render(<DocumentAnalysisResults result={reliabilityResult(`Unmount ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    unmount();
    await advance(5_000);

    expect(insightAction).toHaveBeenCalledTimes(1);
  });

  it("deduplicates simultaneous requests for the same metric", async () => {
    let release: (value: unknown) => void = () => {};
    insightAction.mockImplementation(() => new Promise((resolve) => { release = resolve as never; }) as never);
    render(<DocumentAnalysisResults result={reliabilityResult(`Dedupe ${++reliabilityMetric}`)} />);
    clickLearn();
    await flushTimers();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    clickLearn();
    await flushTimers();

    expect(insightAction).toHaveBeenCalledTimes(1);
    await act(async () => {
      release(GOOD_INSIGHT);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText(/This test measures glucose/)).toBeTruthy();
  });
});

/* ============================================================
   SAVE TO FIRESTORE HISTORY
   ============================================================ */

describe("Save to History", () => {
  // Match the component's descriptive aria-label (which takes precedence over visible text).
  const saveButton = () =>
    screen.getByRole("button", {
      name: /save structured lab values and summary to history/i,
    });

  it("saves normalized lab values and summary under the authenticated user's collection", async () => {
    renderResult();
    await userEvent.click(saveButton());

    expect(firebaseMocks.collection).toHaveBeenCalledWith(firebaseMocks.db, "users", "test-user-123", "labHistory");
    expect(firebaseMocks.addDoc).toHaveBeenCalledTimes(1);
    const [collectionRef, payload] = firebaseMocks.addDoc.mock.calls[0] as [unknown, Record<string, unknown>];
    expect(collectionRef).toEqual({ path: [firebaseMocks.db, "users", "test-user-123", "labHistory"] });
    expect(payload).toMatchObject({
      analysisDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      summary: RESULT.summary,
      userId: "test-user-123",
      createdAt: "mock-server-timestamp",
      values: expect.arrayContaining([
        expect.objectContaining({ metric: "Fasting Blood Sugar", value: "126", unit: "mg/dL", referenceRange: "70 - 100", flag: "high" }),
        expect.objectContaining({ metric: "Calcium", value: "7.9", unit: "mg/dL", referenceRange: "8.6 - 10.2", flag: "low" }),
      ]),
    });
    expect(firebaseMocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Saved to history" }));
  });

  it("reports sign-in required and does not write when signed out", async () => {
    firebaseMocks.user = null;
    renderResult();
    await userEvent.click(saveButton());

    expect(firebaseMocks.addDoc).not.toHaveBeenCalled();
    expect(firebaseMocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Sign in required", variant: "destructive" }));
  });

  it("reports Firestore errors and resets the saving state", async () => {
    firebaseMocks.addDoc.mockRejectedValueOnce(new Error("permission-denied"));
    renderResult();
    await userEvent.click(saveButton());

    expect(firebaseMocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Could not save history", variant: "destructive" }));
    expect(saveButton().hasAttribute("disabled")).toBe(false);
  });

  it("prevents repeated clicks while a save is pending", async () => {
    let resolveSave: (value: unknown) => void = () => {};
    firebaseMocks.addDoc.mockImplementationOnce(() => new Promise((resolve) => { resolveSave = resolve; }));
    renderResult();

    await userEvent.click(saveButton());
    expect(saveButton().hasAttribute("disabled")).toBe(true);
    await userEvent.click(saveButton());
    expect(firebaseMocks.addDoc).toHaveBeenCalledTimes(1);

    await act(async () => { resolveSave({ id: "saved-record-1" }); });
    expect(saveButton().hasAttribute("disabled")).toBe(false);
  });

  it("disables saving when the analysis contains no usable lab values", () => {
    renderResult({ summary: "No values", keyDataPoints: [], recommendations: [] });
    expect(saveButton().hasAttribute("disabled")).toBe(true);
    expect(firebaseMocks.addDoc).not.toHaveBeenCalled();
  });
});
