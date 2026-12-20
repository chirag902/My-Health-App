import type { Metadata } from "next";
import LoginPageClient from "./page-client";

export const metadata: Metadata = {
  title: "Sign in to MyHealthApp",
  description: "Sign in securely to access your health records, symptom insights, and wellness tools.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <LoginPageClient />;
}
