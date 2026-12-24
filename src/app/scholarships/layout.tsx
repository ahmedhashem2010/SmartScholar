import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse scholarships",
  description: "Every fully funded scholarship we track, scored against your profile.",
};

export default function ScholarshipsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
