"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  BookOpen,
  ArrowUp,
  Check,
  Eye,
  Filter,
  Info,
  ListChecks,
  Loader2,
  MessageSquareQuote,
  Minus,
  RefreshCw,
  TestTube2,
  Save,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { getTestInsightAction } from "@/app/actions";
import { getIdToken } from "@/lib/auth-client";
import {
  testInsightOutputSchema,
  type TestInsightContent,
  type TestInsightSource,
} from "@/lib/test-insights";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  asText,
  filterPoints,
  normalizeKeyDataPoints,
  pluralize,
  summarizePoints,
  type FlagKind,
} from "@/lib/lab-results";
import type { AnalyzeDocumentOutput } from "@/lib/types";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useFirestore, useUser } from "@/firebase";
import { useToast } from "@/hooks/use-toast";

/* ============================================================
   STATUS CHIPS
   Status is always shown as text plus an icon, never by colour alone.
   Routine High/Low flags use a shared neutral treatment; urgent alerts remain separate.
   ============================================================ */

   const FLAG_STYLES: Record<
   FlagKind,
   { label: string; hint: string; className: string; Icon: LucideIcon }
 > = {
   high: {
     label: "High",
     hint: "above the reference range",
     className: "border border-border bg-muted/70 text-foreground",
     Icon: ArrowUp,
   },
   low: {
     label: "Low",
     hint: "below the reference range",
     className: "border border-border bg-muted/70 text-foreground",
     Icon: ArrowDown,
   },
   normal: {
     label: "Normal",
     hint: "within the reference range",
     className: "bg-success/15 text-success dark:bg-success/20 dark:text-success",
     Icon: Check,
   },
   unknown: {
     label: "Not compared",
     hint: "no reference range was available to compare with",
     className: "bg-muted text-foreground",
     Icon: Minus,
   },
 };

function FlagBadge({ kind }: { kind: FlagKind }) {
  const { label, hint, className, Icon } = FLAG_STYLES[kind];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
      <span className="sr-only"> ({hint})</span>
    </span>
  );
}

function VerifyBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      title="This value was hard to read. Compare it with your original report."
    >
      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
      Check
      <span className="sr-only"> (hard to read: compare this value with your original report)</span>
    </span>
  );
}

/* ============================================================
   HELPERS
   ============================================================ */

const MAX_SUMMARY_LENGTH = 5_000;

function cleanSummary(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_SUMMARY_LENGTH) : "";
}

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.map(asText).filter(Boolean);
}

function formatRetryWait(seconds: number, language: InsightLanguage = "en"): string {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  if (safeSeconds < 60) {
    return `${safeSeconds} ${language === "hi" ? "सेकंड" : "seconds"}`;
  }
  const minutes = Math.ceil(safeSeconds / 60);
  if (language === "hi") return `${minutes} मिनट`;
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

/* ============================================================
   COMPONENT
   ============================================================ */

type InsightLanguage = "en" | "hi" | "hinglish";
type InsightResult = {
  content: TestInsightContent;
  sources: TestInsightSource[];
  cached: boolean;
  /** True for the built-in general guidance shown while the detailed explanation is unavailable. */
  fallback?: boolean;
};

const INSIGHT_LANGUAGES: { value: InsightLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "hinglish", label: "Hinglish" },
];

const INSIGHT_COPY: Record<InsightLanguage, {
  understand: string; education: string; measure: string; role: string; why: string;
  reasons: string; symptoms: string; discuss: string; urgent: string; sources: string;
  cached: string; disclaimer: string; loading: string;
  open: string; close: string; load: string; error: string;
  retrying: string; fallbackTitle: string; fallbackBody: string; keepTrying: string;
  getDetailed: string; upgrading: string; upgraded: string; waitMore: string; offline: string;
}> = {
  en: {
    understand: "Understand this test",
    education: "Educational information for a result flagged",
    measure: "What does this test measure?",
    role: "What does it do in the body?",
    why: "Why does it matter?",
    reasons: "Possible reasons for a",
    symptoms: "Possible symptoms",
    discuss: "What can you discuss with your doctor?",
    urgent: "When to seek help",
    sources: "Medical sources",
    cached: "A recently verified explanation is being shown from cache.",
    disclaimer:
      "This is general educational information, not a diagnosis or personal treatment plan. A result outside the reference range does not automatically mean a serious illness. A doctor should interpret it alongside your report, symptoms, health history and other tests.",
    loading: "Retrieving trusted medical information...",
    open: "Learn",
    close: "Close",
    load: "Show explanation",
    error: "Unable to load this information. Check your internet connection and try again.",
    retrying: "Taking longer than usual. Retrying automatically (attempt {n} of {total})…",
    fallbackTitle: "Showing general guidance for now",
    fallbackBody:
      "The detailed, source-verified explanation for {metric} couldn't be loaded. What you see below is general guidance, not specific to this test.",
    keepTrying: "We'll try once more in the background and update this panel automatically.",
    getDetailed: "Get detailed explanation",
    upgrading: "Trying again…",
    upgraded: "The detailed explanation has loaded.",
    waitMore:
      "To protect the service, the detailed explanation can be requested again in about {wait}.",
    offline: "You appear to be offline. Reconnect to load the detailed explanation.",
  },
  hi: {
    understand: "इस जाँच को समझें", education: "यह शैक्षिक जानकारी इस",
    measure: "यह जाँच क्या मापती है?", role: "शरीर में इसका क्या काम है?",
    why: "यह क्यों महत्वपूर्ण है?", reasons: "इस",
    symptoms: "संभावित लक्षण", discuss: "डॉक्टर से किन बातों पर चर्चा करें?",
    urgent: "कब चिकित्सा सहायता लें", sources: "चिकित्सकीय स्रोत",
    cached: "हाल ही में सत्यापित जानकारी कैश से दिखाई जा रही है।",
    disclaimer: "यह सामान्य शैक्षिक जानकारी है, निदान या व्यक्तिगत उपचार योजना नहीं। संदर्भ सीमा से बाहर परिणाम का मतलब अपने-आप कोई गंभीर बीमारी नहीं होता। डॉक्टर को इसे आपकी रिपोर्ट, लक्षणों, स्वास्थ्य इतिहास और अन्य जाँचों के साथ समझना चाहिए।",
    loading: "विश्वसनीय चिकित्सकीय जानकारी प्राप्त की जा रही है…",
    open: "जानें", close: "बंद करें", load: "जानकारी दिखाएँ",
    error: "यह जानकारी लोड नहीं हो सकी। अपना इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें।",
    retrying: "सामान्य से अधिक समय लग रहा है। अपने-आप फिर कोशिश की जा रही है (प्रयास {n}/{total})…",
    fallbackTitle: "फ़िलहाल सामान्य जानकारी दिखाई जा रही है",
    fallbackBody:
      "{metric} की विस्तृत, स्रोत-सत्यापित व्याख्या लोड नहीं हो सकी। नीचे दी गई जानकारी सामान्य है, इस जाँच के लिए विशेष नहीं।",
    keepTrying: "हम पृष्ठभूमि में एक बार फिर कोशिश करेंगे और यह पैनल अपने-आप अपडेट हो जाएगा।",
    getDetailed: "विस्तृत जानकारी लें",
    upgrading: "फिर कोशिश हो रही है…",
    upgraded: "विस्तृत जानकारी लोड हो गई है।",
    waitMore:
      "सेवा को सुरक्षित रखने के लिए विस्तृत जानकारी लगभग {wait} बाद फिर माँगी जा सकती है।",
    offline: "आप ऑफ़लाइन लग रहे हैं। विस्तृत जानकारी लोड करने के लिए फिर से कनेक्ट करें।",
  },
  hinglish: {
    understand: "Is test ko samjhein", education: "Yeh educational information is",
    measure: "Yeh test kya measure karta hai?", role: "Body mein iska kya role hai?",
    why: "Yeh important kyun hai?", reasons: "Is",
    symptoms: "Possible symptoms", discuss: "Doctor se kin baaton par discuss karein?",
    urgent: "Medical help kab leni chahiye?", sources: "Medical sources",
    cached: "Recently verified explanation cache se dikhaya ja raha hai.",
    disclaimer: "Yeh general educational information hai, diagnosis ya personal treatment plan nahi. Reference range se bahar result ka matlab automatically serious condition nahi hota. Doctor ko ise aapki report, symptoms, history aur doosre tests ke saath interpret karna chahiye.",
    loading: "Trusted medical information retrieve ho rahi hai…",
    open: "Samjhein", close: "Band karein", load: "Explanation dekhein",
    error: "Explanation load nahi ho paayi. Internet connection check karke dobara try karein.",
    retrying: "Normal se zyada time lag raha hai. Automatically dobara try ho raha hai (attempt {n}/{total})…",
    fallbackTitle: "Abhi general guidance dikhayi ja rahi hai",
    fallbackBody:
      "{metric} ki detailed, source-verified explanation load nahi ho payi. Neeche di gayi jaankari general hai, is test ke liye specific nahi.",
    keepTrying: "Hum background mein ek baar aur try karenge aur yeh panel automatically update ho jayega.",
    getDetailed: "Detailed explanation lein",
    upgrading: "Dobara try ho raha hai…",
    upgraded: "Detailed explanation load ho gayi hai.",
    waitMore:
      "Service ko safe rakhne ke liye detailed explanation lagbhag {wait} baad dobara maangi ja sakti hai.",
    offline: "Aap offline lag rahe hain. Detailed explanation load karne ke liye internet reconnect karein.",
  },
};

/* ============================================================
   RELIABLE INSIGHT LOADING
   The detailed explanation comes from a live research + AI pipeline that can
   fail for reasons the user cannot fix (provider hiccup, timeout, rate limit).
   So the panel never ends in an empty "try again" dead end. It:
     1. answers instantly from a per-session cache when it can,
     2. retries a transient failure once (bounded, with a short backoff),
     3. otherwise shows safe general guidance and lets the user request a
        fresh detailed attempt after any server-provided cooldown.
   Every server call spends one of the user's hourly insight requests. This
   implementation permits only one automatic retry, never retries rate limits,
   and never schedules hidden background requests.
   ============================================================ */

const INSIGHT_AUTO_ATTEMPTS = 2;
const INSIGHT_RETRY_DELAYS_MS = [1_500];
const INSIGHT_RETRYABLE_CODES: ReadonlySet<string> = new Set([
  "unavailable",
  "timeout",
  "invalid_response",
]);

const INSIGHT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const INSIGHT_CACHE_MAX_ENTRIES = 50;
const INSIGHT_STORAGE_PREFIX = "mha:test-insight:v1:";

type InsightAttempt =
  | { ok: true; data: InsightResult }
  | { ok: false; error: string; code: string | null; retryAfterSeconds: number | null };
type InsightFailure = Extract<InsightAttempt, { ok: false }>;
type StoredInsight = { expiresAt: number; content: TestInsightContent; sources: TestInsightSource[] };

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => String(values[name] ?? ""));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeInsightKey(
  metric: string,
  direction: "high" | "low",
  language: InsightLanguage
): string {
  return `${metric.replace(/\s+/g, " ").trim().toLowerCase()}|${direction}|${language}`;
}

function isSafeSource(value: unknown): value is TestInsightSource {
  if (!value || typeof value !== "object") return false;
  const { title, url } = value as Record<string, unknown>;
  if (typeof title !== "string" || title.trim().length === 0 || title.length > 160 || typeof url !== "string") return false;

  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();
    const approvedDomains = [
      "medlineplus.gov",
      "nhs.uk",
      "who.int",
      "testing.com",
      "labtestsonline.org.uk",
      "mohfw.gov.in",
      "icmr.gov.in",
    ];

    return parsed.protocol === "https:" &&
      parsed.username === "" &&
      parsed.password === "" &&
      (parsed.port === "" || parsed.port === "443") &&
      approvedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

/* Educational text only, keyed by test name + direction + language. No report
   values and no user identifiers are stored, and sessionStorage is cleared when
   the tab closes, so nothing about a person's tests lingers on a shared device. */
const memoryInsightCache = new Map<string, StoredInsight>();

function readCachedInsight(key: string, now = Date.now()): InsightResult | null {
  const inMemory = memoryInsightCache.get(key);

  if (inMemory) {
    const parsedContent = testInsightOutputSchema.safeParse(inMemory.content);
    if (
      inMemory.expiresAt > now &&
      parsedContent.success &&
      inMemory.sources.length > 0 &&
      inMemory.sources.every(isSafeSource)
    ) {
      return { content: parsedContent.data, sources: inMemory.sources, cached: true };
    }
    memoryInsightCache.delete(key);
  }

  try {
    const raw = window.sessionStorage.getItem(INSIGHT_STORAGE_PREFIX + key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredInsight> | null;
    const content = testInsightOutputSchema.safeParse(parsed?.content);
    const sources = parsed?.sources;

    if (
      !parsed ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= now ||
      !content.success ||
      !Array.isArray(sources) ||
      sources.length === 0 ||
      sources.length > 5 ||
      !sources.every(isSafeSource)
    ) {
      window.sessionStorage.removeItem(INSIGHT_STORAGE_PREFIX + key);
      return null;
    }

    memoryInsightCache.set(key, { expiresAt: parsed.expiresAt, content: content.data, sources });
    return { content: content.data, sources, cached: true };
  } catch {
    return null; // storage unavailable or corrupt: behave as a cache miss
  }
}

function pruneSessionInsightCache(now = Date.now()): void {
  try {
    const storage = window.sessionStorage;
    const keys: string[] = [];

    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(INSIGHT_STORAGE_PREFIX)) keys.push(key);
    }

    const validEntries: Array<{ key: string; expiresAt: number }> = [];
    for (const key of keys) {
      try {
        const parsed = JSON.parse(storage.getItem(key) ?? "null") as Partial<StoredInsight> | null;
        if (!parsed || typeof parsed.expiresAt !== "number" || parsed.expiresAt <= now) {
          storage.removeItem(key);
        } else {
          validEntries.push({ key, expiresAt: parsed.expiresAt });
        }
      } catch {
        storage.removeItem(key);
      }
    }

    validEntries.sort((a, b) => a.expiresAt - b.expiresAt);
    while (validEntries.length >= INSIGHT_CACHE_MAX_ENTRIES) {
      const oldest = validEntries.shift();
      if (oldest) storage.removeItem(oldest.key);
    }
  } catch {
    // Storage may be disabled; the in-memory cache remains available.
  }
}

function writeCachedInsight(key: string, data: InsightResult, now = Date.now()): void {
  if (data.fallback) return;

  const entry: StoredInsight = {
    expiresAt: now + INSIGHT_CACHE_TTL_MS,
    content: data.content,
    sources: data.sources,
  };

  if (memoryInsightCache.size >= INSIGHT_CACHE_MAX_ENTRIES) {
    const oldest = memoryInsightCache.keys().next().value;
    if (oldest !== undefined) memoryInsightCache.delete(oldest);
  }
  memoryInsightCache.set(key, entry);

  try {
    pruneSessionInsightCache(now);
    window.sessionStorage.setItem(INSIGHT_STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {
    /* private mode or quota: the in-memory copy still works */
  }
}

/* One network call per test + direction + language at a time. Tapping around or
   switching language back and forth must not spend extra hourly requests. */
const inFlightInsights = new Map<string, Promise<InsightAttempt>>();

function requestInsightOnce(
  key: string,
  metric: string,
  direction: "high" | "low",
  language: InsightLanguage
): Promise<InsightAttempt> {
  const existing = inFlightInsights.get(key);
  if (existing) return existing;

  const pending: Promise<InsightAttempt> = (async (): Promise<InsightAttempt> => {
    try {
      const token = await getIdToken();
      const response = await getTestInsightAction({ metric, direction, language }, token);

      if (response.success) {
        const parsedContent = testInsightOutputSchema.safeParse(response.data.content);
        const sources = response.data.sources;
        if (
          !parsedContent.success ||
          !Array.isArray(sources) ||
          sources.length === 0 ||
          !sources.every(isSafeSource)
        ) {
          return {
            ok: false,
            error: INSIGHT_COPY[language].error,
            code: "invalid_response",
            retryAfterSeconds: null,
          };
        }

        return {
          ok: true,
          data: {
            content: parsedContent.data,
            sources: sources.slice(0, 5),
            cached: response.data.cached === true,
          },
        };
      }

      return {
        ok: false,
        error: response.error,
        code: response.code ?? null,
        retryAfterSeconds: response.retryAfterSeconds ?? null,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "UserFacingError") {
        return { ok: false, error: error.message, code: "unauthorized", retryAfterSeconds: null };
      }

      return {
        ok: false,
        error: INSIGHT_COPY[language].error,
        code: "unavailable",
        retryAfterSeconds: null,
      };
    }
  })().finally(() => {
    if (inFlightInsights.get(key) === pending) inFlightInsights.delete(key);
  });

  inFlightInsights.set(key, pending);
  return pending;
}

/** Delay before the next automatic attempt, or null to stop and show the general guidance. */
function nextRetryDelayMs(
  failure: InsightFailure,
  attempt: number,
  maxAttempts: number
): number | null {
  if (attempt >= maxAttempts) return null;

  if (failure.code && INSIGHT_RETRYABLE_CODES.has(failure.code)) {
    return (
      INSIGHT_RETRY_DELAYS_MS[attempt - 1] ??
      INSIGHT_RETRY_DELAYS_MS[INSIGHT_RETRY_DELAYS_MS.length - 1]
    );
  }

  return null; // unauthorized, invalid input, not configured, too large: retrying cannot help
}

/* ------------------------------------------------------------
   General guidance shown when the detailed explanation is unavailable.
   Deliberately test-agnostic: it never claims what a specific test means,
   so it cannot be wrong for any metric. It mirrors the safety rules of the
   server prompt (no diagnosis, no treatment, conservative urgent advice).
   ------------------------------------------------------------ */
function buildFallbackInsight(
  rawMetric: string,
  direction: "high" | "low",
  language: InsightLanguage
): InsightResult {
  const metric = rawMetric.replace(/\s+/g, " ").trim().slice(0, 80) || "This test";
  const high = direction === "high";

  const content: TestInsightContent =
    language === "hi"
      ? {
          testName: metric,
          whatItMeasures: `${metric} आपकी लैब रिपोर्ट के मापों में से एक है। लैब टेस्ट रक्त या मूत्र जैसे नमूने में किसी खास पदार्थ या कार्य को जाँचते हैं, और लैब परिणाम की तुलना आपकी रिपोर्ट में छपी संदर्भ सीमा से करती है।`,
          roleInBody: `${metric} शरीर में क्या भूमिका निभाता है, इसकी विस्तृत और स्रोत-सत्यापित जानकारी अभी लोड नहीं हो सकी। आपके डॉक्टर या जिस लैब ने जाँच की है, वे आपकी जाँच के लिए इसे समझा सकते हैं।`,
          whyItMatters: `आपकी रिपोर्ट में यह परिणाम संदर्भ सीमा से ${high ? "ऊपर" : "नीचे"} दिखाया गया है। यह निदान नहीं है, बल्कि डॉक्टर से चर्चा करने का संकेत है। संदर्भ सीमा से बाहर कई परिणाम हानिरहित निकलते हैं, और इसका अर्थ आपकी उम्र, लिंग, लक्षणों, दवाओं, स्वास्थ्य इतिहास और अन्य जाँचों पर निर्भर करता है।`,
          possibleReasons: [
            "रोज़मर्रा का सामान्य उतार-चढ़ाव, या नमूना लेने का तरीका, जैसे खाली पेट होना, पानी की मात्रा, दिन का समय या हाल की बीमारी।",
            "दवाएँ, सप्लीमेंट, खान-पान या शारीरिक गतिविधि, जो कुछ परिणामों को प्रभावित कर सकती हैं।",
            "कोई स्वास्थ्य स्थिति, जिसे डॉक्टर आपके लक्षणों, इतिहास और संबंधित जाँचों से परख सकते हैं।",
            "अलग-अलग लैब और उनकी विधियों में अंतर; कभी-कभी जाँच दोबारा कराने से स्थिति स्पष्ट हो जाती है।",
          ],
          possibleSymptoms: [],
          whatToDiscuss: [
            "क्या मेरी उम्र, स्वास्थ्य इतिहास और लक्षणों को देखते हुए यह परिणाम महत्वपूर्ण है?",
            "क्या जाँच दोबारा करानी चाहिए, या संबंधित जाँचें ज़रूरी हैं?",
            "क्या मेरी दवाएँ, सप्लीमेंट या आदतें इस परिणाम को प्रभावित कर सकती हैं?",
            "आगे कौन-सा फॉलो-अप, यदि कोई हो, योजना में रखना चाहिए?",
          ],
          urgentWarning:
            "तेज़, अचानक या तेज़ी से बिगड़ते लक्षण हों, जैसे सीने में दर्द, साँस लेने में तकलीफ़, भ्रम, बेहोशी या बहुत अधिक कमज़ोरी, तो तुरंत चिकित्सा सहायता लें। केवल रिपोर्ट में चिह्नित परिणाम अपने-आप में आपात स्थिति नहीं है।",
        }
      : language === "hinglish"
        ? {
            testName: metric,
            whatItMeasures: `${metric} aapki lab report ke measurements mein se ek hai. Lab tests blood ya urine jaise sample mein kisi khaas substance ya function ko check karte hain, aur lab result ko report par chhapi reference range se compare karti hai.`,
            roleInBody: `${metric} body mein kya role nibhata hai, iski detailed aur source-verified jaankari abhi load nahi ho payi. Aapke doctor ya jis lab ne test kiya hai, woh aapke test ke liye ise samjha sakte hain.`,
            whyItMatters: `Aapki report mein yeh result reference range se ${high ? "upar" : "neeche"} mark hua hai. Yeh diagnosis nahi hai, balki doctor se baat karne ka ek signal hai. Range se bahar bahut se results harmless nikalte hain, aur matlab aapki age, sex, symptoms, medicines, health history aur doosre tests par depend karta hai.`,
            possibleReasons: [
              "Roz ka normal utaar-chadhaav, ya sample lene ka tareeka, jaise fasting, hydration, din ka time ya haal ki bimari.",
              "Medicines, supplements, khaan-paan ya physical activity, jo kuch results ko affect kar sakti hain.",
              "Koi health condition, jise doctor aapke symptoms, history aur related tests se check kar sakte hain.",
              "Alag-alag labs aur unke methods mein farq; kabhi-kabhi test dobara karwane se baat saaf ho jaati hai.",
            ],
            possibleSymptoms: [],
            whatToDiscuss: [
              "Kya meri age, health history aur symptoms ko dekhte hue yeh result important hai?",
              "Kya test dobara karwana chahiye, ya related tests ki zaroorat hai?",
              "Kya meri medicines, supplements ya aadatein is result ko affect kar sakti hain?",
              "Aage kaunsa follow-up, agar koi ho, plan karna chahiye?",
            ],
            urgentWarning:
              "Agar tez, achanak ya tezi se badhte symptoms hon, jaise seene mein dard, saans lene mein takleef, confusion, behoshi ya bahut zyada kamzori, to turant medical help lein. Sirf report mein flag hua result apne aap mein emergency nahi hai.",
          }
        : {
            testName: metric,
            whatItMeasures: `${metric} is one of the measurements in your lab report. Lab tests look at a specific substance or function in a sample such as blood or urine, and your lab compares the result with a reference range printed on your report.`,
            roleInBody: `The detailed, source-verified explanation of what ${metric} does in the body could not be loaded right now. Your doctor or the laboratory that ran the test can explain this for your exact test.`,
            whyItMatters: `Your report marks this result as ${high ? "above" : "below"} the reference range. That is a prompt to review it with a doctor, not a diagnosis. Many results outside the range turn out to be harmless, and what it means depends on your age, sex, symptoms, medicines, health history and other tests.`,
            possibleReasons: [
              "Normal day-to-day variation, or how the sample was taken, such as fasting, hydration, time of day or a recent illness.",
              "Medicines, supplements, diet or physical activity that can affect some results.",
              "A health condition that a doctor can check by looking at your symptoms, history and related tests.",
              "Differences between laboratories and their methods; repeating the test sometimes settles the question.",
            ],
            possibleSymptoms: [],
            whatToDiscuss: [
              "Is this result significant for me, given my age, health history and symptoms?",
              "Should the test be repeated, or are related tests needed?",
              "Could my medicines, supplements or habits be affecting this result?",
              "What follow-up, if any, should I plan?",
            ],
            urgentWarning:
              "Seek urgent medical care for severe, sudden or rapidly worsening symptoms, such as chest pain, trouble breathing, confusion, fainting or severe weakness. A flagged result on its own is not an emergency.",
          };

  return { content, sources: [], cached: false, fallback: true };
}

/* Compact language control for Test Insights. Each option is a native button:
   Tab navigates between options and Enter/Space selects. The focus ring belongs
   only to the focused button; the group itself has no focus-within ring. */
function InsightLanguageSwitch({
  value,
  onChange,
  idPrefix,
  disabled = false,
}: {
  value: InsightLanguage;
  onChange: (language: InsightLanguage) => void;
  idPrefix: string;
  disabled?: boolean;
}) {
  const labelId = `${idPrefix}-language-label`;

  return (
    <div className="flex shrink-0 items-center gap-2.5 self-start">
      <span id={labelId} className="text-xs font-medium text-muted-foreground">
        {value === "hi" ? "भाषा" : "Language"}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="inline-flex items-center gap-0.5 rounded-full border border-border bg-muted/50 p-0.5"
      >
        {INSIGHT_LANGUAGES.map((language) => {
          const selected = language.value === value;
          return (
            <button
              key={language.value}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              lang={language.value === "hi" ? "hi" : "en"}
              onClick={() => {
                if (!selected) onChange(language.value);
              }}
              className={`min-h-10 rounded-full px-3.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background sm:min-h-9 ${
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/80 hover:text-foreground"
              }`}
            >
              {language.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface DocumentAnalysisResultsProps {
  result: AnalyzeDocumentOutput;
}

export default function DocumentAnalysisResults({ result }: DocumentAnalysisResultsProps) {
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [selectedMetricId, setSelectedMetricId] = useState<string | null>(null);
  const [insightLanguage, setInsightLanguage] = useState<InsightLanguage>("en");
  const [insight, setInsight] = useState<InsightResult | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);
  const [insightErrorCode, setInsightErrorCode] = useState<string | null>(null);
  const [insightNotice, setInsightNotice] = useState<string | null>(null);
  const [insightUpgrading, setInsightUpgrading] = useState(false);
  const [insightAnnouncement, setInsightAnnouncement] = useState("");
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [closingMetricId, setClosingMetricId] = useState<string | null>(null);

  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [savingHistory, setSavingHistory] = useState(false);
  const insightRequestRef = useRef(0);
  const rateLimitedUntilRef = useRef(0);
  const insightPanelId = useId();

  const summaryText = cleanSummary(result?.summary);
  const recommendations = useMemo(() => cleanList(result?.recommendations), [result?.recommendations]);

  const points = useMemo(() => normalizeKeyDataPoints(result?.keyDataPoints), [result?.keyDataPoints]);
  const stats = useMemo(() => summarizePoints(points), [points]);

  const handleSaveToHistory = async () => {
    if (!db || !user) {
      toast({
        variant: "destructive",
        title: "Sign in required",
        description: "Please sign in before saving lab history.",
      });
      return;
    }

    if (points.length === 0) {
      toast({
        variant: "destructive",
        title: "No lab values to save",
        description: "This analysis does not contain any usable lab values.",
      });
      return;
    }

    if (savingHistory) return;

    setSavingHistory(true);

    try {
      const values = points.slice(0, 100).map((point) => ({
        metric: point.metric.slice(0, 200),
        value: point.value.slice(0, 200),
        unit: point.unit?.slice(0, 200) ?? null,
        referenceRange: point.referenceRange?.slice(0, 200) ?? null,
        flag: point.flag,
      }));

      await addDoc(collection(db, "users", user.uid, "labHistory"), {
        analysisDate: new Date().toISOString().slice(0, 10),
        summary: summaryText.slice(0, 2000),
        values,
        createdAt: serverTimestamp(),
        userId: user.uid,
      });

      toast({
        title: "Saved to history",
        description: "The structured lab values and summary have been saved.",
      });
    } catch (error) {
      console.error("Failed to save lab history", error);

      toast({
        variant: "destructive",
        title: "Could not save history",
        description: "Please try again. Your original document was not saved.",
      });
    } finally {
      setSavingHistory(false);
    }
  };

  const visiblePoints = useMemo(() => filterPoints(points, flaggedOnly), [points, flaggedOnly]);

  const canFilter = stats.flagged > 0 && stats.flagged < stats.total;
  const selectedPoint =
    points.find((point) => point.id === selectedMetricId) ??
    points.find((point) => point.id === closingMetricId) ??
    null;
  const isClosingInsight = closingMetricId !== null;
  const insightCopy = INSIGHT_COPY[insightLanguage];

  /* Stop any in-flight or scheduled work when the component goes away. */
  useEffect(() => {
    const requestCounter = insightRequestRef;
    return () => {
      requestCounter.current += 1;
    };
  }, []);

  /* Keep the Retry-After countdown synchronized with the actual deadline.
     A short interval avoids a stale disabled button when timers/rendering are
     delayed, while the ref remains the source of truth for the deadline. */
     const isCooldownActive = cooldownLeft > 0;

     useEffect(() => {
       if (!isCooldownActive) return;
   
       const id = window.setInterval(() => {
         const remaining = Math.max(
           0,
           Math.ceil((rateLimitedUntilRef.current - Date.now()) / 1000)
         );
   
         setCooldownLeft(remaining);
   
         if (remaining === 0) {
           window.clearInterval(id);
         }
       }, 250);
   
       return () => window.clearInterval(id);
     }, [isCooldownActive]);

  async function loadInsight(
    point: (typeof points)[number],
    language: InsightLanguage = insightLanguage,
    options: { background?: boolean } = {}
  ) {
    if (point.flag !== "high" && point.flag !== "low") return;

    const direction: "high" | "low" = point.flag;
    const background = options.background === true;
    const copy = INSIGHT_COPY[language];
    const key = makeInsightKey(point.metric, direction, language);

    const requestId = ++insightRequestRef.current;
    setClosingMetricId(null);
    setSelectedMetricId(point.id);
    setInsightError(null);
    setInsightErrorCode(null);
    setInsightNotice(null);

    // 1. Already loaded in this browser session: show it instantly, no server call.
    const remembered = readCachedInsight(key);

    if (remembered) {
      setInsight(remembered);
      setInsightLoading(false);
      setInsightUpgrading(false);
      setInsightAnnouncement(background ? copy.upgraded : "");
      return;
    }

    if (background) {
      // Keep the general guidance on screen while we try for the detailed version.
      setInsightUpgrading(true);
    } else {
      setInsight(null);
      setInsightAnnouncement("");
      setInsightUpgrading(false);
      setInsightLoading(true);
    }

    const maxAttempts = background ? 1 : INSIGHT_AUTO_ATTEMPTS;
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    const cooldownSeconds = Math.ceil((rateLimitedUntilRef.current - Date.now()) / 1000);

    let failure: InsightFailure | null = null;

    if (offline) {
      failure = { ok: false, error: copy.offline, code: "offline", retryAfterSeconds: null };
    } else if (cooldownSeconds > 0) {
      // Still inside a rate-limit window we already know about: don't spend another request.
      failure = { ok: false, error: "", code: "rate_limited", retryAfterSeconds: cooldownSeconds };
    } else {
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const outcome = await requestInsightOnce(key, point.metric, direction, language);

        if (requestId !== insightRequestRef.current) return;

        if (outcome.ok) {
          writeCachedInsight(key, outcome.data);
          setInsight(outcome.data);
          setInsightLoading(false);
          setInsightUpgrading(false);
          setInsightNotice(null);
          setInsightAnnouncement(background ? copy.upgraded : "");
          return;
        }

        failure = outcome;

        const delayMs = nextRetryDelayMs(outcome, attempt, maxAttempts);
        if (delayMs === null) break;

        setInsightNotice(fill(copy.retrying, { n: attempt + 1, total: maxAttempts }));
        await sleep(delayMs);

        if (requestId !== insightRequestRef.current) return;
      }
    }

    if (requestId !== insightRequestRef.current) return;

    // 2. Every attempt failed: never leave the user with an empty panel. Show
    //    clearly labelled general guidance; further requests require user action.
    const finalFailure: InsightFailure = failure ?? {
      ok: false,
      error: copy.error,
      code: "unavailable",
      retryAfterSeconds: null,
    };

    if (finalFailure.code === "rate_limited") {
      const seconds = Math.max(1, Math.ceil(finalFailure.retryAfterSeconds ?? 60));
      rateLimitedUntilRef.current = Date.now() + seconds * 1_000;
      setCooldownLeft(seconds);
    }

    setInsight(buildFallbackInsight(point.metric, direction, language));
    setInsightError(finalFailure.error);
    setInsightErrorCode(finalFailure.code);
    setInsightNotice(null);
    setInsightLoading(false);
    setInsightUpgrading(false);
    setInsightAnnouncement(copy.fallbackTitle);

  }

  function toggleInsight(point: (typeof points)[number]) {
    if (selectedMetricId === point.id) {
      insightRequestRef.current += 1;
        setInsightLoading(false);
      setInsightUpgrading(false);
      setClosingMetricId(point.id);
      setSelectedMetricId(null);
      return;
    }
    void loadInsight(point);
  }

  const handleLanguageChange = (language: InsightLanguage) => {
    if (!selectedPoint || insightLoading || insightUpgrading || cooldownLeft > 0) return;

    setInsightLanguage(language);
    void loadInsight(selectedPoint, language);
  };

  return (
    <div className="space-y-5 text-sm">
     
      {/* ---------------- SUMMARY ---------------- */}
      <Card className="relative overflow-hidden border-primary/15 bg-primary/[0.035] shadow-sm">
        <CardHeader className="border-b border-primary/10 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <CardTitle role="heading" aria-level={3} className="flex items-center gap-2 text-base tracking-tight">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MessageSquareQuote className="h-4 w-4" aria-hidden="true" />
              </span>
              AI Summary
            </CardTitle>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-10 shrink-0"
              disabled={savingHistory || points.length === 0}
              onClick={() => void handleSaveToHistory()}
              aria-label="Save structured lab values and summary to history"
            >
              {savingHistory ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="mr-2 h-4 w-4" aria-hidden="true" />
              )}
              {savingHistory ? "Saving…" : "Save to History"}
            </Button>
          </div>
          <CardDescription className="text-foreground/75">
            Generated by AI from the values below. It can make mistakes.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <p className="whitespace-pre-line break-words text-sm leading-7 text-foreground">
            {summaryText || "No summary was generated for this document."}
          </p>
        </CardContent>
      </Card>

      {/* ---------------- VALUES ---------------- */}
      {points.length > 0 ? (
        <Card className="overflow-hidden border-border/80 shadow-sm">
          <CardHeader className="border-b border-border/60 bg-muted/10 pb-4">
            <CardTitle role="heading" aria-level={3} className="flex items-center gap-2 text-base tracking-tight">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <TestTube2 className="h-4 w-4" aria-hidden="true" />
              </span>
              Key Data Points
            </CardTitle>
            <CardDescription className="text-foreground/75">
              Values extracted from your document, compared with the reference range printed on it.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="grid flex-1 grid-cols-1 gap-2 min-[420px]:grid-cols-3">
      <div className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Extracted</p>
        <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{pluralize(stats.total, "value")} extracted</p>
      </div>
      {stats.high > 0 ? (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Above range</p>
          <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{stats.high} above range</p>
        </div>
      ) : null}
      {stats.low > 0 ? (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Below range</p>
          <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{stats.low} below range</p>
        </div>
      ) : null}
    </div>
              {canFilter ? (
                <Button
                  variant={flaggedOnly ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={flaggedOnly}
                  onClick={() => setFlaggedOnly((current) => !current)}
                >
                  <Filter className="mr-2 h-4 w-4" aria-hidden="true" />
                  Outside range only ({stats.flagged})
                </Button>
              ) : null}
            </div>

            <p className="sr-only" role="status">
              Showing {visiblePoints.length} of {stats.total} values
            </p>

            <div className="space-y-3 sm:hidden" role="list" aria-label="Laboratory results">
              {visiblePoints.map((point) => (
                <article key={point.id} role="listitem" className="rounded-xl border border-border/80 bg-card p-4 shadow-[0_1px_2px_hsl(var(--foreground)/0.04)] transition-colors hover:border-primary/25">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="break-words text-sm font-semibold text-foreground">{point.metric}</h4>
                      <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                        {point.value}{point.unit ? <span className="ml-1 text-sm font-normal text-muted-foreground">{point.unit}</span> : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <FlagBadge kind={point.flag} />
                      {point.needsVerification ? <VerifyBadge /> : null}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-border/70 pt-3">
                    <p className="min-w-0 text-xs text-muted-foreground">
                      <span className="block font-medium text-foreground/80">Reference range</span>
                      {point.referenceRange ?? "Not stated on the report"}
                    </p>
                    {point.flag === "high" || point.flag === "low" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-10 shrink-0"
                        aria-expanded={selectedMetricId === point.id}
                        aria-controls={selectedMetricId === point.id || closingMetricId === point.id ? insightPanelId : undefined}
                        onClick={() => toggleInsight(point)}
                      >
                        <BookOpen className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {selectedMetricId === point.id ? insightCopy.close : insightCopy.open}
                      </Button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-border/70 sm:block">
              <Table className="min-w-[34rem]">
                <caption className="sr-only">
                  Laboratory values extracted from your document, with units, reference ranges and status
                </caption>

                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Metric</TableHead>
                    <TableHead scope="col">Result</TableHead>
                    <TableHead scope="col">Reference range</TableHead>
                    <TableHead scope="col">Status</TableHead>
                    <TableHead scope="col">Learn</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {visiblePoints.map((point) => (
                    <TableRow key={point.id}>
                      <TableCell className="font-medium">{point.metric}</TableCell>

                      <TableCell>
                        <span className={point.flag === "high" || point.flag === "low" ? "font-semibold" : undefined}>
                          {point.value}
                        </span>
                        {point.unit ? <span className="ml-1 text-foreground/75">{point.unit}</span> : null}
                      </TableCell>

                      <TableCell className="text-foreground/75">
                        {point.referenceRange ?? (
                          <>
                            <span aria-hidden="true">&mdash;</span>
                            <span className="sr-only">Not stated on the report</span>
                          </>
                        )}
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <FlagBadge kind={point.flag} />
                          {point.needsVerification ? <VerifyBadge /> : null}
                        </div>
                      </TableCell>

                      <TableCell>
                        {point.flag === "high" || point.flag === "low" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-expanded={selectedMetricId === point.id}
                            aria-controls={selectedMetricId === point.id || closingMetricId === point.id ? insightPanelId : undefined}
                            className="min-h-10"
                            onClick={() => toggleInsight(point)}
                          >
                            <BookOpen className="mr-1.5 h-4 w-4" aria-hidden="true" />
                            {selectedMetricId === point.id ? insightCopy.close : insightCopy.open}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {selectedPoint ? (
              <section
                id={insightPanelId}
                tabIndex={-1}
                className={`relative isolate overflow-hidden rounded-xl border border-border/80 bg-card shadow-md shadow-black/5 ${
                  isClosingInsight
                    ? "animate-[test-insight-out_160ms_ease-in_forwards]"
                    : "animate-[test-insight-in_200ms_ease-out]"
                }`}
                aria-labelledby={`${insightPanelId}-title`}
                aria-busy={insightLoading}
                aria-hidden={isClosingInsight}
                onAnimationEnd={(event) => {
                  if (event.target !== event.currentTarget || !isClosingInsight) return;
                  setClosingMetricId(null);
                  setInsight(null);
                  setInsightError(null);
                  setInsightErrorCode(null);
                  setInsightNotice(null);
                  setInsightUpgrading(false);
                  setInsightAnnouncement("");
                }}
              >
                <div aria-hidden="true" className="h-1 w-full bg-primary/70" />

                <div className="space-y-5 p-4 sm:p-5 lg:p-6">
                  <p className="sr-only" role="status" aria-live="polite">
                    {insightAnnouncement}
                  </p>

                  <div className="flex flex-col gap-4 border-b border-border/70 pb-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {insightCopy.open}
                      </div>
                      <h4 id={`${insightPanelId}-title`} className="break-words text-base font-semibold leading-snug tracking-tight text-card-foreground sm:text-lg">
                        {insightCopy.understand}: {selectedPoint.metric}
                      </h4>
                      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {insightCopy.education}{" "}
                        {insightLanguage === "hi"
                          ? selectedPoint.flag === "high" ? "उच्च परिणाम" : "कम परिणाम"
                          : insightLanguage === "hinglish"
                            ? selectedPoint.flag === "high" ? "high result" : "low result"
                            : selectedPoint.flag === "high" ? "high result" : "low result"}
                        .{" "}
                        {insightLanguage === "hi"
                          ? "यह निदान नहीं है।"
                          : insightLanguage === "hinglish"
                            ? "Yeh diagnosis nahi hai."
                            : "It is not a diagnosis."}
                      </p>
                    </div>

                    <InsightLanguageSwitch
                      value={insightLanguage}
                      onChange={handleLanguageChange}
                      idPrefix={insightPanelId}
                      disabled={insightLoading || insightUpgrading || cooldownLeft > 0}
                    />
                  </div>

                  {!insight && !insightLoading && !insightError ? (
                    <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4">
                      <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
                        {insightCopy.load}
                      </p>
                      <Button type="button" onClick={() => void loadInsight(selectedPoint)}>
                        <BookOpen className="mr-2 h-4 w-4" aria-hidden="true" />
                        {insightCopy.load}
                      </Button>
                    </div>
                  ) : null}

                  {insightLoading ? (
                    <div className="space-y-4" aria-busy="true" aria-live="polite">
                      <div className="flex items-center gap-3 rounded-lg border border-primary/15 bg-primary/5 p-4" role="status">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">{insightCopy.loading}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {insightNotice ?? "Checking approved medical references and preparing the explanation."}
                          </p>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2" aria-hidden="true">
                        {[0, 1, 2].map((item) => (
                          <div key={item} className={`space-y-3 rounded-lg border border-border/70 bg-background/60 p-4 ${item === 2 ? "sm:col-span-2" : ""}`}>
                            <div className="h-3 w-2/5 animate-pulse rounded bg-muted" />
                            <div className="h-2.5 w-full animate-pulse rounded bg-muted" />
                            <div className="h-2.5 w-11/12 animate-pulse rounded bg-muted" />
                            <div className="h-2.5 w-3/4 animate-pulse rounded bg-muted" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {insight ? (
                    <div className="space-y-3.5">
                      {insight.fallback ? (
                        <div className="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-4">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-warning/10 text-foreground" aria-hidden="true">
                              <Info className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-semibold text-foreground">{insightCopy.fallbackTitle}</p>
                              <p className="text-sm leading-relaxed text-muted-foreground">
                                {fill(insightCopy.fallbackBody, { metric: selectedPoint.metric })}
                              </p>
                              {insightErrorCode === "unauthorized" && insightError ? (
                                <p className="text-sm leading-relaxed text-muted-foreground">{insightError}</p>
                              ) : null}
                              {insightErrorCode === "offline" ? (
                                <p className="text-xs leading-relaxed text-muted-foreground">{insightCopy.offline}</p>
                              ) : null}
                              {cooldownLeft > 0 ? (
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                  {fill(insightCopy.waitMore, { wait: formatRetryWait(cooldownLeft, insightLanguage) })}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="min-h-10"
                            disabled={insightUpgrading || cooldownLeft > 0}
                            onClick={() => void loadInsight(selectedPoint, insightLanguage, { background: true })}
                          >
                            {insightUpgrading ? (
                              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
                            )}
                            {insightUpgrading ? insightCopy.upgrading : insightCopy.getDetailed}
                          </Button>
                        </div>
                      ) : null}

                      {!insight.fallback ? (
                      <>
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="rounded-lg border border-border/80 bg-background/70 p-4">
                          <h5 className="mb-2 text-sm font-semibold leading-snug text-foreground">{insightCopy.measure}</h5>
                          <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{insight.content.whatItMeasures}</p>
                        </div>
                        <div className="rounded-lg border border-border/80 bg-background/70 p-4">
                          <h5 className="mb-2 text-sm font-semibold leading-snug text-foreground">{insightCopy.role}</h5>
                          <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{insight.content.roleInBody}</p>
                        </div>
                        <div className="rounded-lg border border-border/80 bg-background/70 p-4 lg:col-span-2">
                          <h5 className="mb-2 text-sm font-semibold leading-snug text-foreground">{insightCopy.why}</h5>
                          <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{insight.content.whyItMatters}</p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-border/80 bg-muted/20 p-4">
                        <h5 className="mb-3 text-sm font-semibold leading-snug text-foreground">
                          {insightCopy.reasons}{" "}
                          {insightLanguage === "hi"
                            ? selectedPoint.flag === "high" ? "उच्च परिणाम" : "कम परिणाम"
                            : insightLanguage === "hinglish"
                              ? selectedPoint.flag === "high" ? "high result" : "low result"
                              : selectedPoint.flag === "high" ? "high result" : "low result"}
                        </h5>
                        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-primary">
                          {insight.content.possibleReasons.map((item, index) => <li key={index}>{item}</li>)}
                        </ul>
                      </div>

                      {insight.content.possibleSymptoms.length > 0 ? (
                        <div className="rounded-lg border border-border/80 bg-background/70 p-4">
                          <h5 className="mb-3 text-sm font-semibold leading-snug text-foreground">{insightCopy.symptoms}</h5>
                          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-primary">
                            {insight.content.possibleSymptoms.map((item, index) => <li key={index}>{item}</li>)}
                          </ul>
                        </div>
                      ) : null}

                      <div className="rounded-lg border border-border/80 bg-background/70 p-4">
                        <h5 className="mb-3 text-sm font-semibold leading-snug text-foreground">{insightCopy.discuss}</h5>
                        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-primary">
                          {insight.content.whatToDiscuss.map((item, index) => <li key={index}>{item}</li>)}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-warning/30 bg-warning/5 p-4">
                        <h5 className="mb-2 flex items-center gap-2 text-sm font-semibold leading-snug text-foreground">
                          {insightCopy.urgent}
                        </h5>
                        <p className="text-sm leading-6 text-muted-foreground">{insight.content.urgentWarning}</p>
                      </div>

                      {insight.sources.length > 0 ? (
                        <div className="rounded-lg border border-border/80 bg-background/50 p-4">
                          <h5 className="mb-3 text-sm font-semibold text-foreground">{insightCopy.sources}</h5>
                          <ul className="space-y-2 text-sm">
                            {insight.sources.map((source) => (
                              <li key={source.url} className="flex items-start gap-2">
                                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                                <a href={source.url} target="_blank" rel="noopener noreferrer" className="break-words text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:decoration-primary">
                                  {source.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                          {insight.cached ? (
                            <p className="mt-3 border-t border-border/70 pt-3 text-xs leading-relaxed text-muted-foreground">
                              {insightCopy.cached}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      <p className="rounded-lg bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                        {insightCopy.disclaimer}
                      </p>
                      </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            <p className="text-xs text-foreground/75">
              Status compares each value with the reference range printed on your report. It is not a
              diagnosis.
              {stats.toVerify > 0
                ? " Values marked \u201CCheck\u201D were hard to read, so compare them with your original document."
                : ""}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle role="heading" aria-level={3} className="flex items-center gap-2 text-base tracking-tight">
              <TestTube2 className="h-5 w-5 text-brand" aria-hidden="true" />
              Key Data Points
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="font-medium">No laboratory values could be read from this document.</p>
            <p className="text-foreground/75">
              Try a clearer photo, or a PDF downloaded directly from the laboratory instead of a scan.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ---------------- RECOMMENDATIONS ---------------- */}
      {recommendations.length > 0 ? (
        <Card className="border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle role="heading" aria-level={3} className="flex items-center gap-2 text-base tracking-tight">
              <ListChecks className="h-5 w-5 text-brand" aria-hidden="true" />
              Recommendations
            </CardTitle>
            <CardDescription className="text-foreground/75">
              General suggestions based on the analysis. This is not medical advice.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-foreground/80">
              {recommendations.map((recommendation, index) => (
                <li key={`${index}-${recommendation.slice(0, 24)}`}>{recommendation}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}