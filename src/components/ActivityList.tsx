"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Movie } from "@/lib/types";
import { year } from "@/lib/constants";
import { useLibrary } from "./Providers";
import { Poster } from "./MovieCard";

export type Activity = "Watched" | "Rated" | "Rejected";
const pageSize = 6;

function ActivityRow({ id, kind }: { id: number; kind: Activity }) {
  const { library, toggleWatched, toggleRejected, rate } = useLibrary();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api<Movie>("/api/movies/" + id, { signal: ctrl.signal }).then(setMovie).catch(e => {
      if (!ctrl.signal.aborted) setError(e.message);
    });
    return () => ctrl.abort();
  }, [id, retry]);
  const title = movie?.title ?? "Film " + id;
  return <li className="flex items-center gap-3 py-3">
    {movie && <Link href={"/movie/" + id} className="w-12 shrink-0" tabIndex={-1} aria-hidden="true"><Poster path={movie.posterPath} title={title} size="w154" /></Link>}
    <div className="min-w-0 flex-1">
      {movie ? <><Link className="font-semibold hover:underline" href={"/movie/" + id}>{title}</Link>
        <p className="text-sm text-muted">{year(movie.releaseDate)}</p></> :
        error ? <p className="text-sm text-muted">{error} <button type="button" className="underline" onClick={() => { setError(""); setRetry(retry + 1); }}>Retry</button></p> :
        <span className="text-sm text-muted">Loading film…</span>}
    </div>
    {kind === "Rated" ? <select className="field !w-auto max-w-[45%]" aria-label={"Rating for " + title}
      value={library.ratings[id]?.rating ?? 0} onChange={e => rate({ id, genreIds: library.ratings[id].genreIds }, Number(e.target.value) || null)}>
      <option value="0">Remove rating</option>
      {Array.from({ length: 10 }, (_, i) => <option key={i} value={i+1}>{i+1} / 10</option>)}
    </select> : <button type="button" className="chip" aria-label={"Remove " + title + " from " + kind}
      onClick={() => kind === "Watched" ? toggleWatched(id) : toggleRejected(id)}>Remove</button>}
  </li>;
}

export function ActivityList({ kind }: { kind: Activity }) {
  const { library } = useLibrary();
  const [page, setPage] = useState(0);
  const ids = (kind === "Watched" ? [...library.watched] : kind === "Rejected" ? [...library.rejected] : Object.keys(library.ratings).map(Number)).reverse();
  const last = Math.max(0, Math.ceil(ids.length / pageSize) - 1);
  const current = Math.min(page, last);
  return <section id="profile-activity" aria-label={kind + " films"} className="panel mt-3 p-5">
    <h2 className="h-section">{kind} films</h2>
    {!ids.length && <p className="mt-2 text-sm text-muted">No films here yet. You can update your activity on any movie page.</p>}
    <ul className="divide-y divide-line">{ids.slice(current*pageSize, (current+1)*pageSize).map(id => <ActivityRow key={id} id={id} kind={kind} />)}</ul>
    {last > 0 && <div className="mt-3 flex items-center justify-between gap-2 text-sm">
      <button className="chip" disabled={!current} onClick={() => setPage(current - 1)}>Previous</button>
      {current + 1} / {last + 1}
      <button className="chip" disabled={current === last} onClick={() => setPage(current + 1)}>Next</button>
    </div>}
  </section>;
}
