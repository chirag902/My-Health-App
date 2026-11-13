// src/hooks/use-draft.ts
"use client";
import { useEffect, useRef } from "react";

// sessionStorage clears on tab close, which limits exposure of health text on shared devices.
export const clearDraft = (key: string) => {
  try { sessionStorage.removeItem(key); } catch { /* ignore */ }
};

export function useDraft(key: string, value: string, setValue: (v: string) => void, enabled = true) {
  const ready = useRef(false);

  useEffect(() => {
    try {
      const d = sessionStorage.getItem(key);
      if (d) setValue(d);
    } catch { /* ignore */ }
    ready.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!enabled || !ready.current) return;
    const t = setTimeout(() => {
      try { value ? sessionStorage.setItem(key, value) : sessionStorage.removeItem(key); } catch { /* ignore */ }
    }, 800);
    return () => clearTimeout(t);
  }, [key, value, enabled]);
}