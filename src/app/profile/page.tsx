import { noIndex } from "@/lib/seo";
import type { Metadata } from "next";
import { ProfileView } from "@/components/ProfileView";

export const metadata: Metadata = { robots: noIndex, title: "Profile" };

export default function Page() {
  return <ProfileView />;
}
