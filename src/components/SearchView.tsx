"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Movie } from "@/lib/types";
import { MovieCard } from "./MovieCard";
import { CardSkeletons, EmptyState, ErrorState } from "./States";

export function SearchView() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [text, setText] = useState(q);
  const [data, setData] = useState<{ movies: Movie[]; totalPages: number; totalResults: number } | null>(null);
  const [error, setError] = useState("");
  const href = (query: string, p = 1) => `/search?q=${encodeURIComponent(query)}&page=${p}`;

  const load = useCallback(() => {
    setText(q); setData(null); setError("");
    if (!q) return;
    const controller = new AbortController();
    api<NonNullable<typeof data>>(`/api/search?q=${encodeURIComponent(q)}&page=${page}`, { signal: controller.signal })
      .then(setData).catch((e) => { if (e.name !== "AbortError") setError(e.message); });
    return () => controller.abort();
  }, [q, page]);
  useEffect(load, [load]);

  return (
    <div className="shell py-10">
      <h1 className="h-page">Search</h1>
      <form className="my-6 flex gap-2" role="search" onSubmit={(e) => { e.preventDefault(); if (text.trim()) router.push(href(text.trim())); }}>
        <input className="field" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder="Movie title" aria-label="Movie title" />
        <button className="btn btn-primary">Search</button>
      </form>
      {!q ? <EmptyState title="Find a movie">Type a title to search TMDB.</EmptyState>
        : error ? <ErrorState message={error} onRetry={load} />
          : !data ? <CardSkeletons />
            : !data.movies.length ? <EmptyState title="No results">Nothing matched “{q}”. Check the spelling or try a shorter title.</EmptyState>
              : (
                <>
                  <p className="mb-4 text-sm text-muted">{data.totalResults.toLocaleString("en-US")} results for “{q}”</p>
                  <div className="grid-movies">{data.movies.map((m) => <MovieCard key={m.id} movie={m} />)}</div>
                  {data.totalPages > 1 && (
                    <div className="mt-8 flex items-center justify-center gap-3 text-sm">
                      <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => router.push(href(q, page - 1))}>Previous</button>
                      <span className="text-muted">Page {page} of {data.totalPages}</span>
                      <button type="button" className="btn btn-ghost" disabled={page >= data.totalPages} onClick={() => router.push(href(q, page + 1))}>Next</button>
                    </div>
                  )}
                </>
              )}
    </div>
  );
}
