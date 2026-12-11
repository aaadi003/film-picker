import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareView } from "@/components/CompareView";
import { Spinner } from "@/components/States";

export const metadata: Metadata = { title: "Compare Movies" };

export default function Page() {
  return <Suspense fallback={<Spinner />}><CompareView /></Suspense>;
}
