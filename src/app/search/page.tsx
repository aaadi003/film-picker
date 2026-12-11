import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchView } from "@/components/SearchView";
import { Spinner } from "@/components/States";

export const metadata: Metadata = { title: "Search" };

export default function Page() {
  return <Suspense fallback={<Spinner />}><SearchView /></Suspense>;
}
