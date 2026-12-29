"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Columns2, Play, Share2, Shuffle, Star, ThumbsDown } from "lucide-react";
import { img, REGIONS } from "@/lib/constants";
import { api } from "@/lib/client";
import type { MovieDetails, Provider } from "@/lib/types";
import { MovieCard, Poster, WatchlistButton } from "./MovieCard";
import { useLibrary } from "./Providers";
import { ErrorState, Spinner } from "./States";
import { TrailerModal } from "./TrailerModal";

const money = (n: number) => (n ? `$${n.toLocaleString("en-US")}` : null);
const languageName = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code; } catch { return code || "Unknown"; } };

function Providers_({ title, list }: { title: string; list: Provider[] }) {
  if (!list.length) return null;
  return (
    <div className="mt-3">
      <h3 className="text-xs font-semibold uppercase text-muted">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {list.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-md bg-white/5 py-1.5 pl-1.5 pr-3 text-sm">
            {p.logoPath && <img src={img(p.logoPath, "w45")!} alt="" className="size-7 rounded-lg" />}{p.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MovieView({ id, initial }: { id: number; initial: MovieDetails | null }) {
  const { library, ready, rate, toggleWatched, toggleRejected, saveSettings, toast } = useLibrary();
  const [movie, setMovie] = useState<MovieDetails | null>(initial);
  const [error, setError] = useState("");
  const [trailer, setTrailer] = useState(false);
  const [reveal, setReveal] = useState(false);
  const region = library.settings.region;
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt(previous => previous + 1);

  const load = useCallback(() => {
    if (!ready) return;
    const controller = new AbortController();
    setError("");
    api<MovieDetails>(`/api/movies/${id}?region=${region}`, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setMovie(data); })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [id, region, ready]);
  useEffect(() => {
    if (initial && initial.region === region) { setMovie(initial); setError(""); return; }
    return load();
  }, [initial, region, load, attempt]);

  if (error && !movie) return <div className="shell py-16"><ErrorState message={error} onRetry={retry} /></div>;
  if (!movie || movie.id !== id) return <Spinner label="Loading movie" />;

  const share = async () => {
    const data = { title: movie.title, text: `${movie.title} on Film Picker`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); toast("Link copied"); }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast("Couldn't share. Copy the address bar instead.");
    }
  };

  const mine = library.ratings[movie.id]?.rating ?? 0;
  const { providers } = movie;
  const hasProviders = providers.stream.length + providers.rent.length + providers.buy.length > 0;
  const facts: [string, string | null][] = [
    ["Director", movie.directors.join(", ") || null],
    ["Original language", languageName(movie.language)],
    ["Status", movie.status || null],
    ["Production", movie.companies.join(", ") || null],
    ["Countries", movie.countries.join(", ") || null],
    ["Budget", money(movie.budget)],
    ["Box office", money(movie.revenue)],
  ];

  return (
    <article>
      <div className="film-banner relative h-56 bg-surface sm:h-80">
        {movie.backdropPath && <img src={img(movie.backdropPath, "w1280")!} alt="" className="size-full object-cover object-[center_36%] opacity-85" />}
      </div>
      <div className="shell relative -mt-20 sm:-mt-28">
        <div className="grid gap-6 md:grid-cols-[16rem_1fr] md:gap-10">
          <div className="mx-auto w-44 md:w-full"><Poster path={movie.posterPath} title={movie.title} size="w500" className="" /></div>
          <div className="min-w-0">
            <h1 className="h-page md:pt-28">{movie.title}</h1>
            {ready && movie.tagline && !library.settings.noSpoilers && <p className="mt-1 italic text-accent-soft">{movie.tagline}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span>{movie.releaseDate ? new Date(`${movie.releaseDate}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "Release date unknown"}</span>
              <span className="flex items-center gap-1"><Star className="size-4 fill-amber-300 text-amber-300" />{movie.voteCount ? `${movie.rating.toFixed(1)} TMDB (${movie.voteCount.toLocaleString("en-US")} votes)` : "Not yet rated"}</span>
              {movie.runtime && <span>{Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m</span>}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">{movie.genres.map((g) => <li key={g.id}><Link className="chip !text-xs" href={`/discover?genre=${g.id}`}>{g.name}</Link></li>)}</ul>

            <div className="mt-5 flex flex-wrap gap-3">
              {movie.trailerKey
                ? <button type="button" className="btn btn-primary" onClick={() => setTrailer(true)}><Play className="size-4 fill-current" />Watch Trailer</button>
                : <span className="self-center text-sm text-muted">No trailer available</span>}
              <WatchlistButton movie={movie} full />
              {(movie.similar.length > 0 || movie.recommended.length > 0) && <a href="#similar" className="btn btn-ghost"><Shuffle className="size-4" />Similar films</a>}
              <button type="button" className="btn btn-ghost" onClick={share}><Share2 className="size-4" />Share</button>
              <Link href={`/compare?ids=${movie.id}`} className="btn btn-ghost"><Columns2 className="size-4" />Compare</Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" className="chip flex items-center gap-1.5" aria-pressed={library.watched.includes(movie.id)} onClick={() => toggleWatched(movie.id)}><Check className="size-4" />Watched</button>
              <button type="button" className="chip flex items-center gap-1.5" aria-pressed={library.rejected.includes(movie.id)} onClick={() => toggleRejected(movie.id)}><ThumbsDown className="size-4" />Not for me</button>
              <label className="flex items-center gap-2 text-sm text-muted">Your rating
                <select className="field !w-auto" value={mine} onChange={(e) => rate(movie, Number(e.target.value) || null)}>
                  <option value={0}>Not rated</option>
                  {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
              </label>
            </div>

            <h2 className="h-section mt-8">Overview</h2>
            {!ready && movie.overview
              ? <details className="mt-2"><summary>Show synopsis</summary>{movie.overview}</details>
              : library.settings.noSpoilers && !reveal && movie.overview
              ? <p className="mt-2 text-muted">Hidden by no-spoiler mode. <button type="button" className="cursor-pointer text-accent-soft underline" onClick={() => setReveal(true)}>Show synopsis</button></p>
              : <p className="mt-2 max-w-3xl leading-relaxed text-white/80">{movie.overview || "No overview is available."}</p>}
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <dl className="panel grid gap-4 p-6 sm:grid-cols-2">
            {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs uppercase text-muted">{k}</dt><dd className="mt-1 text-sm">{v}</dd></div>)}
          </dl>
          <section className="panel p-6" aria-labelledby="watch-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="watch-heading" className="font-display text-lg font-bold">Where to watch</h2>
              <select className="field !w-auto" disabled={!ready} aria-label="Streaming region" value={region} onChange={(e) => saveSettings({ ...library.settings, region: e.target.value })}>
                {REGIONS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </div>
            {error ? <ErrorState message={"Streaming options unavailable. " + error} onRetry={retry} />
              : !ready || movie.region !== region ? <Spinner label="Checking streaming services" />
              : hasProviders ? (
              <>
                <Providers_ title="Stream" list={providers.stream} />
                <Providers_ title="Rent" list={providers.rent} />
                <Providers_ title="Buy" list={providers.buy} />
                <p className="mt-4 text-xs text-muted">Availability from JustWatch via TMDB and may change. Film Picker doesn't stream movies.
                  {providers.link && <> <a className="text-accent-soft underline" href={providers.link} target="_blank" rel="noreferrer">See options on TMDB</a></>}</p>
              </>
            ) : <p className="mt-4 text-sm text-muted">No streaming information is listed for this region.</p>}
          </section>
        </div>

        {movie.cast.length > 0 && (
          <section className="mt-12">
            <h2 className="h-section">Cast</h2>
            <ul className="rail" tabIndex={0} aria-label="Cast">
              {movie.cast.map((p) => (
                <li key={`${p.id}-${p.role}`} className="!basis-32">
                  {p.profilePath ? <img src={img(p.profilePath, "w185")!} alt="" loading="lazy" className="aspect-[2/3] w-full rounded-lg object-cover" /> : <div className="grid aspect-[2/3] place-items-center rounded-lg bg-raised text-3xl text-accent-soft">{p.name[0]}</div>}
                  <p className="mt-2 text-sm font-semibold">{p.name}</p>
                  <p className="text-xs text-muted">{p.role}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div id="similar" className="scroll-mt-20">
          {([["Similar movies", movie.similar], ["Recommended movies", movie.recommended]] as const).map(([title, list]) => list.length > 0 && (
            <section key={title} className="mt-10">
              <h2 className="h-section">{title}</h2>
              <div className="rail">{list.map((m) => <MovieCard key={m.id} movie={m} reason={`Linked to ${movie.title}`} />)}</div>
            </section>
          ))}
        </div>
      </div>
      {trailer && movie.trailerKey && <TrailerModal videoKey={movie.trailerKey} title={movie.title} onClose={() => setTrailer(false)} />}
    </article>
  );
}
