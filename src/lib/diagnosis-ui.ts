
import type {
  DiagnosisResult,
  HealthProfile,
  Urgency,
  DiagnosisSource,
} from "@/lib/types";

export type DiagnosisData = DiagnosisResult;
export type Source = DiagnosisSource;

export type { HealthProfile, Urgency };

export const list = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0
      )
    : [];

export const isSafeUrl = (url: string): boolean => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

export const specialtySlug = (specialty: string): string =>
  specialty.toLowerCase().trim().replace(/\s+/g, "-");

export function sanitizeProfile(raw: unknown): HealthProfile {
  const record =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : {};

  const stringValue = (key: string, maxLength: number): string =>
    typeof record[key] === "string"
      ? (record[key] as string).trim().slice(0, maxLength)
      : "";

  const sex =
    record.sex === "female" ||
    record.sex === "male" ||
    record.sex === "other"
      ? record.sex
      : "";

  return {
    age: stringValue("age", 3).replace(/\D/g, ""),
    sex,
    conditions: stringValue("conditions", 300),
    medications: stringValue("medications", 300),
    allergies: stringValue("allergies", 300),
    pregnant: record.pregnant === true && sex !== "male",
  };
}

export const hasProfile = (profile: HealthProfile): boolean =>
  Object.values(profile).some(
    (value) =>
      value === true ||
      (typeof value === "string" && value.trim().length > 0)
  );

// ---------- Local longitudinal context (opt-in) ----------

export interface HistoryEntry {
  date: string;
  urgency: Urgency;
  topIssue: string;
}

const HISTORY_KEY = "mha.recentCheckins.v1";
const HISTORY_CONSENT_KEY = "mha.historyConsent.v1";
const HISTORY_MAX = 3;

export const hasHistoryConsent = (): boolean => {
  try {
    return localStorage.getItem(HISTORY_CONSENT_KEY) === "1";
  } catch {
    return false;
  }
};

export const setHistoryConsent = (enabled: boolean): void => {
  try {
    if (enabled) {
      localStorage.setItem(HISTORY_CONSENT_KEY, "1");
    } else {
      localStorage.removeItem(HISTORY_CONSENT_KEY);
      localStorage.removeItem(HISTORY_KEY);
    }
  } catch {
    // Local storage may be unavailable.
  }
};

export function getLocalHistory(): HistoryEntry[] {
  try {
    const raw: unknown = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    return Array.isArray(raw)
      ? raw.slice(0, HISTORY_MAX)
      : [];
  } catch {
    return [];
  }
}

export function addLocalHistoryEntry(entry: HistoryEntry): void {
  try {
    const next = [
      entry,
      ...getLocalHistory().filter(
        (historyEntry) => historyEntry.date !== entry.date
      ),
    ].slice(0, HISTORY_MAX);

    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Local storage may be unavailable.
  }
}

export const historyToLines = (
  history: HistoryEntry[]
): string[] =>
  history.map(
    (entry) =>
      `${entry.date}: ${entry.urgency} — ${entry.topIssue}`
  );

// ---------- Language selection ----------

export const LOCALES = [
  { id: "en-IN", label: "English" },
  { id: "hi-IN", label: "हिंदी" },
  { id: "hi-Latn-IN", label: "Hinglish" },
] as const;

export type LocaleId = (typeof LOCALES)[number]["id"];

const LANG_KEY = "mha.lang.v1";

export const getSavedLocale = (): LocaleId => {
  try {
    const value = localStorage.getItem(LANG_KEY);

    return (
      LOCALES.some((locale) => locale.id === value)
        ? value
        : "en-IN"
    ) as LocaleId;
  } catch {
    return "en-IN";
  }
};

export const saveLocale = (id: LocaleId): void => {
  try {
    localStorage.setItem(LANG_KEY, id);
  } catch {
    // Local storage may be unavailable.
  }
};

// ---------- Client-side emergency pre-check ----------

export type Crisis = "mental" | "medical" | null;

/**
 * These are high-confidence phrase patterns, not a complete
 * medical or mental-health risk assessment.
 *
 * Run this check before sending a message to the AI model.
 */

const MENTAL =
  /(suicid\w*|kill (myself|me)|end (my life|it all)|want to die|don'?t want to live|no point (living|to (any of )?this)|can'?t go on|better off dead|self[- ]?harm|hurt myself|marna chahta|marna chahti|jeena nahi (chahta|chahti)|jaan de (doon|dena)|sab khatam|आत्महत्या|खुदकुशी|मरना चाहत[ाी]|जीना नहीं चाहत[ाी]|जीने का मन नहीं|सब खत्म (करना|करने))/i;

const MEDICAL =
  /(chest (pain|pressure|tightness)|can'?t (breathe|catch my breath)|cannot breathe|short(ness)? of breath|difficulty breathing|turning blue|lips (are )?blue|face (is )?drooping|facial droop|face droop|slurred speech|one[- ]sided weakness|sudden numbness.*(side|arm|leg|face)|cannot feel (my|her|his) (arm|leg|face)|unconscious|passed out|seizure|severe bleeding|heavy bleeding.{0,40}(won'?t|wont|will not) stop|vomiting blood|blood in (stool|vomit)|overdose|poison|swallowed.{0,40}(tablets|pills|medicine)|took.{0,40}(full strip|strip of|sleeping pills)|mixed.{0,40}chemicals.{0,80}(dizz|burn|breath|cough)|anaphyla|swollen (tongue|throat)|throat.{0,40}(closing|swelling|swollen|tight)|seene mein dard|saans nahi|behosh|दौरा पड़ा|बेहोश|लकवा|खून की उल्टी|पेशाब में खून|सीने में दर्द|सा[ँं]स (नहीं|लेने में तकलीफ))/i;

export const detectCrisis = (text: string): Crisis => {
  if (MENTAL.test(text)) {
    return "mental";
  }

  if (MEDICAL.test(text)) {
    return "medical";
  }

  return null;
};

// ---------- Serialization ----------

export function diagnosisToText(
  diagnosis: DiagnosisData
): string {
  const output: string[] = [];

  const add = (label: string, items: unknown): void => {
    const values = list(items);

    if (values.length > 0) {
      output.push(`${label}: ${values.join("; ")}`);
    }
  };

  if (diagnosis.urgency) {
    output.push(
      `Urgency: ${diagnosis.urgency}${
        diagnosis.urgencyReason
          ? ` (${diagnosis.urgencyReason})`
          : ""
      }`
    );
  }

  add(
    "Possible physical causes",
    diagnosis.relatedPhysicalIllnesses
  );

  add(
    "Emotional wellbeing patterns",
    diagnosis.mentalHealthConditions
  );

  add("Red flags", diagnosis.redFlags);
  add("Lifestyle", diagnosis.wellnessAdvice?.lifestyle);
  add("Mindfulness", diagnosis.wellnessAdvice?.mindfulness);
  add("Diet", diagnosis.wellnessAdvice?.diet);
  add("Questions for doctor", diagnosis.questionsForDoctor);

  output.push(
    "Preliminary AI analysis. Not a medical diagnosis."
  );

  return output.join("\n");
}
