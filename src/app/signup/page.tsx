import type { Metadata } from "next";
import SignupPageClient from "./page-client";

export const metadata: Metadata = {
  title: "Create your MyHealthApp account",
  description: "Create an account to use MyHealthApp health information and wellness tools.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <SignupPageClient />;
}
