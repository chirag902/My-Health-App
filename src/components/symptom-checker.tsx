"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertTriangle,
  Bot,
  Loader2,
  MessageCircleQuestion,
  Phone,
  PlusCircle,
  Send,
  User,
  UserCog,
  Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getDiagnosisAction } from "@/app/actions";
import { cn } from "@/lib/utils";
import type { AiDiagnosisInput } from "@/lib/types";
import { auth } from "@/lib/firebase";
import DiagnosisResults from "./diagnosis-results";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { getIndiaDateKey } from "@/lib/date-utils";
import {
  detectCrisis,
  diagnosisToText,
  hasProfile,
  sanitizeProfile,
  getLocalHistory,
  addLocalHistoryEntry,
  historyToLines,
  hasHistoryConsent,
  setHistoryConsent,
  LOCALES,
  getSavedLocale,
  saveLocale,
  type Crisis,
  type DiagnosisData,
  type HealthProfile,
  type LocaleId,
} from "@/lib/diagnosis-ui";

/* ---------- types ---------- */

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  apiText?: string; // structured intake prefix, sent to API only, not shown
  intakeSummary?: string; // shown as a small caption on the user's bubble
  diagnosis?: DiagnosisData;
}

type ChatMode = "quick" | "detailed";

const PROFILE_KEY = "mha.healthProfile.v1"; // add to account-deletion cleanup
const MAX_HISTORY = 16;
const EXAMPLES = [
  "Headache for 3 days with light sensitivity",
  "Anxious and unable to sleep for a week",
  "Acidity and bloating after meals",
];

const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const isFollowUp = (d: unknown): d is { followUpQuestion: string } =>
  !!d &&
  typeof d === "object" &&
  typeof (d as Record<string, unknown>).followUpQuestion === "string" &&
  ((d as Record<string, string>).followUpQuestion as string).trim().length > 0;

const isDiagnosis = (d: unknown): d is { diagnosis: DiagnosisData } =>
  !!d &&
  typeof d === "object" &&
  typeof (d as Record<string, unknown>).diagnosis === "object" &&
  (d as Record<string, unknown>).diagnosis !== null;

/* ---------- structured intake ---------- */

function IntakeChips({ onApply, onSkip }: { onApply: (summary: string) => void; onSkip: () => void }) {
  const [onset, setOnset] = useState<string | null>(null);
  const [severity, setSeverity] = useState<string | null>(null);
  const [fever, setFever] = useState<string | null>(null);

  const group = (label: string, options: string[], value: string | null, set: (v: string | null) => void) => (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-xs font-semibold tracking-wide text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => set(value === o ? null : o)}
            aria-pressed={value === o}
            className={cn(
              "min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              value === o
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:border-primary/60 hover:text-foreground"
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );

  const apply = () => {
    const parts = [onset && `Onset: ${onset}`, severity && `Severity: ${severity}`, fever && `Fever: ${fever}`].filter(Boolean);
    onApply(parts.length ? `[${parts.join(" | ")}]` : "");
  };

  return (
    <section className="mb-3 space-y-4 rounded-2xl border border-border/80 bg-card p-4 text-left shadow-sm sm:p-5" aria-label="Optional symptom details">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">A little more context</p>
        <p className="text-xs leading-relaxed text-muted-foreground">Optional details can help make the first response more relevant. Skip anything you are unsure about.</p>
      </div>
      {group("When did it start?", ["Today", "2–3 days", "1+ week"], onset, setOnset)}
      {group("How severe?", ["Mild", "Moderate", "Severe"], severity, setSeverity)}
      {group("Fever?", ["Yes", "No", "Not sure"], fever, setFever)}
      <div className="flex flex-col-reverse gap-2 border-t border-border/70 pt-3 sm:flex-row sm:justify-end">
        <Button size="sm" variant="ghost" onClick={onSkip}>Skip for now</Button>
        <Button size="sm" onClick={apply}>Continue</Button>
      </div>
    </section>
  );
}

/* ---------- crisis banner ---------- */

function CrisisBanner({ type }: { type: Exclude<Crisis, null> }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>
        {type === "mental" ? "You are not alone. Please talk to someone now." : "This may be an emergency."}
      </AlertTitle>
      <AlertDescription className="space-y-1">
        <p>
          {type === "mental"
            ? "Call Tele-MANAS (free, 24x7) or go to the nearest hospital. If you are in immediate danger, call 112."
            : "Do not wait for a chat reply. Call 112 or go to the nearest emergency department."}
        </p>
        <div className="flex flex-wrap gap-3 font-semibold">
          <a href="tel:112" className="inline-flex items-center gap-1 underline">
            <Phone className="h-3.5 w-3.5" /> 112
          </a>
          {type === "mental" && (
            <a href="tel:14416" className="inline-flex items-center gap-1 underline">
              <Phone className="h-3.5 w-3.5" /> Tele-MANAS 14416
            </a>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}

/* ---------- profile panel ---------- */

function ProfilePanel({
  profile,
  onChange,
  onClear,
}: {
  profile: HealthProfile;
  onChange: (p: HealthProfile) => void;
  onClear: () => void;
}) {
  const set = (k: keyof HealthProfile, v: string | boolean) =>
    onChange(sanitizeProfile({ ...profile, [k]: v }));
  const field = "space-y-1 text-left text-xs font-medium";

  return (
    <section className="mx-auto mt-5 w-full max-w-2xl rounded-2xl border border-border/80 bg-card p-4 text-left shadow-sm sm:p-5" aria-label="Health profile">
      <div className="mb-4 space-y-1">
        <p className="text-sm font-semibold text-foreground">Your health profile</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Optional context for more relevant responses. Stored on this device and sent with your
          messages to our AI provider (Groq) when you use the companion.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>
          Age
          <Input inputMode="numeric" maxLength={3} value={profile.age ?? ""} onChange={(e) => set("age", e.target.value)} />
        </label>
        <label className={field}>
          Sex
          <select
            value={profile.sex ?? ""}
            onChange={(e) => set("sex", e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className={cn(field, "sm:col-span-2")}>
          Existing conditions (e.g. diabetes, thyroid, asthma)
          <Input value={profile.conditions ?? ""} onChange={(e) => set("conditions", e.target.value)} />
        </label>
        <label className={field}>
          Current medicines
          <Input value={profile.medications ?? ""} onChange={(e) => set("medications", e.target.value)} />
        </label>
        <label className={field}>
          Allergies
          <Input value={profile.allergies ?? ""} onChange={(e) => set("allergies", e.target.value)} />
        </label>
        {profile.sex !== "male" && (
          <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={!!profile.pregnant}
              onChange={(e) => set("pregnant", e.target.checked)}
            />
            Pregnant or breastfeeding
          </label>
        )}
      </div>
      {hasProfile(profile) && (
        <div className="mt-4 border-t border-border/70 pt-3">
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear my health profile
          </Button>
        </div>
      )}
    </section>
  );
}

/* ---------- component ---------- */

export default function SymptomChecker() {
  const [chatMode, setChatMode] = useState<ChatMode | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState<Crisis>(null);
  const [profile, setProfile] = useState<HealthProfile>({});
  const [showProfile, setShowProfile] = useState(false);
  const [pendingIntake, setPendingIntake] = useState("");
  const [intakeDone, setIntakeDone] = useState(false);
  const [historyOn, setHistoryOn] = useState(false);
  const [lang, setLang] = useState<LocaleId>("en-IN");

  const { toast } = useToast();
  const endRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  const online = useOnlineStatus();
const [slow, setSlow] = useState(false);

useEffect(() => {
  if (!isLoading) { setSlow(false); return; }
  const t = setTimeout(() => setSlow(true), 12_000);
  return () => clearTimeout(t);
}, [isLoading]);

  /* profile + preferences: load once */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) setProfile(sanitizeProfile(JSON.parse(raw)));
    } catch {
      /* corrupted or blocked storage */
    }
    setHistoryOn(hasHistoryConsent());
    setLang(getSavedLocale());
  }, []);

  const saveProfile = useCallback((p: HealthProfile) => {
    setProfile(p);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    } catch {
      /* ignore */
    }
  }, []);

  const clearProfile = useCallback(() => {
    setProfile({});
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  /* auto-scroll */
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, isLoading, error, crisis]);

  const startChat = useCallback((mode: ChatMode) => {
    const text =
      mode === "quick"
        ? "Quick mode: tell me what's bothering you and I'll give a fast, focused analysis."
        : "Detailed mode: describe your symptoms, when they started, and anything that makes them better or worse.";
    requestId.current++;
    setError(null);
    setCrisis(null);
    setInput("");
    setMessages([{ id: uid(), role: "assistant", text }]);
    setChatMode(mode);
    setPendingIntake("");
    setIntakeDone(false);
  }, []);

  const handleNewChat = useCallback(() => {
    requestId.current++; // invalidate any in-flight response
    setMessages([]);
    setInput("");
    setIsLoading(false);
    setChatMode(null);
    setError(null);
    setCrisis(null);
    setPendingIntake("");
    setIntakeDone(false);
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading || !chatMode) return;

    if (!online) {
      setError("You're offline. Reconnect, then press send again.");
      return;
    }

    const found = detectCrisis(text);
    if (found) setCrisis((prev) => (prev === "mental" ? prev : found));

    const previous = messages;
    const isFirstUserTurn = previous.filter((m) => m.role === "user").length === 0;
    const apiText = isFirstUserTurn && pendingIntake ? `${pendingIntake} ${text}` : undefined;
    const next: Message[] = [
      ...previous,
      { id: uid(), role: "user", text, apiText, intakeSummary: isFirstUserTurn ? pendingIntake || undefined : undefined },
    ];
    if (isFirstUserTurn) setPendingIntake("");
    const myId = ++requestId.current;

    setMessages(next);
    setInput("");
    setIsLoading(true);
    setError(null);

    const fail = (msg: string, title: string) => {
      if (myId !== requestId.current) return;
      setMessages(previous); // roll back failed turn
      setInput(text); // user keeps what they typed
      setError(msg);
      toast({ variant: "destructive", title, description: msg });
    };

    try {
      const payload: AiDiagnosisInput = {
        mode: chatMode,
        history: next.slice(-MAX_HISTORY).map((m) => ({ role: m.role, content: m.apiText ?? m.text })),
        locale: lang,
        ...(hasProfile(profile) ? { profile } : {}),
        ...(historyOn ? { recentHistory: historyToLines(getLocalHistory()) } : {}),
      };

      const currentUser = auth.currentUser;

if (!currentUser) {
  return fail(
    "Please sign in to use the AI diagnosis feature.",
    "Authentication required"
  );
}

const idToken = await currentUser.getIdToken();

const result = await getDiagnosisAction(
  payload,
  idToken
);

      if (myId !== requestId.current) return; // chat was reset meanwhile

      if (!result || result.success !== true) {
        return fail(result?.error || "The AI service could not process your request.", "AI Service Error");
      }

      const data: unknown = result.data;
      let reply: Message;

      if (isFollowUp(data)) {
        reply = { id: uid(), role: "assistant", text: data.followUpQuestion };
      } else if (isDiagnosis(data)) {
        reply = { id: uid(), role: "assistant", text: diagnosisToText(data.diagnosis), diagnosis: data.diagnosis };
        if (historyOn) {
          const topIssue =
            data.diagnosis.possibleConditions[0] ??
            data.diagnosis.relatedPhysicalIllnesses[0] ??
            data.diagnosis.mentalHealthConditions[0] ??
            "unspecified";
          addLocalHistoryEntry({ date: getIndiaDateKey(), urgency: data.diagnosis.urgency, topIssue });
        }
      } else {
        return fail("I received an unexpected response. Please try again.", "Unexpected response");
      }

      setMessages((m) => [...m, reply]);
    } catch (err) {
      console.error("Symptom checker error:", err);
      fail(
        err instanceof Error ? err.message : "Something went wrong contacting the AI service.",
        "Something went wrong"
      );
    } finally {
      if (myId === requestId.current) setIsLoading(false);
    }
  };

  /* ---------- views ---------- */

  const modeSelect = (
    <div className="mx-auto w-full max-w-3xl px-1 pb-6 pt-5 text-center sm:px-3 sm:pt-8">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/15 bg-primary/5 text-primary shadow-sm">
        <Bot className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">What would you like help with today?</p>
      <p className="mx-auto mb-7 mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">Share what you are experiencing. Start with a quick overview or take a little more time to explore the details.</p>

      <div className="mx-auto grid max-w-2xl gap-3 text-left md:grid-cols-2">
        {(
          [
            ["quick", Zap, "Quick Solutions", "Fast, focused analysis with minimal questions."],
            ["detailed", MessageCircleQuestion, "Detailed Symptoms", "A guided conversation that explores your symptoms in depth."],
          ] as const
        ).map(([mode, Icon, title, desc]) => (
          <button
            key={mode}
            type="button"
            onClick={() => startChat(mode)}
            className="group min-h-32 rounded-2xl border border-border/80 bg-card p-5 text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span className="flex items-center gap-3 font-semibold text-foreground">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              {title}
            </span>
            <span className="mt-3 block text-sm leading-relaxed text-muted-foreground">{desc}</span>
          </button>
        ))}
      </div>

      <div className="mx-auto mt-7 flex max-w-2xl flex-col items-center gap-3 rounded-2xl border border-border/70 bg-muted/30 p-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4 sm:gap-y-2 sm:p-3">
  <Button variant="ghost" size="sm" onClick={() => setShowProfile((v) => !v)} aria-expanded={showProfile}>
    <UserCog className="mr-2 h-4 w-4" />
    {hasProfile(profile) ? "Edit my health profile" : "Personalise with my health profile"}
  </Button>

  <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

  <Button
    variant="ghost"
    size="sm"
    onClick={() => {
      const v = !historyOn;
      setHistoryOn(v);
      setHistoryConsent(v);
    }}
  >
    {historyOn ? "Forget my recent check-ins" : "Remember my recent check-ins"}
  </Button>

  <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

  <div className="flex items-center gap-1.5">
    <span className="text-xs text-muted-foreground">Language:</span>
    {LOCALES.map((l) => (
      <button
        key={l.id}
        type="button"
        onClick={() => {
          setLang(l.id);
          saveLocale(l.id);
        }}
        aria-pressed={lang === l.id}
        className={cn(
          "min-h-8 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          lang === l.id
            ? "border-primary bg-primary/10 font-semibold text-primary"
            : "border-transparent text-muted-foreground hover:border-border hover:bg-background hover:text-foreground"
        )}
      >
        {l.label}
      </button>
          ))}
        </div>
      </div>
      {showProfile && <ProfilePanel profile={profile} onChange={saveProfile} onClear={clearProfile} />}
    </div>
  );

  const chat = (
    <div className="mx-auto w-full max-w-3xl space-y-5 sm:space-y-6" role="log" aria-live="polite" aria-relevant="additions">
      {messages.map((m) => (
        <div key={m.id}>
          {m.role === "user" && m.intakeSummary && (
            <p className="mb-1 pr-11 text-right text-[11px] text-muted-foreground">{m.intakeSummary}</p>
          )}
          <div className={cn("flex items-start gap-3", m.role === "user" ? "justify-end" : "justify-start")}>
            {m.role === "assistant" && (
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-primary/80">
                  <Bot className="h-5 w-5 text-primary-foreground" />
                </AvatarFallback>
              </Avatar>
            )}
            <div
              className={cn(
                "min-w-0 rounded-2xl px-4 py-3 shadow-sm",
                m.diagnosis ? "w-full max-w-full border border-border/70 bg-card sm:p-5" : "max-w-[88%] sm:max-w-[78%] md:max-w-[70%]",
                m.role === "user"
                  ? "rounded-br-md bg-primary text-primary-foreground"
                  : "rounded-bl-md border border-border/70 bg-muted/65 text-foreground"
              )}
            >
              {m.diagnosis ? (
                <DiagnosisResults diagnosis={m.diagnosis} mode={chatMode ?? "quick"} />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.text}</p>
              )}
            </div>
            {m.role === "user" && (
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback>
                  <User className="h-5 w-5" />
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      ))}

      {messages.length === 1 && !isLoading && (
        <div className="flex flex-wrap gap-2 pl-11">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setInput(ex)}
              className="min-h-9 rounded-full border border-border/80 bg-card px-3.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {ex}
            </button>
          ))}
        </div>
      )}

{isLoading && (
  <div className="flex items-start gap-3">
    <Avatar className="h-8 w-8">
      <AvatarFallback className="bg-primary/80">
        <Bot className="h-5 w-5 text-primary-foreground" />
      </AvatarFallback>
    </Avatar>
    <div className="flex items-center gap-2 rounded-2xl rounded-bl-none bg-muted p-3">
      <Loader2 className="h-4 w-4 animate-spin" />
      <p className="text-sm text-muted-foreground">
      {slow
  ? "Still working. This is taking longer than usual..."
  : "Analysing your symptoms..."}
      </p>
    </div>
  </div>
)}
<div ref={endRef} />
</div>
);
  return (
    <section className="mx-auto flex h-[calc(100dvh-7rem)] min-h-[27rem] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm md:h-[min(48rem,calc(100dvh-9rem))] md:min-h-[32rem]" aria-label="AI Companion">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/80 px-4 py-3 sm:px-5">
        <div className="min-w-0">
        <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold tracking-tight sm:text-lg">
          <Bot className="h-6 w-6 text-primary" />
          AI Companion
          {chatMode && (
            <span className="text-sm font-normal text-muted-foreground">
              ({chatMode === "quick" ? "Quick" : "Detailed"}
              {hasProfile(profile) ? ", personalised" : ""})
            </span>
          )}
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">A supportive space for general health guidance</p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0" onClick={handleNewChat} disabled={isLoading}>
          <PlusCircle className="mr-2 h-4 w-4" />
          New chat
        </Button>
      </div>

      {crisis && (
        <div className="border-b p-3">
          <CrisisBanner type={crisis} />
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1 px-3 py-4 sm:px-5 sm:py-5">{chatMode ? chat : modeSelect}</ScrollArea>

      {chatMode && (
        <div className="shrink-0 border-t border-border/80 bg-card px-3 py-3 sm:px-5 sm:py-4">
          {error && (
            <Alert variant="destructive" className="mb-3">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Unable to complete request</AlertTitle>
              <AlertDescription>{error} Your message is restored. Press send to retry.</AlertDescription>
            </Alert>
          )}
          {messages.length === 1 && !intakeDone && (
            <IntakeChips
              onApply={(s) => {
                setPendingIntake(s);
                setIntakeDone(true);
              }}
              onSkip={() => setIntakeDone(true)}
            />
          )}
          <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-3xl items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe your symptoms or answer the question..."
              className="h-11 min-w-0 flex-1 rounded-xl bg-background"
              disabled={isLoading}
              autoFocus
              maxLength={2000}
              aria-label="Your message"
            />
            <Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-xl" disabled={isLoading || !input.trim() || !online} aria-label="Send message">
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </Button>
          </form>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[10px] leading-relaxed text-muted-foreground sm:text-[11px]">
            General health information only. Not a substitute for professional medical advice,
            diagnosis, or treatment. In an emergency call 112.
          </p>
        </div>
      )}
    </section>
  );
}
