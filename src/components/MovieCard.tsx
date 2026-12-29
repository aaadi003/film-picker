"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Play, Star, ThumbsDown, X } from "lucide-react";
import { GENRE_NAMES, img, year } from "@/lib/constants";
import { api } from "@/lib/client";
import { TrailerModal } from "./TrailerModal";
import type { Movie, MovieDetails, Recommendation, SavedMovie } from "@/lib/types";
import { useLibrary } from "./Providers";

export function Poster({ path, title, size = "w342", className = "" }: { path: string | null; title: string; size?: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = img(path, size);
  return (
    <div className={`relative aspect-[2/3] overflow-hidden rounded-lg bg-raised ${className}`}>
      {src && failed !== src
        ? <img src={src}
            srcSet={size === "w342" ? `${img(path, "w185")} 185w, ${src} 342w` : undefined}
            sizes={size === "w342" ? "auto, (max-width: 420px) 43vw, 220px" : undefined}
            onError={() => setFailed(src)} alt={`${title} poster`} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        : <div className="grid size-full place-items-center p-3 text-center text-sm text-accent-soft">{title}<br />No poster</div>}
    </div>
  );
}

export function WatchlistButton({ movie, full = false }: { movie: Omit<SavedMovie, "addedAt">; full?: boolean }) {
  const { inWatchlist, toggleWatchlist, ready } = useLibrary();
  const saved = inWatchlist(movie.id);
  const label = saved ? "Remove from Watchlist" : "Add to Watchlist";
  return (
    <button type="button" disabled={!ready} onClick={() => toggleWatchlist(movie)} aria-pressed={saved}
      aria-label={full ? undefined : `${label}: ${movie.title}`} title={label}
      className={full ? `btn ${saved ? "btn-ghost" : "btn-primary"}` : "save-film"}>
      <Bookmark className={`size-[18px] ${saved ? "fill-accent text-accent" : ""}`} />
      {full && label}
    </button>
  );
}

/** Detailed metadata is fetched on demand, never once per poster on page load. */
function Preview({ movie, onClose }: { movie: Movie | SavedMovie; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { library } = useLibrary();
  const { region, noSpoilers } = library.settings;
  const [details, setDetails] = useState<MovieDetails>();
  const [error, setError] = useState("");
  const [play, setPlay] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
    const controller = new AbortController();
    api<MovieDetails>(`/api/movies/${movie.id}?region=${region}`, { signal: controller.signal })
      .then(setDetails).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [movie.id, region]);

  return (
    <dialog ref={ref} className="preview-dialog" aria-label={movie.title + " preview"} onCancel={e => { if (e.target === ref.current) onClose(); }}
      onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div>
        <div className="relative flex aspect-video items-center justify-center bg-raised">
          {details?.backdropPath && <img className="absolute size-full object-cover" src={img(details.backdropPath, "w780")!} alt="" />}
          {error ? <p className="px-6">{error}</p> : !details ? <p role="status">Loading preview…</p> :
            details.trailerKey ? <button className="btn btn-primary relative" onClick={() => setPlay(true)}><Play size={16} fill="currentColor" />Watch trailer</button>
            : <p className="overlay relative rounded-md p-2 text-sm">No trailer available</p>}
          <button className="save-film absolute right-3 top-3" onClick={onClose} aria-label="Close preview"><X size={18} /></button>
        </div>
        <div className="space-y-3 p-5">
          <h2 className="h-section">{movie.title}</h2>
          <p className="text-sm text-muted">{year(movie.releaseDate)}{details?.runtime ? ` · ${details.runtime} min` : ""} · {movie.genreIds.map(id => GENRE_NAMES[id]).filter(Boolean).join(", ")}</p>
          {!noSpoilers && details && <p className="line-clamp-4 text-sm leading-relaxed">{details.overview}</p>}
          {details && <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {details.providers.stream.length ? <>Streaming in {region}
              {details.providers.stream.map(provider => provider.logoPath ?
                <img key={provider.id} className="size-7 rounded-md" src={img(provider.logoPath, "w92")!} alt={provider.name} title={provider.name} />
                : <span key={provider.id}>{provider.name}</span>)}</> : <>No streaming services listed in {region}</>}
          </div>}
          <div className="flex gap-2">
            <Link className="btn btn-primary" href={`/movie/${movie.id}`} onClick={onClose}>Full details</Link>
            <WatchlistButton movie={movie} />
          </div>
        </div>
      </div>
      {play && details?.trailerKey && <TrailerModal videoKey={details.trailerKey} title={movie.title} onClose={() => setPlay(false)} />}
    </dialog>
  );
}

export function MovieCard({ movie, reason }: { movie: Movie | SavedMovie; reason?: string }) {
  const [preview, setPreview] = useState(false);
  const genre = GENRE_NAMES[movie.genreIds[0]];
  const href = `/movie/${movie.id}`;
  return (
    <article className="movie-tile group relative min-w-0">
      <div className="relative">
        <Link href={href} className="block rounded-lg">
          <Poster path={movie.posterPath} title={movie.title} />
        </Link>
        <div className="absolute right-2 top-2"><WatchlistButton movie={movie} /></div>
        <button className="preview-trigger" aria-label={`Quick look at ${movie.title}`} onClick={() => setPreview(true)}>
          <Play size={14} fill="currentColor" /><span>Quick look</span>
        </button>
      </div>
      <h3 className="mt-3 truncate text-[.96rem] font-semibold tracking-tight" title={movie.title}><Link href={href}>{movie.title}</Link></h3>
      <p className="mt-1 flex items-center gap-2 text-xs text-muted">
        <span className="flex items-center gap-1 text-white/90"><Star className="size-3 fill-accent text-accent" />{movie.rating ? movie.rating.toFixed(1) : "NR"}</span>
        <span>{year(movie.releaseDate)}</span>
        {genre && <span className="truncate">· {genre === "Science Fiction" ? "Sci-Fi" : genre}</span>}
      </p>
      {reason && <p className="tile-reason" title={reason}>{reason}</p>}
      {preview && <Preview movie={movie} onClose={() => setPreview(false)} />}
    </article>
  );
}

/** Result row with the reasons it was picked and the feedback controls. */
export function RecommendationCard({ movie }: { movie: Recommendation }) {
  const { library, toggleRejected, toggleWatched } = useLibrary();
  const rejected = library.rejected.includes(movie.id);
  const watched = library.watched.includes(movie.id);
  return (
    <article className={`match-card panel group flex gap-4 p-3 sm:p-4 ${rejected ? "opacity-45" : ""}`}>
      <Link href={`/movie/${movie.id}`} className="w-24 shrink-0 sm:w-32">
        <Poster path={movie.posterPath} title={movie.title} />
      </Link>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg font-bold leading-tight"><Link href={`/movie/${movie.id}`}>{movie.title}</Link></h3>
        <p className="mt-1 text-xs text-muted">
          {year(movie.releaseDate)} · {movie.rating ? `${movie.rating.toFixed(1)} TMDB` : "Not rated"} · {movie.genreIds.map((g) => GENRE_NAMES[g]).filter(Boolean).slice(0, 3).join(", ")}
        </p>
        {movie.overview && (library.settings.noSpoilers
          ? <details className="mt-2 text-sm text-muted"><summary className="cursor-pointer text-xs text-accent-soft">Show synopsis</summary><p className="mt-1">{movie.overview}</p></details>
          : <p className="mt-2 line-clamp-3 text-sm text-muted">{movie.overview}</p>)}
        {movie.reasons.length > 1 ? (
          <details className="match-why">
            <summary><span className="match-reason">{movie.reasons[0]}</span><span className="sr-only">. Show more reasons</span></summary>
            <ul className="mt-1 space-y-1 text-xs text-muted">{movie.reasons.slice(1).map((reason, i) => <li key={i}>{reason}</li>)}</ul>
          </details>
        ) : <p className="match-reason">{movie.reasons[0]}</p>}
        <div className="match-actions mt-3 flex flex-wrap items-center gap-2">
          <Link href={`/movie/${movie.id}`} className="btn btn-ghost !min-h-10 text-xs">Details</Link>
          <WatchlistButton movie={movie} />
          <button type="button" className="chip flex items-center gap-1.5 !text-xs" aria-pressed={watched} onClick={() => toggleWatched(movie.id)}><Check className="size-3.5" />Seen it</button>
          <button type="button" className="chip flex items-center gap-1.5 !text-xs" aria-pressed={rejected} onClick={() => toggleRejected(movie.id)}><ThumbsDown className="size-3.5" />Not for me</button>
        </div>
      </div>
    </article>
  );
}
