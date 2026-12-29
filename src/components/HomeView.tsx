"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Dices, SlidersHorizontal, Users } from "lucide-react";
import { GENRES, img } from "@/lib/constants";
import { handOffPrompt } from "@/lib/chat";
import { api } from "@/lib/client";
import { forYou } from "@/lib/personalize";
import { features, moodPicks } from "@/lib/spotlight";
import type { HomeData, ShelfKey } from "@/lib/catalogue";
import type { Movie, SavedMovie } from "@/lib/types";
import { MovieCard } from "./MovieCard";
import { Spotlight } from "./Spotlight";
import { useLibrary } from "./Providers";
import { CardSkeletons, ErrorState } from "./States";

function Collection({ name, title, movies, more, onLoaded }: {
  name: ShelfKey; title: string; movies: Movie[] | null; more?: string;
  onLoaded: (name: ShelfKey, movies: Movie[]) => void;
}) {
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = movies === null || (!movies.length && attempt > 0);

  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    let active = true;
    api<{ movies: Movie[] }>("/api/home?shelf=" + name, { signal: controller.signal })
      .then(data => {
        if (!active) return;
        if (!Array.isArray(data.movies)) throw new Error("Invalid collection");
        setAttempt(0);
        onLoaded(name, data.movies);
      })
      .catch(() => { if (active) setError("Couldn’t load " + title + ". Check your connection and try again."); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [name, title, onLoaded, pending, attempt]);

  const retry = () => { setError(""); setAttempt(count => count + 1); };
  if (movies?.length) return <Shelf title={title} movies={movies} more={more} />;
  return (
    <section className="shelf" aria-label={title}>
      <h2 className="h-section mb-4">{title}</h2>
      {error ? <ErrorState message={error} onRetry={retry} /> : pending ?
        <CardSkeletons count={6} rail /> :
        <div className="collection-empty">
          <p role="status">No films in this collection right now.</p>
          <button type="button" className="btn btn-ghost" onClick={retry}>Refresh</button>
        </div>}
    </section>
  );
}

function Shelf({ title, movies, more }: { title: string; movies: ((Movie | SavedMovie) & { reason?: string })[]; more?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [near, setNear] = useState(title === "Trending this week" || !movies.length || movies.length <= 12);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const el = track.current;
    if (!el || near) return;
    if (!("IntersectionObserver" in window)) { setNear(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setNear(true); observer.disconnect(); }
    }, { rootMargin: "420px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [near, movies.length]);

  useEffect(() => {
    const el = track.current;
    if (!el || expanded) return;
    const update = () => setEdges({ start: el.scrollLeft < 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update);
    update();
    return () => { el.removeEventListener("scroll", update); observer.disconnect(); };
  }, [movies.length, expanded, near]);

  function page(direction: number) {
    const el = track.current!;
    el.scrollBy({ left: direction * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function moveInShelf(event: KeyboardEvent<HTMLDivElement>) {
    if (expanded || event.altKey || event.ctrlKey || event.metaKey || !(event.target instanceof HTMLAnchorElement)) return;
    const tile = event.target.closest(".movie-tile");
    if (!tile) return;
    const target = event.key === "ArrowRight" ? tile.nextElementSibling :
      event.key === "ArrowLeft" ? tile.previousElementSibling :
      event.key === "Home" ? track.current?.firstElementChild :
      event.key === "End" ? track.current?.lastElementChild : null;
    const link = target?.querySelector("a");
    if (!link) return;
    event.preventDefault();
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function skipShelf() {
    let next = track.current?.parentElement?.nextElementSibling;
    while (next) {
      const action = next.querySelector<HTMLElement>("a[href], button:enabled");
      if (action) { action.focus(); return; }
      next = next.nextElementSibling;
    }
  }

  if (!movies.length) return null;
  const scrollable = !edges.start || !edges.end;
  return (
    <section className="shelf" aria-label={title}>
      <div className="shelf-heading">
        <h2 className="h-section">{title}</h2>
        {more ? <Link className="all-link" href={more}>View all <ArrowUpRight size={15} /></Link>
          : (expanded || scrollable) && <button className="all-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Show less" : "View all"}</button>}
        {!expanded && scrollable && <div className="hidden gap-2 sm:flex">
          <button className="stepper" disabled={edges.start} onClick={() => page(-1)} aria-label={`Previous in ${title}`}><ChevronLeft /></button>
          <button className="stepper" disabled={edges.end} onClick={() => page(1)} aria-label={`Next in ${title}`}><ChevronRight /></button>
        </div>}
      </div>
      <button className="skip-shelf sr-only focus:not-sr-only" type="button" onClick={skipShelf}>Skip {title}</button>
      <div ref={track} onKeyDown={moveInShelf} className={expanded ? "grid-movies" : "rail"}>
        {!near && !expanded ? Array.from({ length: 6 }, (_, i) =>
          <div aria-hidden="true" key={i} className="shelf-space rounded-lg bg-raised" />) : movies.map(movie => <MovieCard key={movie.id} movie={movie} reason={movie.reason} />)}
      </div>
    </section>
  );
}

function Finder() {
  const router = useRouter();
  const { ready, user } = useLibrary();
  const [prompt, setPrompt] = useState("");
  return (
    <div className="hero-intro">
      <h1><span>What to watch</span> <em>tonight?</em></h1>
      <form className="finder" onSubmit={e => {
        e.preventDefault();
        const q = prompt.trim();
        if (!ready || q.length === 1) return;
        if (!q) { router.push("/discover"); return; }
        handOffPrompt(q, user?.id ?? "guest");
        setPrompt("");
        router.push("/assistant");
      }}>
        <input aria-label="Describe the movie you want" placeholder="Try a comedy…" minLength={2} maxLength={600}
          value={prompt} onChange={e => setPrompt(e.target.value)} />
        <button className="btn btn-primary" disabled={!ready || prompt.trim().length === 1}><span>Find films</span><ArrowRight size={18} /></button>
      </form>
      <nav className="finder-links" aria-label="More ways to choose">
        <Link href="/roulette"><Dices size={17} />Surprise me</Link>
        <Link href="/discover#filters"><SlidersHorizontal size={16} />Filters</Link>
        <Link prefetch={false} href="/film-suggestions">Tonight’s shortlist <ArrowUpRight size={15} /></Link>
      </nav>
    </div>
  );
}

export function HomeView({ initial }: { initial: HomeData }) {
  const { library, ready } = useLibrary();
  const [data, setData] = useState(initial);
  const onLoaded = useCallback((key: ShelfKey, movies: Movie[]) => {
    setData(previous => ({ ...previous, [key]: movies }));
  }, []);
  const picks = useMemo(() => ready
    ? forYou(Object.values(data).flatMap(list => list ?? []), library, new Date().toISOString().slice(0, 10)) : [], [data, library, ready]);

  return (
    <>
      <div className="shell home-hero">
        <Finder />
        <Spotlight />
      </div>
      <div className="shell home-shelves" id="explore">
        <section className="group-invite" aria-labelledby="group-title">
          <div className="group-art" aria-hidden="true">
            {[features[1], features[4], features[3]].map(film => (
              <img key={film.id} src={img(film.posterPath, "w154")!} width="64" height="96" loading="lazy" alt="" />
            ))}
          </div>
          <div className="group-copy">
            <h2 id="group-title" className="h-section">Choosing as a group?</h2>
            <p>Add 2–6 people. Pick the genres each person likes or wants to skip.</p>
          </div>
          <div className="group-links">
            <Link href="/together" className="btn btn-ghost"><Users size={17} />Pick together <ArrowRight size={16} /></Link>
            <Link href="/compare">Compare films</Link>
          </div>
        </section>
        <Collection name="trending" title="Trending this week" movies={data.trending} onLoaded={onLoaded} />

        <section aria-label="Pick a mood">
          <div className="shelf-heading">
            <h2 className="h-section">Pick a mood</h2>
            <Link className="all-link" href="/discover">All filters <SlidersHorizontal size={15} /></Link>
          </div>
          <div className="mood-grid">
            {moodPicks.map(m => (
              <Link key={m.label} href={`/assistant?q=${encodeURIComponent(m.prompt)}`} className="mood-still">
                <img src={img(m.image, "w300")!} srcSet={`${img(m.image, "w300")} 300w, ${img(m.image, "w780")} 780w`} sizes="(max-width: 759px) 46vw, 24vw" alt="" loading="lazy" />
                <span>{m.label}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="shortlists">
          <h2 className="h-section">Our lists</h2>
          <div className="guide-links">
            <Link prefetch={false} href="/film-suggestions">Five picks for tonight <ArrowUpRight /></Link>
            <Link prefetch={false} href="/film-suggestions/hindi-comedies">Hindi comedies <ArrowUpRight /></Link>
            <Link prefetch={false} href="/film-suggestions/family-movies">Family movie night <ArrowUpRight /></Link>
            <Link href="/assistant?q=Comedies%20under%2090%20minutes">Short comedies <ArrowUpRight /></Link>
          </div>
        </section>
        <Shelf title="Picked for you" movies={picks} />
        {ready && <Shelf title="From your watchlist" movies={library.watchlist.slice(0, 12)} more="/watchlist" />}
        <Collection name="hidden" title="Hidden gems" movies={data.hidden} more="/discover?preset=hidden" onLoaded={onLoaded} />
        <Collection name="popular" title="Popular in India" movies={data.popular} onLoaded={onLoaded} />
        <Collection name="short" title="Under 90 minutes" movies={data.short} onLoaded={onLoaded} />
        <Collection name="topRated" title="Top rated" movies={data.topRated} more="/discover?preset=toprated" onLoaded={onLoaded} />
        <Collection name="upcoming" title="Coming soon" movies={data.upcoming} onLoaded={onLoaded} />
        <section aria-label="Browse by genre">
          <h2 className="h-section mb-4">Browse by genre</h2>
          <div className="genre-directory">
            {GENRES.map(g => <Link key={g.id} href={`/discover?genre=${g.id}`}>{g.name}<ArrowUpRight size={15} /></Link>)}
          </div>
        </section>
      </div>
    </>
  );
}
