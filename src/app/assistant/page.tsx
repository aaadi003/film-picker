import type { Metadata } from "next";
import { Suspense } from "react";
import { AssistantView } from "@/components/AssistantView";
import { Spinner } from "@/components/States";

export const metadata: Metadata = { title: "AI Assistant" };

export default function Page() {
  return <Suspense fallback={<Spinner />}><AssistantView /></Suspense>;
}
