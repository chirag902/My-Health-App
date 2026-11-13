// src/components/offline-banner.tsx
"use client";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";

export default function OfflineBanner() {
  if (useOnlineStatus()) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-sm text-destructive-foreground"
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      You're offline. Some features need an internet connection.
    </div>
  );
}