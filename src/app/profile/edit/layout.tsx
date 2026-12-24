import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit profile",
  description: "Your details, education and English level.",
};

export default function ProfileEditLayout({ children }: { children: React.ReactNode }) {
  return children;
}
