import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help centre",
  description: "How matching works, what the document reviews check, and what to do when something is unclear.",
};

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return children;
}
