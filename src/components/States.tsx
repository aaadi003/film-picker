import { AlertTriangle, Film, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-10 text-muted">
      <Loader2 className="size-5 animate-spin text-accent" /> {label}…
    </p>
  );
}

export function CardSkeletons({ count = 12, rail = false }: { count?: number; rail?: boolean }) {
  return (
    <div className={rail ? "rail" : "grid-movies"} role="status" aria-busy="true" aria-label="Loading movies">
      {Array.from({ length: count }, (_, i) => <div key={i} className="aspect-[2/3] animate-pulse rounded-lg bg-white/5" />)}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel flex flex-col items-center gap-3 p-8 text-center">
      <AlertTriangle className="size-8 text-amber-300" />
      <p className="max-w-md text-muted">{message}</p>
      {onRetry && <button type="button" className="btn btn-ghost" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center gap-3 p-10 text-center">
      <Film className="size-9 text-accent" />
      <h2 className="h-section">{title}</h2>
      <div className="max-w-md text-muted">{children}</div>
    </div>
  );
}
