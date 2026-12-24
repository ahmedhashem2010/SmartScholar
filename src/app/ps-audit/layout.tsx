import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Personal statement audit",
  description: "Check a personal statement against an application's limits, surface errors and stock phrases, with the sentence behind every finding.",
};

export default function PsAuditLayout({ children }: { children: React.ReactNode }) {
  return children;
}
