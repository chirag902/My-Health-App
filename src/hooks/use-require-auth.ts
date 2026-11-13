// src/hooks/use-require-auth.ts
"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "@/firebase";

export function useRequireAuth() {
  const { user, loading } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}&reason=expired`);
  }, [loading, user, router, pathname]);
  return { user, loading };
}