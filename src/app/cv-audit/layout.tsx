import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CV audit",
  description: "Score a CV on what a reader can find and what it proves, with the three changes to make first.",
};

export default function CvAuditLayout({ children }: { children: React.ReactNode }) {
  return children;
}
