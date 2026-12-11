"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { GENRES, img } from "@/lib/constants";
import { api } from "@/lib/client";
import type { Movie } from "@/lib/types";
import { MovieCard } from "./MovieCard";
import { CardSkeletons, ErrorState } from "./States";

export const EXAMPLE_PROMPTS = [
  "Find me a mind-blowing psychological thriller.",
  "I want a feel-good movie for tonight.",
  "Suggest an underrated science-fiction masterpiece.",
  "Find a romantic movie with a beautiful ending.",
];

type Home = Record<"trending" | "popular" | "topRated" | "upcoming" | "hidden", Movie[]>;

const HOW_IT_WORKS = [
  ["Search by filters", "Choose genres, language, release years, runtime and a minimum rating. Moods are our own mapping to genres and keywords, because TMDB has no mood data."],
  ["Search by sentence", "Write what you want in plain words. Gemini turns it into the same filters. It never picks films: titles, ratings and dates come from TMDB."],
  ["See why a film matched", "Each result lists the reasons it was picked, taken from its TMDB record, such as genre, language and tagged themes."],
  ["Save it or let us pick", "The watchlist works without an account and syncs when you sign in. Movie Roulette chooses one film from your filters."],
];

export function HomeView() {
  const router = useRouter();
  const [data, setData] = useState<Home | null>(null);
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    setError("");
    api<Home>("/api/home").then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const ask = (text: string) => {
    if (text.trim().length < 2) return;
    setSending(true);
    router.push(`/assistant?q=${encodeURIComponent(text.trim())}`);
  };

  const backdrop = data?.trending.find((m) => m.backdropPath);
  const posters = data?.trending.filter((m) => m.posterPath).slice(0, 3) ?? [];

  const rows: [string, Movie[] | undefined, string][] = [
    ["Trending this week", data?.trending, ""],
    ["Popular right now", data?.popular, "/discover?preset=popular"],
    ["Top rated", data?.topRated, "/discover?preset=toprated"],
    ["Hidden gems", data?.hidden, "/discover?preset=hidden"],
    ["Coming soon", data?.upcoming, ""],
  ];

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-line">
        {backdrop && <img src={img(backdrop.backdropPath, "w1280")!} alt="" className="absolute inset-0 -z-20 size-full object-cover" />}
        <div className="absolute inset-0 -z-10 bg-ink/80" />
        <div className="shell grid items-center gap-10 py-16 lg:grid-cols-[1.3fr_1fr] lg:py-24">
          <div>
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">Find a movie to watch tonight.</h1>
            <p className="mt-6 max-w-xl text-lg text-white/75">
              Filter by genre, mood, language, runtime and rating, or describe what you want in a sentence. Every result comes from TMDB, with trailers and where to stream it in your region.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/discover" className="btn btn-primary !px-6">Find a movie</Link>
              <a href="#explore" className="btn btn-ghost !px-6">Browse trending</a>
            </div>
          </div>
          {posters.length > 0 && (
            <ul className="hidden grid-cols-3 gap-3 lg:grid" aria-label="Trending posters">
              {posters.map((m) => (
                <li key={m.id}>
                  <Link href={`/movie/${m.id}`} aria-label={m.title}><img src={img(m.posterPath, "w342")!} alt={`${m.title} poster`} className="aspect-[2/3] w-full rounded-lg border border-line object-cover" /></Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="shell mt-12" aria-labelledby="ai-heading">
        <div className="panel p-6 sm:p-10">
          <div className="max-w-2xl">
            <h2 id="ai-heading" className="h-page">Describe what you want</h2>
            <p className="mt-3 text-muted">Write a sentence like the examples below. The AI turns it into search filters, and every film shown comes from TMDB.</p>
            <form className="mt-6 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); ask(prompt); }}>
              <input className="field flex-1" value={prompt} maxLength={600} onChange={(e) => setPrompt(e.target.value)} aria-label="Describe the movie you want" placeholder="A slow-burn mystery set somewhere cold" />
              <button className="btn btn-primary" disabled={sending || prompt.trim().length < 2}>
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}Ask AI
              </button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((p) => <button type="button" key={p} className="chip text-left" onClick={() => ask(p)}>{p}</button>)}
            </div>
          </div>
        </div>
      </section>

      <div id="explore" className="shell scroll-mt-20">
        {error ? <div className="mt-12"><ErrorState message={error} onRetry={load} /></div> : rows.map(([title, movies, more]) => (
          (!data || movies!.length > 0) && (
            <section key={title} className="mt-12">
              <div className="flex items-end justify-between gap-3">
                <h2 className="h-section">{title}</h2>
                {more && <Link href={more} className="text-sm text-accent-soft hover:underline">See more</Link>}
              </div>
              {data ? <div className="rail">{movies!.map((m) => <MovieCard key={m.id} movie={m} />)}</div> : <CardSkeletons count={6} rail />}
            </section>
          )
        ))}

        <section className="mt-14" aria-labelledby="genres-heading">
          <h2 id="genres-heading" className="h-section">Browse by genre</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {GENRES.map((g) => (
              <Link key={g.id} href={`/discover?genre=${g.id}`} className="panel p-4 text-sm font-semibold transition-colors hover:border-accent">{g.name}</Link>
            ))}
          </div>
        </section>

        <section className="mt-16" aria-labelledby="how-heading">
          <h2 id="how-heading" className="h-section">How it works</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            {HOW_IT_WORKS.map(([title, text]) => (
              <div key={title} className="panel p-5">
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-2 text-sm text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
