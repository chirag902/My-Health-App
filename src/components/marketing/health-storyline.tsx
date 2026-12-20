"use client";

import { useId, useMemo, useState } from "react";
import {
  ArrowRight,
  Activity,
  BatteryLow,
  BookOpen,
  Check,
  FileChartColumn,
  MessageCircle,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

type Stage = "symptoms" | "report" | "journal" | "explanation";
type SymptomChoice = "fatigue" | "sleep" | "headache";
type ReportChoice = "hemoglobin" | "vitaminD" | "ldl";
type QuestionChoice = "overview" | "limits" | "doctor";

const SYMPTOMS: Record<SymptomChoice, { label: string; note: string }> = {
  fatigue: {
    label: "Feeling unusually tired",
    note: "I've been feeling unusually tired lately.",
  },
  sleep: {
    label: "Difficulty sleeping",
    note: "My sleep has been irregular this week.",
  },
  headache: {
    label: "Occasional headaches",
    note: "I've experienced occasional headaches.",
  },
};

const REPORTS: Record<
  ReportChoice,
  { label: string; value: string; range: string; note: string }
> = {
  hemoglobin: {
    label: "Hemoglobin",
    value: "13.8 g/dL",
    range: "13.0–17.0 g/dL",
    note: "This illustrative value is within the sample report's stated reference range.",
  },
  vitaminD: {
    label: "Vitamin D",
    value: "18 ng/mL",
    range: "30–100 ng/mL",
    note: "This illustrative value is below the sample report's stated reference range. It is not a diagnosis.",
  },
  ldl: {
    label: "LDL cholesterol",
    value: "142 mg/dL",
    range: "Below 100 mg/dL",
    note: "This illustrative value is above the sample report's stated reference range. Interpretation depends on clinical context.",
  },
};

const QUESTIONS: Record<QuestionChoice, { label: string; answer: string }> = {
  overview: {
    label: "Help me understand these entries",
    answer:
      "These entries show different parts of a person's health record: a symptom note, a laboratory measurement and a journal reflection. They can be reviewed together as context, but they do not establish a diagnosis or prove that one item caused another.",
  },
  limits: {
    label: "What can AI not conclude?",
    answer:
      "This information alone cannot confirm a medical condition, establish a cause, rule out an illness or replace an assessment by a qualified healthcare professional. A laboratory result must be interpreted using its own reference range and the person's clinical context.",
  },
  doctor: {
    label: "What could I discuss with a doctor?",
    answer:
      "You could discuss how long the symptom has been present, whether it is changing, relevant medical history and the laboratory report's reference ranges. A healthcare professional can decide whether further assessment is appropriate.",
  },
};

const STAGES: { id: Stage; label: string }[] = [
  { id: "symptoms", label: "Symptom" },
  { id: "report", label: "Lab report" },
  { id: "journal", label: "Journal" },
  { id: "explanation", label: "Explanation" },
];

export default function HealthStoryline() {
  const [stage, setStage] = useState<Stage>("symptoms");
  const [symptom, setSymptom] = useState<SymptomChoice>("fatigue");
  const [report, setReport] = useState<ReportChoice>("hemoglobin");
  const [journal, setJournal] = useState(
    "My sleep has been irregular this week, and I want to build a more consistent routine.",
  );
  const [question, setQuestion] = useState<QuestionChoice>("overview");
  const [journalEditing, setJournalEditing] = useState(false);
  const symptomGroupId = useId();
const reportGroupId = useId();
const questionGroupId = useId();

  const currentIndex = STAGES.findIndex((item) => item.id === stage);
  const selectedReport = REPORTS[report];
  const selectedQuestion = QUESTIONS[question];

  const stageDescription = useMemo(() => {
    switch (stage) {
      case "symptoms":
        return "Explore how a person might record something they have noticed.";
      case "report":
        return "Inspect a sample measurement and the range printed on its report.";
      case "journal":
        return "Edit a temporary reflection. It is not saved to an account.";
      case "explanation":
        return "Explore the kind of careful explanation that helps users understand information and its limits.";
    }
  }, [stage]);

  function resetDemo() {
    setStage("symptoms");
    setSymptom("fatigue");
    setReport("hemoglobin");
    setJournal(
      "My sleep has been irregular this week, and I want to build a more consistent routine.",
    );
    setQuestion("overview");
    setJournalEditing(false);
  }

  return (
    <section
      id="health-storyline"
      aria-labelledby="storyline-heading"
      className="scroll-mt-8 py-8 md:py-10"
    >
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-12 lg:px-10">
        <div className="max-w-xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
            Explore an interactive sample
          </div>
          <h2
            id="storyline-heading"
            className="font-headline text-3xl font-bold tracking-tight md:text-4xl"
          >
            Understand the signal. Own your next step.
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            Explore four connected parts of a sample health record — and see how each keeps its own context.
          </p>
        </div>

        <div
          id="storyline-demo"
          className="overflow-hidden rounded-2xl border bg-card shadow-card"
        >
          <div className="border-b px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  MyHealthApp · Sample workspace
                </p>
                <h3 className="mt-1 text-lg font-semibold">
                  Your health storyline
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand/5 px-2.5 py-1 text-xs font-medium text-brand">
  <span
    className="h-1.5 w-1.5 rounded-full bg-brand"
    aria-hidden="true"
  />
  Synthetic demo only
</span>
            </div>
            <p className="mt-2 flex items-center gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              Changes stay here and are never saved or sent to health services.
            </p>

            <ol
              aria-label="Health storyline stages"
              className="mt-4 grid grid-cols-4 gap-1.5"
            >
              {STAGES.map((item, index) => {
                const active = item.id === stage;
                const completed = index < currentIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setStage(item.id)}
                      aria-current={active ? "step" : undefined}
                      className={`flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-lg px-1 text-center text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:flex-row sm:text-xs ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : completed
                            ? "bg-brand/10 text-brand"
                            : "bg-muted text-muted-foreground hover:bg-muted/70"
                      }`}
                    >
                      {completed ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <span aria-hidden="true">{index + 1}.</span>
                      )}
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="min-h-[270px] p-4 sm:p-5">
            <p className="mb-3 text-xs leading-5 text-muted-foreground">
              {stageDescription}
            </p>

            {stage === "symptoms" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <MessageCircle
                    className="h-5 w-5 text-brand"
                    aria-hidden="true"
                  />
                  <h4 className="font-semibold">A symptom is recorded</h4>
                </div>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Choose a sample entry</legend>
                  <p id={`${symptomGroupId}-help`} className="text-xs text-muted-foreground">
                    Select one option. Use the arrow keys to move between choices.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {([
                      { value: "fatigue", icon: BatteryLow, hint: "Energy" },
                      { value: "sleep", icon: Moon, hint: "Rest" },
                      { value: "headache", icon: Activity, hint: "Discomfort" },
                    ] as const).map(({ value, icon: Icon, hint }) => {
                      const selected = symptom === value;
                      const inputId = `${symptomGroupId}-${value}`;
                      return (
                        <label key={value} htmlFor={inputId} className="block cursor-pointer">
                          <input
                            id={inputId}
                            className="peer sr-only"
                            type="radio"
                            name={`${symptomGroupId}-symptom`}
                            value={value}
                            checked={selected}
                            onChange={() => setSymptom(value)}
                            aria-describedby={`${symptomGroupId}-help`}
                          />
                          <span
                            className={`group relative flex min-h-[76px] items-center gap-3 rounded-xl border p-3 text-left transition-colors peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${
                              selected
                                ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                                : "border-border bg-background/60 hover:border-brand/50 hover:bg-muted/60"
                            }`}
                          >
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground"}`}>
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold leading-5">{SYMPTOMS[value].label}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
                            </span>
                            {selected ? <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" /> : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="rounded-xl bg-muted/60 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Example personal note
                  </p>
                  <p className="mt-2 text-sm leading-6" aria-live="polite" aria-atomic="true">
                    “{SYMPTOMS[symptom].note}”
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  This is a sample entry, not a request for medical advice.
                </p>
              </div>
            )}

            {stage === "report" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileChartColumn
                    className="h-5 w-5 text-brand"
                    aria-hidden="true"
                  />
                  <h4 className="font-semibold">A lab report is added</h4>
                </div>
               
<fieldset className="space-y-2">
  <legend className="text-sm font-medium">
    Explore a sample measurement
  </legend>

  <p
    id={`${reportGroupId}-help`}
    className="text-xs text-muted-foreground"
  >
    Select one measurement to inspect its sample value and reference range.
  </p>

  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
    {Object.entries(REPORTS).map(([value, item]) => {
      const choice = value as ReportChoice;
      const selected = report === choice;
      const inputId = `${reportGroupId}-${choice}`;

      return (
        <label
          key={choice}
          htmlFor={inputId}
          className="block cursor-pointer"
        >
          <input
            id={inputId}
            className="peer sr-only"
            type="radio"
            name={`${reportGroupId}-report`}
            value={choice}
            checked={selected}
            onChange={() => setReport(choice)}
            aria-describedby={`${reportGroupId}-help`}
          />

          <span
            className={`relative flex min-h-[104px] flex-col justify-between gap-3 rounded-xl border p-3 text-left transition-colors peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${
              selected
                ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                : "border-border bg-background/60 hover:border-brand/50 hover:bg-muted/60"
            }`}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold leading-5">
                {item.label}
              </span>

              {selected ? (
                <Check
                  className="h-4 w-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
              ) : null}
            </span>

            <span className="text-sm font-medium tabular-nums text-muted-foreground">
              {item.value}
            </span>
          </span>
        </label>
      );
    })}
  </div>
</fieldset>

                <div className="rounded-xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {selectedReport.label}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Sample report value
                      </p>
                    </div>
                    <p className="text-xl font-semibold tabular-nums">
                      {selectedReport.value}
                    </p>
                  </div>
                  <div className="mt-4 border-t pt-3">
                    <p className="text-xs text-muted-foreground">
                      Sample reference range
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {selectedReport.range}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {selectedReport.note}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Illustrative values only. They are not medical guidance or
                  validated reference ranges for an individual.
                </p>
              </div>
            )}

            {stage === "journal" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <BookOpen
                    className="h-5 w-5 text-brand"
                    aria-hidden="true"
                  />
                  <h4 className="font-semibold">Everyday context matters</h4>
                </div>
                <label
                  htmlFor="demo-journal"
                  className="block text-sm font-medium"
                >
                  Edit this temporary journal note
                </label>
                <textarea
                  id="demo-journal"
                  value={journal}
                  onChange={(event) => setJournal(event.target.value)}
                  maxLength={240}
                  rows={4}
                  className="w-full resize-y rounded-xl border bg-background p-3 text-sm leading-6 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span>Temporary demo text · Not saved</span>
                  <span>{journal.length}/240</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Your edits remain only in this browser interaction and reset
                  when you choose Reset demo.
                </p>
              </div>
            )}

            {stage === "explanation" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-5 w-5 text-brand"
                    aria-hidden="true"
                  />
                  <h4 className="font-semibold">An explanation with limits</h4>
                </div>
                
<fieldset className="space-y-2">
  <legend className="text-sm font-medium">
    What would you like to understand?
  </legend>

  <p
    id={`${questionGroupId}-help`}
    className="text-xs text-muted-foreground"
  >
    Choose a question to explore its sample explanation.
  </p>

  <div className="grid grid-cols-1 gap-2">
    {(
      [
        {
          value: "overview",
          hint: "See how the sample health entries fit together.",
        },
        {
          value: "limits",
          hint: "Understand what an AI explanation cannot establish.",
        },
        {
          value: "doctor",
          hint: "Explore useful topics for a healthcare conversation.",
        },
      ] as const
    ).map(({ value, hint }) => {
      const selected = question === value;
      const inputId = `${questionGroupId}-${value}`;

      return (
        <label
          key={value}
          htmlFor={inputId}
          className="block cursor-pointer"
        >
          <input
            id={inputId}
            className="peer sr-only"
            type="radio"
            name={`${questionGroupId}-question`}
            value={value}
            checked={selected}
            onChange={() => setQuestion(value)}
            aria-describedby={`${questionGroupId}-help`}
          />

          <span
            className={`relative flex min-h-[76px] items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${
              selected
                ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                : "border-border bg-background/60 hover:border-brand/50 hover:bg-muted/60"
            }`}
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-5">
                {QUESTIONS[value].label}
              </span>

              <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                {hint}
              </span>
            </span>

            {selected ? (
              <Check
                className="h-4 w-4 shrink-0 text-brand"
                aria-hidden="true"
              />
            ) : null}
          </span>
        </label>
      );
    })}
  </div>
</fieldset>

                <div className="rounded-xl bg-muted/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Sample explanation
                  </p>
                  <p className="mt-2 text-sm leading-6">{selectedQuestion.answer}</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  This is prewritten demonstration content, not a live AI
                  response and not a verified medical conclusion.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset demo
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setStage(STAGES[Math.max(0, currentIndex - 1)].id)
                }
                disabled={currentIndex === 0}
                className="min-h-11 rounded-lg border px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() =>
                  setStage(STAGES[Math.min(STAGES.length - 1, currentIndex + 1)].id)
                }
                disabled={currentIndex === STAGES.length - 1}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
