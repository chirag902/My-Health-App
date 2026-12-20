import type { Metadata } from "next";
import ForgotPasswordPageClient from "./page-client";

export const metadata: Metadata = {
  title: "Reset your password | MyHealthApp",
  description: "Request a secure password-reset email for your MyHealthApp account.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ForgotPasswordPageClient />;
}
