import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverView } from "@/components/DiscoverView";
import { Spinner } from "@/components/States";

export const metadata: Metadata = { title: "Discover" };

export default function Page() {
  return <Suspense fallback={<Spinner />}><DiscoverView /></Suspense>;
}
