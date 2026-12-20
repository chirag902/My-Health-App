import type { Metadata } from "next";

import HabitTracker from "@/components/habit-tracker";
import { BreathingExercise } from "@/components/breathing-exercise";
import AppShell from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "Habit Tracker | MyHealthApp",
  description: "Build healthy habits and track your daily progress.",
};

export default function HabitsPage() {
  return (
    <AppShell>
      <div className="mx-auto mb-8 max-w-4xl">
        <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
          Everyday wellbeing
        </p>
        <h1 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Small actions, steady progress.</h1>
        <p className="mx-auto mt-3 max-w-2xl text-center leading-7 text-muted-foreground">
          Build a routine that fits real life. Track what you complete, notice your weekly rhythm, and make room for recovery.
        </p>
      </div>
      <div className="mx-auto grid w-full max-w-5xl gap-6">
        <HabitTracker />
        <div className="mx-auto w-full max-w-3xl">
          <BreathingExercise />
        </div>
      </div>
    </AppShell>
  );
}
