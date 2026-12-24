import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Scholarship glossary",
  description: "The terms and abbreviations scholarship applications use, in plain language.",
};

export default function GlossaryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
