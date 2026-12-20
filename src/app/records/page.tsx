import type { Metadata } from "next";
import HealthRecordsPageClient from "./page-client";

export const metadata: Metadata = {
  title: "Health Records | MyHealthApp",
  description: "View and analyze your health reports and lab results.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <HealthRecordsPageClient />;
}
