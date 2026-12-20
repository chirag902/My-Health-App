"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Phase = "inhale" | "exhale";

const PHASE_DURATION: Record<Phase, number> = {
  inhale: 4000,
  exhale: 6000,
};

export function BreathingExercise() {
  const [active, setActive] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [phase, setPhase] = useState<Phase>("inhale");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseStartedAtRef = useRef<number | null>(null);
  const remainingRef = useRef(PHASE_DURATION.inhale);

  useEffect(() => {
    if (!active) return;

    phaseStartedAtRef.current = Date.now();
    const nextPhase: Phase = phase === "inhale" ? "exhale" : "inhale";
    timeoutRef.current = setTimeout(() => {
      remainingRef.current = PHASE_DURATION[nextPhase];
      phaseStartedAtRef.current = null;
      setPhase(nextPhase);
    }, remainingRef.current);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    };
  }, [active, phase]);

  const start = () => {
    setHasStarted(true);
    setActive(true);
  };

  const pause = () => {
    if (phaseStartedAtRef.current !== null) {
      const elapsed = Date.now() - phaseStartedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      phaseStartedAtRef.current = null;
    }
    setActive(false);
  };

  return (
    <Card className="overflow-hidden border-border/80 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary">
            <Wind className="size-5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle className="text-lg">Take a breathing break</CardTitle>
            <CardDescription className="mt-1">A simple 4–6 breathing rhythm. Follow your own comfort.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 pb-6 pt-2">
        <div className="flex min-h-40 w-full items-center justify-center rounded-2xl bg-muted/35">
          <div
            className={[
              "flex size-28 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-center shadow-[0_0_0_12px_hsl(var(--primary)/0.035)]",
              "breathing-orb",
            ].join(" ")}
            style={{ animationPlayState: active ? "running" : "paused" }}
            aria-hidden="true"
          >
            <span className="text-sm font-semibold text-primary">
              {active ? (phase === "inhale" ? "Breathe in" : "Breathe out") : "Ready"}
            </span>
          </div>
        </div>
        <p className="text-sm font-medium text-foreground" aria-live="polite" aria-atomic="true">
          {active ? (phase === "inhale" ? "Breathe in gently · 4 seconds" : "Breathe out slowly · 6 seconds") : "Start when you feel ready"}
        </p>
        <Button type="button" className="w-full sm:w-48" variant={active ? "outline" : "default"} onClick={active ? pause : start}>
          {active ? <><Pause className="mr-2 size-4" aria-hidden="true" />Pause exercise</> : <><Play className="mr-2 size-4" aria-hidden="true" />{hasStarted ? "Resume exercise" : "Start breathing"}</>}
        </Button>
        <p className="max-w-md text-center text-xs leading-5 text-muted-foreground">
          Keep the breath comfortable and unforced. Stop if you feel dizzy or uncomfortable.
        </p>
      </CardContent>
    </Card>
  );
}
