import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Student stories",
  description: "Students who used the platform to prepare their applications.",
};

export default function SuccessStoriesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
