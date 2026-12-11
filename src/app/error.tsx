"use client";
import { ErrorState } from "@/components/States";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="shell py-16"><ErrorState message="Something broke while showing this page." onRetry={reset} /></div>;
}
