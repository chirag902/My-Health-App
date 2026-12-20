// health-records.test.tsx
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  prepareDocument: vi.fn(),
  getIdToken: vi.fn(),
  firestoreCollection: vi.fn(),
  firestoreQuery: vi.fn(),
  firestoreOrderBy: vi.fn(),
  firestoreOnSnapshot: vi.fn(),
  firestoreDoc: vi.fn(),
  firestoreDeleteDoc: vi.fn(),
}));

const firebaseMocks = vi.hoisted(() => ({
  db: {},
  user: { uid: "test-user-123" as string } as { uid: string } | null,
}));

vi.mock("@/firebase", () => ({
  useFirestore: () => firebaseMocks.db,
  useUser: () => ({ user: firebaseMocks.user, isUserLoading: false, userError: null }),
}));

vi.mock("firebase/firestore", () => ({
  collection: mocks.firestoreCollection,
  query: mocks.firestoreQuery,
  orderBy: mocks.firestoreOrderBy,
  onSnapshot: mocks.firestoreOnSnapshot,
  doc: mocks.firestoreDoc,
  deleteDoc: mocks.firestoreDeleteDoc,
}));

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));

vi.mock("@/lib/auth-client", () => ({ getIdToken: mocks.getIdToken }));

vi.mock("@/lib/client-document", () => ({
  MAX_INPUT_BYTES: 15 * 1024 * 1024,
  prepareDocument: mocks.prepareDocument,
}));

vi.mock("./health-trends-chart", async () => {
  const { createElement } = await import("react");
  return {
    default: ({ data }: { data: unknown }) =>
      createElement("div", { "data-testid": "chart", "data-points": JSON.stringify(data) }),
  };
});

vi.mock("./document-analysis-results", async () => {
  const { createElement } = await import("react");
  return {
    default: ({ result }: { result: { summary: string } }) =>
      createElement("div", { "data-testid": "results" }, result.summary),
  };
});

vi.mock("next/dynamic", async () => {
  const React = await import("react");
  return {
    default: (loader: () => Promise<{ default: React.ComponentType<any> }>) => {
      const Lazy = React.lazy(loader);
      return function Dynamic(props: any) {
        return React.createElement(React.Suspense, { fallback: null }, React.createElement(Lazy, props));
      };
    },
  };
});

import HealthRecords from "./health-records";

const fetchMock = vi.fn();

const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

const nonJsonResponse = (status: number) =>
  ({
    ok: false,
    status,
    json: async () => {
      throw new SyntaxError("Unexpected token <");
    },
  }) as unknown as Response;

const SUCCESS = { success: true, data: { summary: "All values look normal.", keyDataPoints: [], recommendations: [] } };

const pdf = (name = "report.pdf", type = "application/pdf") => new File(["%PDF-1.4 content"], name, { type });

const fileInput = (container: HTMLElement) => container.querySelector('input[type="file"]') as HTMLInputElement;
const uploadButton = () => screen.getByRole("button", { name: /upload document/i }) as HTMLButtonElement;
const consentBox = () => screen.getByRole("checkbox") as HTMLInputElement;

const chooseFile = (container: HTMLElement, file: File) =>
  fireEvent.change(fileInput(container), { target: { files: [file] } });

function startUpload(container: HTMLElement, file: File = pdf()) {
  fireEvent.click(consentBox());
  chooseFile(container, file);
}

const consentError = () => document.getElementById("analysis-consent-error");

const toastTitles = () => mocks.toast.mock.calls.map(([arg]) => (arg as { title: string }).title);
const lastToast = () => mocks.toast.mock.calls.at(-1)?.[0] as { title: string; description?: string; variant?: string };

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => {
  firebaseMocks.user = { uid: "test-user-123" };
  mocks.firestoreCollection.mockImplementation((...args: unknown[]) => ({ path: args }));
  mocks.firestoreQuery.mockImplementation((...args: unknown[]) => ({ queryArgs: args }));
  mocks.firestoreOrderBy.mockImplementation((...args: unknown[]) => ({ orderByArgs: args }));
  mocks.firestoreDoc.mockImplementation((...args: unknown[]) => ({ docPath: args }));
  mocks.firestoreDeleteDoc.mockResolvedValue(undefined);
  mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, onNext: (snapshot: { docs: unknown[] }) => void) => {
    onNext({ docs: [] });
    return vi.fn();
  });
  mocks.getIdToken.mockImplementation(async (forceRefresh?: boolean) => (forceRefresh ? "fresh-token" : "token-123"));
  mocks.prepareDocument.mockResolvedValue({ kind: "text", text: "Haemoglobin 13.5 g/dL 13 - 17" });
  fetchMock.mockResolvedValue(jsonResponse(SUCCESS));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  mocks.toast.mockReset();
  mocks.prepareDocument.mockReset();
  mocks.getIdToken.mockReset();
  mocks.firestoreCollection.mockReset();
  mocks.firestoreQuery.mockReset();
  mocks.firestoreOrderBy.mockReset();
  mocks.firestoreOnSnapshot.mockReset();
  mocks.firestoreDoc.mockReset();
  mocks.firestoreDeleteDoc.mockReset();
  firebaseMocks.user = { uid: "test-user-123" };
  fetchMock.mockReset();
});

describe("upload button and consent", () => {
  it("is NOT disabled before consent is given (regression: it used to look dead)", () => {
    render(<HealthRecords />);

    expect(uploadButton().disabled).toBe(false);
  });

  it("explains what is missing, focuses the checkbox, and does not open the file picker", async () => {
    const pickerOpened = vi.spyOn(HTMLInputElement.prototype, "click");
    render(<HealthRecords />);

    await userEvent.setup().click(uploadButton());

    await screen.findByText(/tick the box above/i);
    expect(consentError()?.textContent).toMatch(/tick the box/i);
    expect(consentError()?.getAttribute("role")).toBe("alert");
    expect(document.activeElement).toBe(consentBox());
    expect(consentBox().getAttribute("aria-invalid")).toBe("true");
    expect(pickerOpened).not.toHaveBeenCalled();
  });

  it("opens the file picker once consent is given, and clears the error", async () => {
    const pickerOpened = vi.spyOn(HTMLInputElement.prototype, "click");
    render(<HealthRecords />);
    const user = userEvent.setup();

    await user.click(uploadButton());
    expect(consentError()).not.toBeNull();

    await user.click(consentBox());
    expect(consentError()).toBeNull();

    await user.click(uploadButton());
    expect(pickerOpened).toHaveBeenCalledTimes(1);
  });

  it("enforces consent even if the file input fires on its own", () => {
    const { container } = render(<HealthRecords />);

    chooseFile(container, pdf());

    expect(mocks.prepareDocument).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(consentError()).not.toBeNull();
  });
});

describe("file validation", () => {
  it("rejects unsupported types without touching the network", () => {
    const { container } = render(<HealthRecords />);

    startUpload(container, new File(["x"], "notes.docx", { type: "" }));

    expect(lastToast()).toMatchObject({ title: "Unsupported file", variant: "destructive" });
    expect(mocks.prepareDocument).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gives iPhone HEIC photos a specific, helpful message", () => {
    const { container } = render(<HealthRecords />);

    startUpload(container, new File(["x"], "IMG_0001.HEIC", { type: "image/heic" }));

    expect(lastToast().title).toMatch(/HEIC/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects empty and oversized files", () => {
    const { container } = render(<HealthRecords />);

    startUpload(container, new File([], "empty.pdf", { type: "application/pdf" }));
    expect(lastToast().title).toBe("Empty file");

    const huge = pdf("huge.pdf");
    Object.defineProperty(huge, "size", { value: 16 * 1024 * 1024 });
    chooseFile(container, huge);
    expect(lastToast().title).toBe("File is too large");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts a PDF whose browser-reported type is empty, and gives the pipeline a correct type", async () => {
    const { container } = render(<HealthRecords />);

    startUpload(container, pdf("lab-report.pdf", ""));
    await flush();

    expect(mocks.prepareDocument).toHaveBeenCalledTimes(1);

    const passed = mocks.prepareDocument.mock.calls[0][0] as File;
    expect(passed.type).toBe("application/pdf");
    expect(passed.name).toBe("lab-report.pdf");
  });
});

describe("analysis flow", () => {
  it("sends extracted text as JSON and shows the results", async () => {
    const { container } = render(<HealthRecords />);

    startUpload(container);

    expect((await screen.findByTestId("results")).textContent).toBe("All values look normal.");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/analyze-document");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ text: "Haemoglobin 13.5 g/dL 13 - 17" });

    expect(toastTitles()).toContain("Document analyzed");
    expect(uploadButton().disabled).toBe(false);
  });

  it("sends images as multipart form data under the field 'document'", async () => {
    const image = new File(["jpegbytes"], "page-1.jpg", { type: "image/jpeg" });
    mocks.prepareDocument.mockResolvedValue({ kind: "files", files: [image] });

    const { container } = render(<HealthRecords />);
    startUpload(container, new File(["raw"], "photo.jpg", { type: "image/jpeg" }));

    await screen.findByTestId("results");

    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("document")).toBeInstanceOf(File);
  });

  it("shows the server's own error message", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: false, error: "This PDF looks like a scan." }, 422));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(lastToast()).toMatchObject({
      title: "Analysis failed",
      description: "This PDF looks like a scan.",
      variant: "destructive",
    });
    expect(screen.queryByTestId("results")).toBeNull();
    expect(uploadButton().disabled).toBe(false);
  });

  it("explains platform errors that return no JSON (413/504)", async () => {
    fetchMock.mockResolvedValue(nonJsonResponse(413));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(lastToast().description).toMatch(/too large/i);
  });

  it("recovers from a network failure", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(lastToast()).toMatchObject({ title: "Analysis failed", description: "Failed to fetch" });
    expect(uploadButton().disabled).toBe(false);
  });

  it("rejects a malformed success response instead of rendering garbage", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true }));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(lastToast().description).toMatch(/unexpected response/i);
    expect(screen.queryByTestId("results")).toBeNull();
  });

  it("can analyze a second document after the first", async () => {
    const { container } = render(<HealthRecords />);

    startUpload(container);
    await screen.findByTestId("results");

    chooseFile(container, pdf("second.pdf"));
    await flush();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("authentication", () => {
  it("sends the signed-in user's token with text requests", async () => {
    const { container } = render(<HealthRecords />);

    startUpload(container);
    await screen.findByTestId("results");

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer token-123");
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("sends the token with file uploads WITHOUT setting Content-Type (the browser must add the multipart boundary)", async () => {
    mocks.prepareDocument.mockResolvedValue({
      kind: "files",
      files: [new File(["jpegbytes"], "page-1.jpg", { type: "image/jpeg" })],
    });

    const { container } = render(<HealthRecords />);
    startUpload(container, new File(["raw"], "photo.jpg", { type: "image/jpeg" }));
    await screen.findByTestId("results");

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers).toEqual({ Authorization: "Bearer token-123" });
    expect(init.headers["Content-Type"]).toBeUndefined();
    expect(init.body).toBeInstanceOf(FormData);
  });

  it("tells a signed-out user to sign in, BEFORE reading the file or touching the network", async () => {
    const { UserFacingError } = await import("@/lib/errors");
    mocks.getIdToken.mockRejectedValue(new UserFacingError("Please sign in to analyze a document."));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(lastToast()).toMatchObject({
      title: "Analysis failed",
      description: "Please sign in to analyze a document.",
      variant: "destructive",
    });
    expect(mocks.prepareDocument).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(uploadButton().disabled).toBe(false);
  });

  it("refreshes an expired token ONCE and retries with the fresh one", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ success: false, error: "Please sign in to analyze a document." }, 401))
      .mockResolvedValueOnce(jsonResponse(SUCCESS));

    const { container } = render(<HealthRecords />);
    startUpload(container);

    await screen.findByTestId("results");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token-123");
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer fresh-token");
    expect(mocks.getIdToken).toHaveBeenLastCalledWith(true);
    expect(toastTitles()).not.toContain("Analysis failed");
  });

  it("does not loop: a second 401 is reported, after exactly two requests", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: false, error: "Please sign in to analyze a document." }, 401));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(lastToast()).toMatchObject({ title: "Analysis failed", description: "Please sign in to analyze a document." });
  });

  it("shows the server's rate-limit message and does not retry", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: false, error: "Too many requests. Please try again in 8 minutes.", code: "rate_limited" }, 429)
    );

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lastToast().description).toBe("Too many requests. Please try again in 8 minutes.");
  });

  it("explains a rate limit even if the response has no JSON body", async () => {
    fetchMock.mockResolvedValue(nonJsonResponse(429));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();

    expect(lastToast().description).toMatch(/too many requests/i);
  });

  it("reports a session that cannot be refreshed", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, error: "Please sign in." }, 401));
    mocks.getIdToken.mockImplementation(async (forceRefresh?: boolean) => {
      if (forceRefresh) throw new Error("Your session could not be refreshed. Please sign in again.");
      return "token-123";
    });

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();
    await flush();
    await flush();

    expect(lastToast().description).toBe("Your session could not be refreshed. Please sign in again.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

function pendingUntilAborted() {
  const signals: AbortSignal[] = [];

  fetchMock.mockImplementation(
    (_url: string, init: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        signals.push(init.signal);
        init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      })
  );

  return signals;
}

describe("cancel, unmount and timeouts", () => {
  it("cancels an in-flight analysis quietly and returns to idle", async () => {
    const signals = pendingUntilAborted();
    const { container } = render(<HealthRecords />);

    startUpload(container);
    await flush();

    fireEvent.click(await screen.findByRole("button", { name: /cancel/i }));
    await flush();

    expect(signals[0].aborted).toBe(true);
    expect(toastTitles()).toContain("Analysis cancelled");
    expect(toastTitles()).not.toContain("Analysis failed");
    expect(uploadButton().disabled).toBe(false);
  });

  it("ignores a response that arrives AFTER the user cancelled", async () => {
    let finishRequest: (value: Response) => void = () => {};
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => (finishRequest = resolve)));

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await flush();

    fireEvent.click(await screen.findByRole("button", { name: /cancel/i }));

    await act(async () => {
      finishRequest(jsonResponse(SUCCESS));
      await Promise.resolve();
    });
    await flush();

    expect(screen.queryByTestId("results")).toBeNull();
    expect(toastTitles()).not.toContain("Document analyzed");
  });

  it("aborts the request when the user leaves the page", async () => {
    const signals = pendingUntilAborted();
    const { container, unmount } = render(<HealthRecords />);

    startUpload(container);
    await flush();
    expect(signals[0].aborted).toBe(false);

    unmount();

    expect(signals[0].aborted).toBe(true);
  });

  it("reports a timeout with a clear message, and tells the user when work is slow", async () => {
    vi.useFakeTimers();
    pendingUntilAborted();

    const { container } = render(<HealthRecords />);
    startUpload(container);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(document.body.textContent).toMatch(/still working/i);

    await act(async () => { await vi.advanceTimersByTimeAsync(65_000); });

    expect(lastToast()).toMatchObject({ title: "Analysis failed" });
    expect(lastToast().description).toMatch(/timed out/i);
    expect(uploadButton().disabled).toBe(false);
  });
});

describe("drag and drop", () => {
  const dropZone = () => screen.getByText(/upload your document/i).closest("div") as HTMLElement;

  it("analyzes a dropped file when consent is given", async () => {
    render(<HealthRecords />);
    fireEvent.click(consentBox());

    fireEvent.drop(dropZone(), { dataTransfer: { files: [pdf()] } });

    expect((await screen.findByTestId("results")).textContent).toContain("normal");
    expect(mocks.prepareDocument).toHaveBeenCalledTimes(1);
  });

  it("asks for consent instead of analyzing a dropped file", () => {
    render(<HealthRecords />);

    fireEvent.drop(dropZone(), { dataTransfer: { files: [pdf()] } });

    expect(consentError()).not.toBeNull();
    expect(mocks.prepareDocument).not.toHaveBeenCalled();
  });

  it("refuses several files at once", () => {
    render(<HealthRecords />);
    fireEvent.click(consentBox());

    fireEvent.drop(dropZone(), { dataTransfer: { files: [pdf("a.pdf"), pdf("b.pdf")] } });

    expect(lastToast().title).toBe("One document at a time");
    expect(mocks.prepareDocument).not.toHaveBeenCalled();
  });
});

describe("sample data and accessibility", () => {
  it("shows the health reports empty state without fabricated sample data", () => {
    render(<HealthRecords />);

    expect(
      screen.getByRole("heading", { name: /saved lab history/i })
    ).toBeTruthy();

    expect(
      screen.getByText(/no saved lab history yet/i)
    ).toBeTruthy();

    expect(screen.queryByTestId("chart")).toBeNull();
    expect(screen.queryAllByRole("row")).toHaveLength(0);
    expect(screen.queryByText("Sample")).toBeNull();
  });

  it("announces progress to screen readers", async () => {
    pendingUntilAborted();
    const { container } = render(<HealthRecords />);

    startUpload(container);
    await flush();

    const status = screen.getAllByRole("status")[0];
    expect(status.textContent).toMatch(/analyzing/i);
  });

  it("labels the hidden file input", () => {
    const { container } = render(<HealthRecords />);

    expect(fileInput(container).getAttribute("aria-label")).toMatch(/choose a document/i);
  });
});

/* ============================================================
   SAVED LAB HISTORY (Firestore live subscription)
   ============================================================ */

describe("saved lab history", () => {
  const sampleDoc = (id: string, data: Record<string, unknown>) => ({
    id,
    data: () => data,
  });

  it("subscribes only to the signed-in user's labHistory ordered newest first", () => {
    render(<HealthRecords />);

    expect(mocks.firestoreCollection).toHaveBeenCalledWith(
      firebaseMocks.db,
      "users",
      "test-user-123",
      "labHistory",
    );
    expect(mocks.firestoreOrderBy).toHaveBeenCalledWith("createdAt", "desc");
    expect(mocks.firestoreQuery).toHaveBeenCalled();
    expect(mocks.firestoreOnSnapshot).toHaveBeenCalled();
  });

  it("shows the empty-history state when the live collection has no records", () => {
    render(<HealthRecords />);

    expect(screen.getByText(/no saved lab history yet/i)).toBeTruthy();
  });

  it("renders a live saved record and normalizes malformed fields safely", () => {
    mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, onNext: (snapshot: { docs: unknown[] }) => void) => {
      onNext({ docs: [sampleDoc("record-1", {
        analysisDate: "2026-12-20",
        summary: "Saved lab summary",
        userId: "test-user-123",
        values: [
          { metric: "Glucose", value: "126", unit: "mg/dL", referenceRange: "70–100", flag: "high" },
          null,
          { metric: 17, value: null, flag: "unexpected" },
        ],
      })] });
      return vi.fn();
    });

    render(<HealthRecords />);

    expect(screen.getByText("Saved lab summary")).toBeTruthy();
    expect(screen.getByText("Glucose")).toBeTruthy();
    expect(screen.getByText("126 mg/dL")).toBeTruthy();
    expect(screen.getByText("Unknown test")).toBeTruthy();
    expect(screen.getByText("unknown", { exact: true })).toBeTruthy();
  });

  it("updates the displayed history when the live snapshot emits a later record", () => {
    let emitSnapshot: ((snapshot: { docs: unknown[] }) => void) | undefined;
    mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, onNext: (snapshot: { docs: unknown[] }) => void) => {
      emitSnapshot = onNext;
      onNext({ docs: [] });
      return vi.fn();
    });

    render(<HealthRecords />);
    expect(screen.getByText(/no saved lab history yet/i)).toBeTruthy();

    act(() => {
      emitSnapshot?.({ docs: [sampleDoc("record-live", { analysisDate: "2026-12-20", summary: "Live update arrived", values: [], userId: "test-user-123" })] });
    });
    expect(screen.getByText("Live update arrived")).toBeTruthy();
  });

  it("renders the printable record and calls print, then clears it after afterprint", async () => {
    mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, onNext: (snapshot: { docs: unknown[] }) => void) => {
      onNext({ docs: [sampleDoc("record-print", { analysisDate: "2026-12-20", summary: "Printable summary", values: [{ metric: "Glucose", value: "126", unit: "mg/dL", referenceRange: "70–100", flag: "high" }], userId: "test-user-123" })] });
      return vi.fn();
    });
    const printMock = vi.fn();
    Object.defineProperty(window, "print", { configurable: true, value: printMock });
    const rafMock = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    const cancelRafMock = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    render(<HealthRecords />);
    await userEvent.click(screen.getByRole("button", { name: /print lab history from/i }));

    expect(screen.getByRole("region", { name: /printable lab history/i })).toBeTruthy();
    const printableRegion = screen.getByRole("region", {
      name: /printable lab history/i,
    });
    expect(within(printableRegion).getByText("Printable summary")).toBeTruthy();
    expect(within(printableRegion).getByText("Glucose")).toBeTruthy();
    expect(printMock).toHaveBeenCalledTimes(1);

    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(screen.queryByRole("region", { name: /printable lab history/i })).toBeNull();
    expect(rafMock).toHaveBeenCalled();
    expect(cancelRafMock).toHaveBeenCalled();
  });

  it("unsubscribes the live listener when the component unmounts", () => {
    const unsubscribe = vi.fn();
    mocks.firestoreOnSnapshot.mockImplementation(() => unsubscribe);

    const { unmount } = render(<HealthRecords />);
    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("reports subscription errors with a destructive toast", () => {
    mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, _onNext: unknown, onError: (error: Error) => void) => {
      onError(new Error("permission-denied"));
      return vi.fn();
    });

    render(<HealthRecords />);

    expect(lastToast()).toMatchObject({
      title: "Could not load lab history",
      variant: "destructive",
    });
  });

  it("deletes the record using the current user's collection path", async () => {
    mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, onNext: (snapshot: { docs: unknown[] }) => void) => {
      onNext({ docs: [sampleDoc("record-delete", { analysisDate: "2026-12-20", summary: "Delete me", values: [], userId: "test-user-123" })] });
      return vi.fn();
    });

    render(<HealthRecords />);
    await userEvent.click(screen.getByRole("button", { name: /delete lab history from/i }));

    expect(mocks.firestoreDoc).toHaveBeenCalledWith(firebaseMocks.db, "users", "test-user-123", "labHistory", "record-delete");
    expect(mocks.firestoreDeleteDoc).toHaveBeenCalledTimes(1);
    expect(lastToast().title).toBe("History entry deleted");
  });

  it("shows a destructive toast when deleting a record fails", async () => {
    mocks.firestoreOnSnapshot.mockImplementation((_query: unknown, onNext: (snapshot: { docs: unknown[] }) => void) => {
      onNext({ docs: [sampleDoc("record-delete", { analysisDate: "2026-12-20", summary: "Delete me", values: [], userId: "test-user-123" })] });
      return vi.fn();
    });
    mocks.firestoreDeleteDoc.mockRejectedValue(new Error("permission-denied"));

    render(<HealthRecords />);
    await userEvent.click(screen.getByRole("button", { name: /delete lab history from/i }));

    expect(lastToast()).toMatchObject({ title: "Could not delete entry", variant: "destructive" });
  });

  it("does not create a user-scoped query when signed out and clears history", () => {
    firebaseMocks.user = null;
    render(<HealthRecords />);

    expect(mocks.firestoreCollection).not.toHaveBeenCalled();
    expect(screen.getByText(/no saved lab history yet/i)).toBeTruthy();
  });
});
