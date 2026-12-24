import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How SmartScholar collects, uses and protects your personal data.",
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
