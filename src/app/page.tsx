
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookText,
  FileScan,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";

import Footer from "@/components/layout/footer";
import HealthStoryline from "@/components/marketing/health-storyline";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};


interface Feature {
  icon: LucideIcon;
  badge?: string;
  title: string;
  description: string;
  differentiator?: {
    title: string;
    description: string;
  };
  content?: "lab-preview";
}

const FEATURES: readonly Feature[] = [
  {
    icon: Stethoscope,
    title: "Understand symptoms",
    description:
      "Your symptoms deserve more than a search result with AI-assisted insights, personalized wellness plans, and informed next steps.",
    differentiator: {
      title: "Clarity. Genuine insight. More than possibilities.",
      description:
        "Realize why symptoms may matter—not just what they might mean.",
    },
  },
  {
    icon: FileScan,
    title: "Make sense of lab reports",
    description:
      "Review extracted values beside the reference ranges printed on your report.",
    content: "lab-preview",
  },
  {
    icon: BookText,
    title: "Build everyday context",
    description:
      "Bring journal reflections, habits and daily motivation into the same health routine.",
  },
  {
    icon: Users,
    title: "Explore doctor discovery",
    description:
      "Browse the sample doctor directory by specialty and consider who to speak with next.",
    badge: "Demo data",
  },
];

const LAB_PREVIEW_ROWS = [
  {
    name: "Hemoglobin",
    value: "13.8 g/dL",
    range: "13.0–17.0",
    status: "Normal" as const,
  },
  {
    name: "LDL Cholesterol",
    value: "142 mg/dL",
    range: "< 100",
    status: "High" as const,
  },
  {
    name: "Vitamin D",
    value: "18 ng/mL",
    range: "30–100",
    status: "Low" as const,
  },
];

const STATUS_STYLES: Record<string, string> = {
  Normal: "text-muted-foreground",
  High: "font-semibold text-destructive",
  Low: "font-semibold text-info",
};

function LabPreviewTable() {
  return (
    <div className="mt-5 overflow-hidden rounded-xl border bg-background/50">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
            <th className="px-3 py-2.5 text-left font-medium">Value</th>
            <th className="px-3 py-2.5 text-left font-medium">Result</th>
            <th className="hidden px-3 py-2.5 text-left font-medium sm:table-cell">
              Range
            </th>
            <th className="px-3 py-2.5 text-right font-medium">Status</th>
          </tr>
        </thead>

        <tbody>
          {LAB_PREVIEW_ROWS.map((row) => (
            <tr key={row.name} className="border-b last:border-0">
              <td className="px-3 py-3 text-foreground">{row.name}</td>
              <td className="px-3 py-3 font-medium tabular-nums text-foreground">
                {row.value}
              </td>
              <td className="hidden px-3 py-3 text-muted-foreground sm:table-cell">
                {row.range}
              </td>
              <td
                className={`px-3 py-3 text-right ${STATUS_STYLES[row.status]}`}
              >
                {row.status}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Home() {
  return (
    <div className="homepage-shell flex min-h-screen min-w-0 flex-1 flex-col">
      <header className="relative z-10">
        <div className="mx-auto flex min-h-16 w-full max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-10">
          <Link
            href="/"
            className="flex items-center gap-2"
            aria-label={`${siteConfig.name} home`}
          >
            <HeartPulse
              className="h-7 w-7 text-brand"
              aria-hidden="true"
            />
            <span className="text-xl font-bold text-foreground">
              {siteConfig.name}
            </span>
          </Link>

          <nav
            aria-label="Account and appearance settings"
            className="flex items-center gap-2"
          >
            <ThemeToggle />

            <Button asChild variant="ghost">
              <Link href="/login">Login</Link>
            </Button>

            <Button asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="main-content" className="relative z-10 flex-grow">
        {/* HERO */}
        <section className="mx-auto w-full max-w-[1280px] px-4 pb-6 pt-10 text-center sm:px-6 md:pb-8 md:pt-12 lg:px-10">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border bg-card/80 px-3.5 py-2 text-xs font-medium text-muted-foreground shadow-sm">
            <HeartPulse
              className="h-4 w-4 text-brand"
              aria-hidden="true"
            />
            A more connected way to understand your health
          </div>

          <h1 className="font-headline mx-auto mb-5 max-w-[760px] text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">
            Every health detail tells part of your story.
          </h1>

          <p className="mx-auto mb-7 max-w-[680px] text-base leading-7 text-muted-foreground sm:text-lg">
            Explore your health information with clear, intelligent, genuine
            and responsible explanations.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/signup">
                Get started
                <ArrowRight
                  className="ml-1 h-5 w-5"
                  aria-hidden="true"
                />
              </Link>
            </Button>

            <Button asChild size="lg" variant="outline">
              <Link href="#health-storyline">
                Explore the sample journey
              </Link>
            </Button>
          </div>

          <p className="mx-auto mt-5 max-w-[680px] text-xs leading-5 text-muted-foreground">
            MyHealthApp does not diagnose, treat or replace a qualified
            healthcare professional. In an emergency, call your local
            emergency number (112 in India).
          </p>
        </section>

        {/* INTERACTIVE SAMPLE */}
        <HealthStoryline />

        {/* FEATURES */}
        <section
          className="border-y bg-muted/50 py-12 lg:py-16"
          aria-labelledby="features-heading"
        >
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10">
            <div className="mx-auto mb-8 max-w-2xl text-center lg:mb-9">
              <h2
                id="features-heading"
                className="font-headline text-3xl font-bold tracking-tight sm:text-4xl"
              >
                Every part of your health, in one account
              </h2>

              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                Symptoms, reports and everyday wellbeing — connected in one
                place.
              </p>
            </div>

            <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-2 lg:gap-6">
              {FEATURES.map(
                ({
                  icon: Icon,
                  title,
                  description,
                  badge,
                  content,
                  differentiator,
                }) => (
                  <li key={title} className="min-w-0">
                    <article className="flex h-full min-h-[220px] flex-col rounded-2xl border bg-card p-5 shadow-card transition-colors duration-200 hover:border-brand/40 sm:p-6">
                      <Icon
                        className="mb-5 h-7 w-7 text-brand"
                        aria-hidden="true"
                      />

                      <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold sm:text-xl">
                        {title}
                        {badge && (
                          <Badge variant="secondary">{badge}</Badge>
                        )}
                      </h3>

                      <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">
                        {description}
                      </p>

                      {/* Optional feature differentiator */}
                      {differentiator && (
                        <div className="mt-6 border-t border-border/70 pt-4">
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">
                            The difference
                          </p>

                          <h4 className="text-base font-semibold leading-snug text-foreground sm:text-lg">
                            {differentiator.title}
                          </h4>

                          <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            {differentiator.description}
                          </p>
                        </div>
                      )}

                      {content === "lab-preview" && <LabPreviewTable />}
                    </article>
                  </li>
                ),
              )}
            </ul>

            <div className="mt-6 flex items-start gap-3 rounded-xl border bg-card/80 px-4 py-4">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-brand"
                aria-hidden="true"
              />

              <p className="text-sm leading-6 text-muted-foreground">
                Privacy matters: selectable-text PDFs are processed on your
                device. Review the app&apos;s privacy information for the
                details and limits of document handling.
              </p>
            </div>
          </div>
        </section>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}
