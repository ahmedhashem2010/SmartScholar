import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Set up your profile",
  description: "Five short steps so we can score scholarships against your real profile.",
};

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
