"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "./ui/skeleton";
import { Sparkles } from "lucide-react";
import { getMotivationAction } from "@/app/actions";
import { auth } from "@/lib/firebase";
import { getTodayAndHistory, saveToday } from "@/lib/motivation/store-client";
import { pickTheme, pickFallback, ThemeId } from "@/lib/motivation/engine";
import { getIndiaDateKey, getIndiaDayOfYear } from "@/lib/date-utils";

export default function DailyMotivation() {
  const [motivation, setMotivation] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      load().catch((e) => {
        console.error("DailyMotivation load:", e);
        setMotivation(pickFallback("discipline" as ThemeId, []));
        setLoading(false);
      });
    });
    return () => unsub();
  }, []);

  async function load() {
    setLoading(true);
    const { today, history, uid } = await getTodayAndHistory();

    if (today) {
      setMotivation(today.message);
      setLoading(false);
      return;
    }

    const now = new Date();
    const date = getIndiaDateKey(now);
    const recentThemes = history.slice(0, 3).map((h) => h.theme);
    const recentMessages = history.map((h) => h.message);
    const theme = pickTheme(getIndiaDayOfYear(now), recentThemes);

    const currentUser = auth.currentUser;

if (!currentUser) {
  const message = pickFallback(theme, recentMessages);

  setMotivation(message);
  setLoading(false);

  await saveToday(
    {
      message,
      theme,
      date,
      source: "fallback",
    },
    uid
  );

  return;
}

const idToken = await currentUser.getIdToken();

const result = await getMotivationAction(
  { theme, recentMessages },
  idToken
);

    const message = result.success && result.data
      ? result.data.message
      : pickFallback(theme, recentMessages);

    setMotivation(message);
    setLoading(false);

    // daily-motivation.tsx — pass it through when saving
await saveToday({ message, theme, date, source: result.success && result.data ? result.data.source : "fallback" }, uid);
    
  }

  return (
    <Card className="overflow-hidden border-border/80 shadow-sm">
      <CardContent className="relative p-5 sm:p-6">
        <div className="absolute inset-y-0 left-0 w-1 bg-brand-accent" aria-hidden="true" />
        <div className="flex items-start gap-4 pl-1">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/8 text-brand">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                A thought for today
              </p>
              <span className="h-1 w-1 rounded-full bg-brand-accent" aria-hidden="true" />
              <span className="text-[11px] text-muted-foreground">Daily perspective</span>
            </div>
            {loading ? (
              <div className="space-y-2 py-1" aria-label="Loading today's motivation">
                <Skeleton className="h-4 w-full max-w-xl" />
                <Skeleton className="h-4 w-3/4 max-w-md" />
              </div>
            ) : (
              <p className="text-[15px] font-medium leading-7 tracking-[-0.01em] text-card-foreground sm:text-base">
                {motivation}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
