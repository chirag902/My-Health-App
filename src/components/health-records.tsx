"use client";

import {
  useCallback,
  useEffect,

  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  History,
Printer,
  Download,
  FileScan,
  FileText,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";


import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

// client-document.ts pulls in pdfjs-dist (~1MB). It is imported dynamically, inside handleFile
// below, only once a file is actually picked -- not here at the top of the module -- so visiting
// this page does not pay that cost until someone uploads something.
import { MAX_INPUT_BYTES } from "@/lib/upload-limits";
import type { PreparedDocument } from "@/lib/client-document";
import {
  
  describeHttpFailure,
  getErrorMessage,
  isHeicFile,
  isSuccessfulAnalysisResponse,
  resolveMimeType,
  
} from "@/lib/health-records-utils";
import { getIdToken } from "@/lib/auth-client";
import { logger } from "@/lib/logger";
import type { AnalyzeDocumentOutput } from "@/lib/types";
import { EmptyState } from "@/components/ui/empty-state";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { useFirestore, useUser } from "@/firebase";

/* ============================================================
   LAZY-LOADED HEAVY COMPONENTS
   ============================================================ */


const DocumentAnalysisResults = dynamic(
  () => import("./document-analysis-results"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[300px] w-full rounded-lg" />,
  }
);

/* ============================================================
   CONSTANTS
   ============================================================ */

/** The server allows 60s; this only guards against a dead connection. */
const REQUEST_TIMEOUT_MS = 75_000;

/** After this long we tell the user that scans and photos are slower. */
const SLOW_NOTICE_MS = 10_000;

type Stage = "idle" | "reading" | "analyzing";

/* ============================================================
   NETWORK
   ============================================================ */

async function postDocument(
  prepared: PreparedDocument,
  token: string,
  signal: AbortSignal
): Promise<Response> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };

  if (prepared.kind === "text") {
    return fetch("/api/analyze-document", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ text: prepared.text }),
      signal,
    });
  }

  const formData = new FormData();
  prepared.files.forEach((file) => formData.append("document", file));

  // No Content-Type here: the browser must set multipart/form-data with its own boundary.
  return fetch("/api/analyze-document", { method: "POST", headers, body: formData, signal });
}

/* ============================================================
   COMPONENT
   ============================================================ */

   interface LabHistoryValue {
    metric: string;
    value: string;
    unit: string | null;
    referenceRange: string | null;
    flag: "high" | "low" | "normal" | "unknown";
  }
  
  interface LabHistoryRecord {
    id: string;
    analysisDate: string;
    summary: string;
    values: LabHistoryValue[];
    userId: string;
    createdAt?: {
      toDate?: () => Date;
    } | null;
  }

export default function HealthRecords() {
  const [stage, setStage] = useState<Stage>("idle");
  const [isSlow, setIsSlow] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [analysisResult, setAnalysisResult] =
    useState<AnalyzeDocumentOutput | null>(null);


  const fileInputRef = useRef<HTMLInputElement>(null);
  const consentRef = useRef<HTMLInputElement>(null);

  /** The one request currently allowed to update the screen. Cancelled/stale requests are ignored. */
  const activeRef = useRef<{ id: number; controller: AbortController } | null>(null);
  const requestCounter = useRef(0);

  const { toast } = useToast();
  const db = useFirestore();
  const { user } = useUser();

  const [labHistory, setLabHistory] = useState<LabHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [printRecord, setPrintRecord] = useState<LabHistoryRecord | null>(null);

  const isBusy = stage !== "idle";

  

  /* Abort any in-flight request when the user leaves the page. */
  useEffect(
    () => () => {
      activeRef.current?.controller.abort();
      activeRef.current = null;
    },
    []
  );

  /* "Still working..." notice for slow scans and photos. */
  
  useEffect(() => {
    if (stage !== "analyzing") {
      setIsSlow(false);
      return;
    }

    

    const timer = window.setTimeout(() => setIsSlow(true), SLOW_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [stage]);

  

  

  /* ---------------- SAVED LAB HISTORY ---------------- */

  useEffect(() => {
    if (!db || !user) {
      setLabHistory([]);
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    const historyQuery = query(
      collection(db, "users", user.uid, "labHistory"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      historyQuery,
      (snapshot) => {
        const records: LabHistoryRecord[] = snapshot.docs.map((document) => {
          const data = document.data();
          const rawValues = Array.isArray(data.values) ? data.values : [];

          const values: LabHistoryValue[] = rawValues
            .slice(0, 100)
            .filter(
              (value): value is Record<string, unknown> =>
                typeof value === "object" &&
                value !== null &&
                !Array.isArray(value)
            )
            .map((value) => ({
              metric: typeof value.metric === "string" ? value.metric : "Unknown test",
              value: typeof value.value === "string" ? value.value : "—",
              unit: typeof value.unit === "string" ? value.unit : null,
              referenceRange:
                typeof value.referenceRange === "string" ? value.referenceRange : null,
              flag:
                value.flag === "high" || value.flag === "low" || value.flag === "normal"
                  ? value.flag
                  : "unknown",
            }));

          return {
            id: document.id,
            analysisDate: typeof data.analysisDate === "string" ? data.analysisDate : "",
            summary: typeof data.summary === "string" ? data.summary : "",
            values,
            userId: typeof data.userId === "string" ? data.userId : "",
            createdAt: data.createdAt ?? null,
          };
        });

        setLabHistory(records);
        setHistoryLoading(false);
      },
      (error) => {
        console.error("Failed to load lab history", error);
        setHistoryLoading(false);
        toast({
          variant: "destructive",
          title: "Could not load lab history",
          description: "Please try again later.",
        });
      }
    );

    return unsubscribe;
  }, [db, user, toast]);

  const handleDeleteHistory = async (recordId: string) => {
    if (!db || !user) return;

    try {
      await deleteDoc(doc(db, "users", user.uid, "labHistory", recordId));
      toast({
        title: "History entry deleted",
        description: "The saved lab history entry has been removed.",
      });
    } catch (error) {
      console.error("Failed to delete lab history", error);
      toast({
        variant: "destructive",
        title: "Could not delete entry",
        description: "Please try again.",
      });
    }
  };

  useEffect(() => {
    if (!printRecord) return;

    const handleAfterPrint = () => setPrintRecord(null);
    window.addEventListener("afterprint", handleAfterPrint);
    const frameId = window.requestAnimationFrame(() => window.print());

    return () => {
      window.removeEventListener("afterprint", handleAfterPrint);
      window.cancelAnimationFrame(frameId);
    };
  }, [printRecord]);
/* ---------------- CONSENT ---------------- */

  /**
   * The upload button is never silently disabled. If consent is missing we say so right
   * next to the checkbox (a toast alone can be missed or may not be mounted) and move focus to it.
   */
  const requireConsent = useCallback((): boolean => {
    if (consent) return true;

    setConsentError(true);
    consentRef.current?.focus();

    return false;
  }, [consent]);

  /* ---------------- UPLOAD ---------------- */

  const handleFile = useCallback(
    async (original: File) => {
      if (isHeicFile(original)) {
        toast({
          variant: "destructive",
          title: "iPhone HEIC photos are not supported",
          description:
            "Take a screenshot of the report, or set your camera format to 'Most Compatible' and try again.",
        });
        return;
      }

      const mimeType = resolveMimeType(original);

      if (!mimeType) {
        toast({
          variant: "destructive",
          title: "Unsupported file",
          description: "Please upload a PDF, JPG, PNG, or WebP document.",
        });
        return;
      }

      if (original.size === 0) {
        toast({
          variant: "destructive",
          title: "Empty file",
          description: "This file has no content. Please choose another document.",
        });
        return;
      }

      if (original.size > MAX_INPUT_BYTES) {
        toast({
          variant: "destructive",
          title: "File is too large",
          description: `Please choose a file smaller than ${Math.round(MAX_INPUT_BYTES / 1024 / 1024)} MB.`,
        });
        return;
      }

      // Some browsers report an empty type; give the rest of the pipeline a correct one.
      const file =
        mimeType === original.type
          ? original
          : new File([original], original.name, { type: mimeType });

      const id = ++requestCounter.current;
      const controller = new AbortController();
      activeRef.current = { id, controller };

      const isCurrent = () => activeRef.current?.id === id;

      setAnalysisResult(null);
      setStage("reading");

      let timer: number | undefined;
      let timedOut = false;

      try {
        // Checked BEFORE reading the file: no point decoding a possibly large PDF for a
        // request that cannot be sent anyway.
        const token = await getIdToken();
        if (!isCurrent()) return;

        // Runs on the user's device: PDF text extraction / image compression.
        const { prepareDocument } = await import("@/lib/client-document");
        const prepared = await prepareDocument(file);
        if (!isCurrent()) return; // cancelled while reading

        setStage("analyzing");

        timer = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, REQUEST_TIMEOUT_MS);

        let response = await postDocument(prepared, token, controller.signal);

        // The ID token can expire between page load and upload. Refresh it ONCE (a fresh
        // refresh failure surfaces as its own message) and retry with the SAME prepared
        // document, never re-reading the file.
        if (response.status === 401) {
          const freshToken = await getIdToken(true);
          if (!isCurrent()) return;

          response = await postDocument(prepared, freshToken, controller.signal);
        }

        let result: unknown;

        try {
          result = await response.json();
        } catch {
          // Platform-level errors (413/504 from the host) are not JSON.
          throw new Error(
            response.ok
              ? "The document analysis service returned an invalid response."
              : describeHttpFailure(response.status)
          );
        }

        if (!isCurrent()) return; // cancelled while waiting

        if (!response.ok) {
          const apiError =
            typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof (result as { error: unknown }).error === "string"
              ? (result as { error: string }).error
              : describeHttpFailure(response.status);

          throw new Error(apiError);
        }

        if (!isSuccessfulAnalysisResponse(result)) {
          throw new Error("The document analysis service returned an unexpected response.");
        }

        setAnalysisResult(result.data);

        toast({
          title: "Document analyzed",
          description: "Your document was successfully analyzed.",
        });
      } catch (error: unknown) {
        if (!isCurrent()) return; // the user cancelled: stay quiet

        // Never log the document or its contents; it may contain sensitive health data.
        logger.error("Document analysis failed", {
          error: error instanceof Error ? error.name : "UnknownError",
        });

        toast({
          variant: "destructive",
          title: "Analysis failed",
          description: timedOut
            ? "The request timed out. Please check your connection and try again."
            : getErrorMessage(error),
        });
      } finally {
        if (timer !== undefined) window.clearTimeout(timer);

        if (isCurrent()) {
          activeRef.current = null;
          setStage("idle");
        }
      }
    },
    [toast]
  );

  const handleUploadClick = useCallback(() => {
    if (isBusy) return;
    if (!requireConsent()) return;

    fileInputRef.current?.click();
  }, [isBusy, requireConsent]);

  const handleFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];

      // Reset so choosing the same file again still fires a change event.
      event.target.value = "";

      if (!file) return;

      // Defense in depth: consent is also enforced here, not only when the button is clicked.
      if (!requireConsent()) return;

      void handleFile(file);
    },
    [handleFile, requireConsent]
  );

  const handleCancel = useCallback(() => {
    const active = activeRef.current;
    if (!active) return;

    activeRef.current = null; // from now on this request is ignored
    active.controller.abort();
    setStage("idle");

    toast({ title: "Analysis cancelled" });
  }, [toast]);

  /* ---------------- DRAG & DROP ---------------- */

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!isBusy) setIsDragging(true);
    },
    [isBusy]
  );

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    // ignore the flicker caused by moving over child elements
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);

      if (isBusy) return;

      const files = Array.from(event.dataTransfer.files);
      if (files.length === 0) return;

      if (files.length > 1) {
        toast({
          variant: "destructive",
          title: "One document at a time",
          description: "Please drop a single document.",
        });
        return;
      }

      if (!requireConsent()) return;

      void handleFile(files[0]);
    },
    [handleFile, isBusy, requireConsent, toast]
  );

  /* ---------------- EXPORT / CLEAR ---------------- */

  const handleExport = useCallback(() => {
    if (!analysisResult) {
      toast({
        variant: "destructive",
        title: "Nothing to export",
        description: "Analyze a document before exporting its results.",
      });
      return;
    }

    try {
      const blob = new Blob([JSON.stringify(analysisResult, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = `health-analysis-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      toast({
        title: "Export complete",
        description: "The analysis result has been exported as a JSON file.",
      });
    } catch (error: unknown) {
      logger.error("Health analysis export failed", {
        error: error instanceof Error ? error.name : "UnknownError",
      });

      toast({
        variant: "destructive",
        title: "Export failed",
        description: "The analysis result could not be exported.",
      });
    }
  }, [analysisResult, toast]);

  const handleClearAnalysis = useCallback(() => {
    if (isBusy) return;

    setAnalysisResult(null);
    toast({
      title: "Analysis cleared",
      description: "The current document analysis has been removed from this page.",
    });
  }, [isBusy, toast]);

  /* ---------------- DERIVED ---------------- */

  /** Announced by screen readers; toasts alone are easy to miss. */
  const statusMessage =
    stage === "reading"
      ? "Reading your document on this device."
      : stage === "analyzing"
        ? "Analyzing your document."
        : analysisResult
          ? "Analysis complete. Results are shown below."
          : "";

  /* ---------------- UI ---------------- */

  // Capture the selected record in a stable local for JSX and callback type narrowing.
  const printableRecord = printRecord;
  const printableCreatedAt = printableRecord?.createdAt?.toDate?.();

  return (
    <div className="space-y-6 sm:space-y-7">
      <p className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </p>

      <Alert className="border-primary/15 bg-primary/[0.035] shadow-sm [&>svg]:text-primary">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>How your health data is handled</AlertTitle>
        <AlertDescription>
          PDFs with selectable text are read on your device, and only the
          extracted text is sent to our server. Photos and scanned pages are
          compressed on your device and sent to our server for text recognition.
          Only the extracted lab values (not the file itself) are sent to our AI
          provider. The original document is not saved. If you explicitly select Save to history,
          only the structured lab values and summary are saved to your account. Results are
          informational and should be reviewed by a qualified healthcare
          professional.
        </AlertDescription>
      </Alert>

      <Card className="overflow-hidden border-border/80 shadow-sm">
        <CardHeader className="border-b border-border/60 bg-muted/15 pb-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
              <FileScan className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <CardTitle className="text-lg tracking-tight">
            Analyze Health Document
              </CardTitle>
              <CardDescription className="max-w-2xl leading-6">
                Upload a medical report, laboratory result, or supported health
                document for automated analysis.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          <input
            ref={fileInputRef}
            type="file"
            aria-label="Choose a document to analyze"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={isBusy}
            className="hidden"
          />

          <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 sm:p-4">
            <label className="flex cursor-pointer items-start gap-3 text-sm leading-6">
              <input
                ref={consentRef}
                type="checkbox"
                checked={consent}
                onChange={(event) => {
                  setConsent(event.target.checked);
                  if (event.target.checked) setConsentError(false);
                }}
                disabled={isBusy}
                aria-invalid={consentError || undefined}
                aria-describedby={consentError ? "analysis-consent-error" : undefined}
                className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--brand))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
              <span>
                I consent to my health document being processed to generate this
                analysis, as described above, and I understand I can clear the
                result at any time.
              </span>
            </label>

            {consentError ? (
              <p
                id="analysis-consent-error"
                role="alert"
                className="mt-2 text-sm font-medium text-red-700 dark:text-red-400"
              >
                Please tick the box above to give your consent before uploading.
              </p>
            ) : null}
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`group rounded-2xl border border-dashed p-6 text-center transition-colors duration-150 sm:p-8 ${
              isDragging
                ? "border-primary bg-primary/10"
                : "border-border bg-muted/15 hover:border-primary/45 hover:bg-primary/[0.025]"
            }`}
          >
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary transition-colors duration-150 group-hover:bg-primary/15">
              <FileText className="h-7 w-7" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold tracking-tight">Upload your document</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              Drag a file here, or choose one. Supported formats: PDF, JPG, PNG, and
              WebP. Large photos are compressed automatically.
            </p>

            <Button className="mt-5 min-h-11 px-5 shadow-sm" onClick={handleUploadClick} disabled={isBusy}>
              {isBusy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  {stage === "reading" ? "Reading on your device..." : "Analyzing..."}
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                  Upload Document
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isBusy && (
        <Card aria-busy="true" className="overflow-hidden border-primary/20 shadow-sm">
          <div aria-hidden="true" className="h-px w-full bg-primary/20" />
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>
                  {stage === "reading" ? "Preparing document" : "Analyzing document"}
                </CardTitle>
                <CardDescription>
                  {stage === "reading"
                    ? "Reading your file on this device."
                    : isSlow
                      ? "Still working. Scanned and photographed reports can take up to a minute."
                      : "Extracting values and generating the analysis."}
                </CardDescription>
              </div>

              <Button variant="outline" size="sm" onClick={handleCancel}>
                <X className="mr-2 h-4 w-4" aria-hidden="true" />
                Cancel
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="grid gap-2 sm:grid-cols-2" aria-label="Analysis stages">
              <li className={`rounded-lg border p-3 ${stage === "reading" ? "border-primary/30 bg-primary/[0.045]" : "border-success/20 bg-success/[0.045]"}`} aria-current={stage === "reading" ? "step" : undefined}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step 1</p>
                <p className="mt-1 text-sm font-semibold text-foreground">Prepare document</p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Read and optimize on this device</p>
              </li>
              <li className={`rounded-lg border p-3 ${stage === "analyzing" ? "border-primary/30 bg-primary/[0.045]" : "border-border/70 bg-muted/15"}`} aria-current={stage === "analyzing" ? "step" : undefined}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step 2</p>
                <p className="mt-1 text-sm font-semibold text-foreground">Analyze results</p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Extract values and prepare your report</p>
              </li>
            </ol>
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      )}

      {analysisResult && !isBusy && (
        <Card className="overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="border-b border-border/60 bg-muted/15">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg tracking-tight">Document Analysis</CardTitle>
                <CardDescription>
                  AI-generated analysis of the uploaded document.
                </CardDescription>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="min-h-10" onClick={handleExport}>
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  Export
                </Button>
                <Button variant="outline" size="sm" className="min-h-10" onClick={handleClearAnalysis}>
                  <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <DocumentAnalysisResults result={analysisResult} />
          </CardContent>
        </Card>
      )}

      
<Card className="border-border/80 shadow-sm">
  <CardHeader>
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
        <History className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1">
        <CardTitle className="text-base tracking-tight">Saved Lab History</CardTitle>
        <CardDescription>
          Your saved lab analyses update live and are associated with your signed-in account.
        </CardDescription>
      </div>
    </div>
  </CardHeader>
  <CardContent className="space-y-4">
    {historyLoading ? (
      <div className="space-y-3" aria-busy="true" aria-label="Loading saved lab history">
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
    ) : labHistory.length === 0 ? (
      <EmptyState
        icon={FileScan}
        title="No saved lab history yet"
        description="After analyzing a report, choose Save to History in the results to keep its summary and extracted values here."
      />
    ) : (
      <div className="space-y-4">
        {labHistory.map((record) => {
          const dateLabel = record.analysisDate
            ? new Date(record.analysisDate).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })
            : record.createdAt?.toDate
              ? record.createdAt.toDate().toLocaleDateString()
              : "Date unavailable";

          return (
            <article key={record.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h3 className="font-semibold tracking-tight">Lab analysis</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{dateLabel}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground/90">
                    {record.summary || "No summary was saved for this entry."}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-9"
                    onClick={() => setPrintRecord(record)}
                    aria-label={`Print lab history from ${dateLabel}`}
                  >
                    <Printer className="mr-2 h-4 w-4" aria-hidden="true" />
                    Print
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-9 text-destructive hover:text-destructive"
                    onClick={() => void handleDeleteHistory(record.id)}
                    aria-label={`Delete lab history from ${dateLabel}`}
                  >
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>
              {record.values.length ? (
                <div className="mt-4 overflow-x-auto rounded-lg border border-border/60">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead className="bg-muted/40 text-left">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">Test</th>
                        <th scope="col" className="px-3 py-2 font-medium">Result</th>
                        <th scope="col" className="px-3 py-2 font-medium">Reference range</th>
                        <th scope="col" className="px-3 py-2 font-medium">Flag</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.values.map((value, index) => (
                        <tr key={`${record.id}-${index}`} className="border-t border-border/60">
                          <td className="px-3 py-2 font-medium">{value.metric}</td>
                          <td className="px-3 py-2">{value.value}{value.unit ? ` ${value.unit}` : ""}</td>
                          <td className="px-3 py-2">{value.referenceRange || "—"}</td>
                          <td className="px-3 py-2">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                              value.flag === "high"
                                ? "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300"
                                : value.flag === "low"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                  : value.flag === "normal"
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                    : "bg-muted text-muted-foreground"
                            }`}>{value.flag}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">No structured lab values were saved with this entry.</p>
              )}
            </article>
          );
        })}
      </div>
    )}
  </CardContent>
</Card>

<Alert className="border-warning/25 bg-warning/[0.035] [&>svg]:text-warning">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Important</AlertTitle>
        <AlertDescription>
          Automated document analysis is for informational purposes only. It is
          not a medical diagnosis and should not replace advice from a
          qualified healthcare professional. Do not make treatment or
          medication decisions based solely on this analysis.
        </AlertDescription>
      </Alert>
      {printableRecord ? (
        <section className="hidden print:block print:p-6" aria-label="Printable lab history">
          <h1 className="mb-2 text-2xl font-bold">MyHealthApp — Lab History</h1>
          <p className="mb-4 text-sm">
            Analysis date: {printableRecord.analysisDate
              ? new Date(printableRecord.analysisDate).toLocaleDateString()
              : printableCreatedAt
                ? printableCreatedAt.toLocaleDateString()
                : "Date unavailable"}
          </p>
          <h2 className="mb-2 text-lg font-semibold">Summary</h2>
          <p className="mb-5 whitespace-pre-wrap">{printableRecord.summary || "No summary available."}</p>
          <h2 className="mb-2 text-lg font-semibold">Lab values</h2>
          {printableRecord.values.length ? (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border p-2 text-left">Test</th>
                  <th className="border p-2 text-left">Result</th>
                  <th className="border p-2 text-left">Reference range</th>
                  <th className="border p-2 text-left">Flag</th>
                </tr>
              </thead>
              <tbody>
                {printableRecord.values.map((value, index) => (
                  <tr key={`${printableRecord.id}-print-${index}`}>
                    <td className="border p-2">{value.metric}</td>
                    <td className="border p-2">{value.value}{value.unit ? ` ${value.unit}` : ""}</td>
                    <td className="border p-2">{value.referenceRange || "—"}</td>
                    <td className="border p-2 capitalize">{value.flag}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>No structured lab values saved.</p>
          )}
          <p className="mt-6 text-xs">Informational record only. This is not a medical diagnosis.</p>
        </section>
      ) : null}
    </div>
  );
}