// src/lib/safe-redirect.ts
export const safeNext = (v: string | null): string =>
    v && v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : "/";