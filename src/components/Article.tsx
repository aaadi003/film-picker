import type { ReactNode } from "react";

export function Article({ title, children }: { title: string; children: ReactNode }) {
  return <div className="shell prose-page !max-w-3xl py-12"><h1 className="h-page mb-6">{title}</h1>{children}</div>;
}
