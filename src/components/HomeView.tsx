"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Clapperboard, Dices, SlidersHorizontal, Users } from "lucide-react";
import { GENRES, img } from "@/lib/constants";
import { handOffPrompt } from "@/lib/chat";
import { api } from "@/lib/client";
import { forYou } from "@/lib/personalize";
import { moodPicks } from "@/lib/spotlight";
import type { Movie, SavedMovie } from "@/lib/types";
import { MovieCard } from "./MovieCard";
import { Spotlight } from "./Spotlight";
import { useLibrary } from "./Providers";
import { CardSkeletons, ErrorState } from "./States";

type Home = Record<"trending" | "popular" | "topRated" | "upcoming" | "hidden" | "short", Movie[]>;

function Shelf({ title, movies, more }: { title: string; movies: (Movie | SavedMovie)[]; more?: string }) {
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
      <div ref={track} className={expanded ? "grid-movies" : "rail"}>
        {!near && !expanded ? <div aria-hidden="true" className="shelf-space" /> : movies.map(movie => <MovieCard key={movie.id} movie={movie} />)}
      </div>
    </section>
  );
}

function Finder() {
  const router = useRouter();
  const { ready, user } = useLibrary();
  const [prompt, setPrompt] = useState("");
  return (
    <form className="finder" onSubmit={e => {
      e.preventDefault();
      const q = prompt.trim();
      if (!ready || q.length === 1) return;
      handOffPrompt(q, user?.id ?? "guest");
      setPrompt("");
      router.push("/assistant");
    }}>
      <Clapperboard size={23} aria-hidden="true" className="text-accent" />
      <input aria-label="Describe the movie you want" placeholder="What do you feel like watching?" minLength={2} maxLength={600}
        value={prompt} onChange={e => setPrompt(e.target.value)} />
      <Link href="/discover" className="finder-link" aria-label="Filters"><SlidersHorizontal size={17} /><span>Filters</span></Link>
      <Link href="/roulette" className="finder-link" aria-label="Surprise me"><Dices size={19} /><span>Surprise me</span></Link>
      <button className="btn btn-primary" disabled={!ready || prompt.trim().length === 1} aria-label="Find films"><span>Find films</span><ArrowRight size={18} /></button>
    </form>
  );
}

export function HomeView({ initial }: { initial: Home | null }) {
  const { library, ready } = useLibrary();
  const [data, setData] = useState<Home | null>(initial);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    const controller = new AbortController();
    setError("");
    api<Home>("/api/home", { signal: controller.signal }).then(setData).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, []);
  useEffect(() => { if (!initial) return load(); }, [load, initial]);

  const picks = useMemo(() => data && ready
    ? forYou(Object.values(data).flat(), library, new Date().toISOString().slice(0, 10)) : [], [data, library, ready]);

  return (
    <>
      <h1 className="sr-only">Film Picker: Find a movie to watch tonight</h1>
      <Spotlight />
      <div className="shell home-shelves" id="explore">
        <Finder />
        <nav className="quick-routes" aria-label="Film shortcuts">
          <Link prefetch={false} href="/film-suggestions">Tonight’s shortlist <ArrowUpRight /></Link>
          <Link href="/assistant?q=Comedies%20under%2090%20minutes">Short comedies <ArrowUpRight /></Link>
          <Link href="/together">Pick together <ArrowUpRight /></Link>
        </nav>
        {error ? <ErrorState message={error} onRetry={load} /> : data ?
          <Shelf title="Trending this week" movies={data.trending} /> :
          <section><h2 className="h-section mb-4">Trending this week</h2><CardSkeletons count={6} rail /></section>}

        <section aria-label="Pick a mood">
          <div className="shelf-heading">
            <h2 className="h-section">Pick a mood</h2>
            <Link className="all-link" href="/discover">All filters <SlidersHorizontal size={15} /></Link>
          </div>
          <div className="mood-grid">
            {moodPicks.map(m => (
              <Link key={m.label} href={`/assistant?q=${encodeURIComponent(m.prompt)}`} className="mood-still">
                <img src={img(m.image, "w300")!} srcSet={`${img(m.image, "w300")} 300w, ${img(m.image, "w780")} 780w`} sizes="(max-width: 760px) 44vw, 16vw" alt="" loading="lazy" />
                <span>{m.label}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="shortlists">
          <p className="eyebrow">From the editor</p>
          <h2 className="h-section">Three ways to pick tonight’s film</h2>
          <div className="guide-links">
            <Link prefetch={false} href="/film-suggestions">Five picks for tonight <ArrowUpRight /></Link>
            <Link prefetch={false} href="/film-suggestions/hindi-comedies">Hindi comedies <ArrowUpRight /></Link>
            <Link prefetch={false} href="/film-suggestions/family-movies">Family movie night <ArrowUpRight /></Link>
          </div>
        </section>
        <Shelf title="Picked for you" movies={picks} />
        {ready && <Shelf title="From your watchlist" movies={library.watchlist.slice(0, 12)} more="/watchlist" />}
        {data && <Shelf title="Hidden gems" movies={data.hidden} more="/discover?preset=hidden" />}
        <section className="group-invite">
          <Users size={30} className="text-accent" />
          <div>
            <h2 className="h-section">Making it a movie night?</h2>
            <p className="mt-1 text-sm text-muted">Find a film that works for everyone, or compare your finalists.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/compare" className="btn btn-ghost">Compare films</Link>
            <Link href="/together" className="btn btn-primary">Pick together <ArrowRight size={16} /></Link>
          </div>
        </section>
        {data && <>
          <Shelf title="Popular in India" movies={data.popular} />
          <Shelf title="Under 90 minutes" movies={data.short ?? []} />
          <Shelf title="Top rated" movies={data.topRated} more="/discover?preset=toprated" />
          <Shelf title="Coming soon" movies={data.upcoming} />
        </>}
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
