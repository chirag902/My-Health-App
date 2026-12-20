import type { Metadata } from "next";

import JournalEditor from "@/components/journal-editor";
import AppShell from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "Daily Journal | MyHealthApp",
  description: "Reflect on your thoughts, feelings, and experiences. Private and secure.",
};

export default function JournalPage() {
  return (
    <AppShell>
      <div className="mx-auto mb-8 max-w-4xl">
        <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
          Personal reflection
        </p>
        <h1 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Make space for your thoughts.</h1>
        <p className="mx-auto mt-3 max-w-2xl text-center leading-7 text-muted-foreground">
          A private place to notice how you feel, capture what matters, and look back on your own progress.
        </p>
      </div>
      <JournalEditor />
    </AppShell>
  );
}
