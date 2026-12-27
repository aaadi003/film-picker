import { noIndex } from "@/lib/seo";
import type { Metadata } from "next";
import { AuthView } from "@/components/AuthView";

export const metadata: Metadata = { robots: noIndex, title: "Log in" };

export default function Page() {
  return <AuthView />;
}
