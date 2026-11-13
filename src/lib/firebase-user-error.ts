// src/lib/firebase-user-error.ts
export function describeFirebaseError(code?: string): { title: string; description: string } {
    switch (code) {
      case "permission-denied":
        return { title: "Access problem", description: "Your session may be out of date. Sign out and back in. If it continues, contact support." };
      case "unauthenticated":
        return { title: "Session expired", description: "Please sign in again." };
      case "unavailable":
        return { title: "Connection problem", description: "Can't reach the server. Check your internet and try again." };
      case "resource-exhausted":
        return { title: "Service is busy", description: "We've hit a daily usage limit. Please try again later." };
      default:
        return { title: "Something went wrong", description: "Please try again in a moment." };
    }
  }