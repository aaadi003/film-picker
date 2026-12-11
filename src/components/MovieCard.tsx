"use client";
import Link from "next/link";
import { Check, Heart, Star, ThumbsDown } from "lucide-react";
import { GENRE_NAMES, img, year } from "@/lib/constants";
import type { Movie, Recommendation, SavedMovie } from "@/lib/types";
import { useLibrary } from "./Providers";

export function Poster({ path, title, size = "w342", className = "" }: { path: string | null; title: string; size?: string; className?: string }) {
  const src = img(path, size);
  return (
    <div className={`relative aspect-[2/3] overflow-hidden rounded-lg bg-raised ${className}`}>
      {src
        ? <img src={src} alt={`${title} poster`} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        : <div className="grid size-full place-items-center p-3 text-center text-sm text-accent-soft">{title}<br />No poster</div>}
    </div>
  );
}

export function WatchlistButton({ movie, full = false }: { movie: Movie | SavedMovie; full?: boolean }) {
  const { inWatchlist, toggleWatchlist, ready } = useLibrary();
  const saved = inWatchlist(movie.id);
  const label = saved ? "Remove from Watchlist" : "Add to Watchlist";
  return (
    <button type="button" disabled={!ready} onClick={() => toggleWatchlist(movie)} aria-pressed={saved}
      aria-label={full ? undefined : `${label}: ${movie.title}`} title={label}
      className={full ? `btn ${saved ? "btn-ghost" : "btn-primary"}` : "overlay grid size-10 cursor-pointer place-items-center rounded-md transition-colors hover:bg-raised"}>
      <Heart className={`size-4 ${saved ? "fill-accent text-accent" : ""}`} />
      {full && label}
    </button>
  );
}

export function MovieCard({ movie }: { movie: Movie | SavedMovie }) {
  const overview = "overview" in movie ? movie.overview : "";
  const { library } = useLibrary();
  return (
    <article className="group relative min-w-0">
      <div className="relative rounded-lg transition">
        <Link href={`/movie/${movie.id}`} aria-label={`View details for ${movie.title}`} className="block rounded-lg">
          <Poster path={movie.posterPath} title={movie.title} />
          <div className="pointer-events-none absolute inset-0 hidden flex-col justify-end rounded-lg bg-ink/85 p-3 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 md:flex">
            {overview && !library.settings.noSpoilers && <p className="mb-3 line-clamp-5 text-xs text-white/80">{overview}</p>}
            <span className="btn btn-primary !min-h-9 text-xs">View details</span>
          </div>
        </Link>
        <div className="absolute right-2 top-2"><WatchlistButton movie={movie} /></div>
      </div>
      <h3 className="mt-3 truncate font-semibold" title={movie.title}>{movie.title}</h3>
      <p className="mt-1 flex items-center gap-2 text-xs text-muted">
        <span>{year(movie.releaseDate)}</span>
        <span className="flex items-center gap-1"><Star className="size-3 fill-amber-300 text-amber-300" />{movie.rating ? movie.rating.toFixed(1) : "NR"}</span>
        <span className="truncate">{GENRE_NAMES[movie.genreIds[0]] ?? ""}</span>
      </p>
    </article>
  );
}

/** Result row with the reasons it was picked and the feedback controls. */
export function RecommendationCard({ movie }: { movie: Recommendation }) {
  const { library, toggleRejected, toggleWatched } = useLibrary();
  const rejected = library.rejected.includes(movie.id);
  const watched = library.watched.includes(movie.id);
  return (
    <article className={`panel group flex gap-4 p-3 sm:p-4 ${rejected ? "opacity-45" : ""}`}>
      <Link href={`/movie/${movie.id}`} className="w-24 shrink-0 sm:w-32" aria-label={`View details for ${movie.title}`}>
        <Poster path={movie.posterPath} title={movie.title} />
      </Link>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg font-bold leading-tight">{movie.title}</h3>
        <p className="mt-1 text-xs text-muted">
          {year(movie.releaseDate)} · {movie.rating ? `${movie.rating.toFixed(1)} TMDB` : "Not rated"} · {movie.genreIds.map((g) => GENRE_NAMES[g]).filter(Boolean).slice(0, 3).join(", ")}
        </p>
        {movie.overview && (library.settings.noSpoilers
          ? <details className="mt-2 text-sm text-muted"><summary className="cursor-pointer text-xs text-accent-soft">Show synopsis</summary><p className="mt-1">{movie.overview}</p></details>
          : <p className="mt-2 line-clamp-3 text-sm text-muted">{movie.overview}</p>)}
        <div className="mt-3 rounded-md border border-line bg-raised p-2.5 text-xs">
          <p className="font-semibold">Why this movie</p>
          <ul className="mt-1 space-y-0.5">{movie.reasons.map((r) => <li key={r}>• {r}</li>)}</ul>
          {movie.aiNote && <p className="mt-1.5 border-t border-white/10 pt-1.5 text-white/75"><span className="font-semibold">AI note:</span> {movie.aiNote}</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link href={`/movie/${movie.id}`} className="btn btn-ghost !min-h-10 text-xs">View Details</Link>
          <WatchlistButton movie={movie} />
          <button type="button" className="chip flex items-center gap-1.5 !text-xs" aria-pressed={watched} onClick={() => toggleWatched(movie.id)}><Check className="size-3.5" />Seen it</button>
          <button type="button" className="chip flex items-center gap-1.5 !text-xs" aria-pressed={rejected} onClick={() => toggleRejected(movie.id)}><ThumbsDown className="size-3.5" />Not for me</button>
        </div>
      </div>
    </article>
  );
}
