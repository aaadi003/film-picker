"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { year } from "@/lib/constants";
import { api } from "@/lib/client";
import type { Movie, MovieDetails } from "@/lib/types";
import { Poster } from "./MovieCard";
import { useLibrary } from "./Providers";
import { EmptyState, Spinner } from "./States";

const MAX = 4;

export function CompareView() {
  const params = useSearchParams();
  const { library } = useLibrary();
  const [ids, setIds] = useState<number[]>(() => [...new Set((params.get("ids") ?? "").split(",").map(Number).filter((n) => n > 0))].slice(0, MAX));
  const [movies, setMovies] = useState<Record<number, MovieDetails>>({});
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Movie[] | null>(null);

  useEffect(() => {
    window.history.replaceState(null, "", ids.length ? `/compare?ids=${ids.join(",")}` : "/compare");
    const controller = new AbortController();
    for (const id of ids.filter(i => !movies[i])) {
      api<MovieDetails>(`/api/movies/${id}`, { signal: controller.signal })
        .then(m => { if (!controller.signal.aborted) setMovies(all => ({ ...all, [id]: m })); })
        .catch(e => {
          if (controller.signal.aborted) return;
          setError(e.message);
          setIds(list => list.filter(x => x !== id));
        });
    }
    return () => controller.abort();
  }, [ids]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setMatches(null); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<{ movies: Movie[] }>(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((d) => setMatches(d.movies.slice(0, 6))).catch((e) => { if (e.name !== "AbortError") setError(e.message); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const add = (id: number) => { setError(""); setQuery(""); setIds((list) => (list.includes(id) || list.length >= MAX ? list : [...list, id])); };
  const loaded = ids.map((i) => movies[i]).filter(Boolean);
  const rows: [string, (m: MovieDetails) => string][] = [
    ["TMDB rating", (m) => (m.voteCount ? `${m.rating.toFixed(1)} (${m.voteCount.toLocaleString("en-US")} votes)` : "Not rated")],
    ["Release year", (m) => year(m.releaseDate)],
    ["Runtime", (m) => (m.runtime ? `${m.runtime} min` : "Unknown")],
    ["Genres", (m) => m.genres.map((g) => g.name).join(", ") || "Unknown"],
    ["Popularity (TMDB)", (m) => m.popularity.toFixed(1)],
    ["Director", (m) => m.directors.join(", ") || "Unknown"],
    ["Cast", (m) => m.cast.slice(0, 5).map((c) => c.name).join(", ") || "Unknown"],
    ["Overview", (m) => (library.settings.noSpoilers ? "Hidden by no-spoiler mode" : m.overview || "None")],
  ];

  return (
    <div className="shell py-10">
      <h1 className="h-page">Compare movies</h1>
      <p className="mt-2 text-muted">Add two to four films and see them side by side.</p>
      <div className="relative my-6 max-w-xl">
        <input className="field" placeholder={ids.length >= MAX ? "Remove a movie to add another" : "Search to add a movie"} aria-label="Search to add a movie" disabled={ids.length >= MAX} value={query} onChange={(e) => setQuery(e.target.value)} />
        {matches && (
          <ul className="overlay absolute inset-x-0 z-20 mt-2 rounded-lg p-2">
            {matches.length ? matches.map((m) => <li key={m.id}><button type="button" className="w-full cursor-pointer rounded-md p-2.5 text-left text-sm hover:bg-white/10" onClick={() => add(m.id)}>{m.title} <span className="text-muted">({year(m.releaseDate)})</span></button></li>)
              : <li className="p-2 text-sm text-muted">No movies found.</li>}
          </ul>
        )}
      </div>
      {error && <p role="alert" className="mb-4 text-amber-200">{error}</p>}
      {!ids.length ? <EmptyState title="Nothing to compare yet">Search above to add your first film.</EmptyState>
        : loaded.length < ids.length ? <Spinner />
          : (
            <div className="compare-wrap">
              {loaded.length > 2 && <p className="mb-3 text-sm text-accent-soft lg:hidden">Swipe across to compare all {loaded.length} films →</p>}
              <div className="panel compare-scroll" role="region" aria-label="Film comparison" tabIndex={0}>
              <table className="w-full table-fixed text-left text-sm" style={{ "--films": loaded.length } as React.CSSProperties}>
                <thead>
                  <tr>
                    <td className="w-32 p-3" />
                    {loaded.map((m) => (
                      <th key={m.id} scope="col" className="p-3 align-top">
                        <div className="max-w-36"><Poster path={m.posterPath} title={m.title} /></div>
                        <Link href={`/movie/${m.id}`} className="mt-2 block font-display text-base font-bold hover:text-accent-soft">{m.title}</Link>
                        <button type="button" aria-label={`Remove ${m.title}`} className="chip mt-2 inline-flex items-center gap-1 !text-xs" onClick={() => setIds(ids.filter((i) => i !== m.id))}><X className="size-3" />Remove</button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, value]) => (
                    <tr key={label} className="border-t border-white/10">
                      <th scope="row" className="p-3 align-top font-semibold text-accent-soft">{label}</th>
                      {loaded.map((m) => <td key={m.id} className="p-3 align-top text-white/80">{value(m)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}
    </div>
  );
}
