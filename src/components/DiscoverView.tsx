"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";
import { GENRE_NAMES, LANGUAGES, PERIODS, RUNTIMES, periodToYears, type PeriodKey, type RuntimeKey } from "@/lib/constants";
import { api } from "@/lib/client";
import { historyFrom } from "@/lib/library";
import type { Movie, Recommendation } from "@/lib/types";
import type { Criteria } from "@/lib/validation";
import { MovieCard, RecommendationCard } from "./MovieCard";
import { GenrePicker, LanguageSelect, MoodPicker, RatingSlider, ServicePicker, toggle } from "./Pickers";
import { useLibrary } from "./Providers";
import { CardSkeletons, EmptyState, ErrorState } from "./States";

const SORTS = { any: "No preference", popular: "Popular", hidden: "Hidden gems", new: "New releases", toprated: "Highly rated" } as const;
type Sort = keyof typeof SORTS;

interface Result { movies: Recommendation[]; relaxed: string[]; hiddenByHistory: number }

/** Paginated list used when arriving from a genre card or a "See more" link. */
function Browse({ genre, sort }: { genre: number | null; sort: Sort }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ movies: Movie[]; totalPages: number } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => setPage(1), [genre, sort]);
  const load = useCallback(() => {
    const controller = new AbortController();
    setError(""); setData(null);
    api<{ movies: Movie[]; totalPages: number }>(`/api/movies?sort=${sort}&page=${page}${genre ? `&genre=${genre}` : ""}`, { signal: controller.signal })
      .then(setData).catch((e) => { if (e.name !== "AbortError") setError(e.message); });
    return () => controller.abort();
  }, [genre, sort, page]);
  useEffect(load, [load]);

  const title = [sort === "any" ? "" : SORTS[sort], genre ? `${GENRE_NAMES[genre]} movies` : sort === "any" ? "Movies" : ""].filter(Boolean).join(" ");
  return (
    <section className="mb-12" aria-labelledby="browse-heading">
      <h2 id="browse-heading" className="h-section mb-4">{title}</h2>
      {error ? <ErrorState message={error} onRetry={load} />
        : !data ? <CardSkeletons />
          : !data.movies.length ? <EmptyState title="Nothing here">Try another genre.</EmptyState>
            : <div className="grid-movies">{data.movies.map((m) => <MovieCard key={m.id} movie={m} />)}</div>}
      {data && data.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-muted">Page {page} of {data.totalPages}</span>
          <button type="button" className="btn btn-ghost" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}

export function DiscoverView() {
  const params = useSearchParams();
  return <DiscoverForm key={params.toString()} />;
}

function DiscoverForm() {
  const router = useRouter();
  const params = useSearchParams();
  const genreParam = Number(params.get("genre")) || null;
  const preset = (params.get("preset") ?? "") as Sort;
  const browsing = genreParam !== null || Object.hasOwn(SORTS, preset);
  const { library, remember, ready } = useLibrary();

  const [genres, setGenres] = useState<number[]>([]);
  const [moods, setMoods] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [period, setPeriod] = useState<PeriodKey>("any");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [minRating, setMinRating] = useState(0);
  const [runtime, setRuntime] = useState<RuntimeKey>("any");
  const [popularity, setPopularity] = useState<Sort>("any");
  const [service, setService] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const results = useRef<HTMLDivElement>(null);
  const prefilled = useRef(false);

  useEffect(() => { if (genreParam) setGenres([genreParam]); if (Object.hasOwn(SORTS, preset)) setPopularity(preset); }, [genreParam, preset]);
  // Start from the saved preferences, once.
  useEffect(() => {
    if (!ready || prefilled.current) return;
    prefilled.current = true;
    if (browsing || params.has("clear")) return;
    const s = library.settings;
    setGenres(s.favoriteGenres); setMoods(s.favoriteMoods); setLanguages(s.preferredLanguages); setMinRating(s.minimumRating);
  }, [ready, browsing, library.settings, params]);

  const submit = async () => {
    setError("");
    const custom = period === "custom";
    const years = periodToYears(period, custom && from ? Number(from) : null, custom && to ? Number(to) : null);
    if ([years.from, years.to].some((y) => y !== null && (!Number.isInteger(y) || y < 1880 || y > 2100))) { setError("Years must be between 1880 and 2100."); return; }
    if (years.from && years.to && years.from > years.to) { setError("The start year must not be after the end year."); return; }
    const criteria: Partial<Criteria> = {
      streaming: service ? { id: service, region: library.settings.region } : undefined,
      genres, moods, languages, yearFrom: years.from, yearTo: years.to, minRating,
      runtimeMin: RUNTIMES[runtime].min, runtimeMax: RUNTIMES[runtime].max, popularity,
    };
    setLoading(true); setResult(null);
    setTimeout(() => results.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }), 50);
    try {
      const data = await api<Result>("/api/recommend", { body: { criteria, history: historyFrom(library) } });
      setResult(data);
      remember(data.movies.map((m) => m.id), "preferences");
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  };

  const reset = () => { if (browsing) { router.push("/discover?clear=1"); return; } setService(0); setGenres([]); setMoods([]); setLanguages([]); setPeriod("any"); setFrom(""); setTo(""); setMinRating(0); setRuntime("any"); setPopularity("any"); setResult(null); setError(""); };

  return (
    <div className="shell py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">Movie finder</p>
          <h1 className="h-page">Discover</h1>
          <p className="mt-2 text-muted">Start with a mood or genre. Narrow the list as much as you like.</p>
        </div>
        <Link href="/together" className="btn btn-ghost"><Users className="size-4" />Pick together</Link>
      </div>

      {browsing && <Browse genre={genreParam} sort={Object.hasOwn(SORTS, preset) ? preset : "any"} />}

      <form id="filters" className="discover-form panel space-y-7 p-5 sm:p-8" onSubmit={(e) => { e.preventDefault(); void submit(); }} aria-label="Movie preferences">
        {browsing && <h2 className="h-section">Narrow it down</h2>}
        <GenrePicker value={genres} onChange={setGenres} />
        <div>
          <MoodPicker value={moods} onChange={setMoods} />
          <p className="mt-2 text-xs text-muted">Each mood searches a mix of genres and themes.</p>
        </div>
        <details className="advanced-filters" open={Boolean(languages.length || minRating || preset)}>
          <summary>More filters <span>Language, runtime, streaming and more</span></summary>
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label" htmlFor="language">Language</label>
            <LanguageSelect id="language" value="" placeholder={languages.length ? "Add another language" : "Any language"} onChange={(v) => v && !languages.includes(v) && languages.length < 6 && setLanguages([...languages, v])} />
            <div className="mt-2 flex flex-wrap gap-2">
              {languages.map((l) => <button type="button" key={l} className="chip !text-xs" aria-pressed="true" onClick={() => setLanguages(toggle(languages, l))}>{LANGUAGES.find(([c]) => c === l)?.[1] ?? l.toUpperCase()} (remove)</button>)}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="period">Release year</label>
            <select id="period" className="field" value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>
              {Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {period === "custom" && (
              <div className="mt-2 flex gap-2">
                <input className="field" inputMode="numeric" maxLength={4} placeholder="From" aria-label="From year" value={from} onChange={(e) => setFrom(e.target.value.replace(/\D/g, ""))} />
                <input className="field" inputMode="numeric" maxLength={4} placeholder="To" aria-label="To year" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, ""))} />
              </div>
            )}
          </div>
          <div>
            <label className="label" htmlFor="runtime">Runtime</label>
            <select id="runtime" className="field" value={runtime} onChange={(e) => setRuntime(e.target.value as RuntimeKey)}>
              {Object.entries(RUNTIMES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <span className="label">Streaming service</span>
            <ServicePicker region={library.settings.region} value={service} onChange={setService} disabled={loading} />
            <p className="mt-2 text-xs text-muted">Subscription, free and ad-supported titles. <Link href="/profile" className="underline">Change region</Link></p>
          </div>
          <RatingSlider id="min-rating" value={minRating} onChange={setMinRating} />
          <div>
            <label className="label" htmlFor="popularity">Preference</label>
            <select id="popularity" className="field" value={popularity} onChange={(e) => setPopularity(e.target.value as Sort)}>
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        </details>
        <div className="discover-actions flex flex-wrap gap-3">
          <button className="btn btn-primary !px-8 text-base" disabled={loading || !ready}>{loading ? "Finding…" : "Find films"}</button>
          <button type="button" className="btn btn-ghost" disabled={loading} onClick={reset}>Reset filters</button>
        </div>
      </form>

      <div ref={results} className="scroll-mt-20 pt-10" aria-live="polite">
        {error && <ErrorState message={error} onRetry={submit} />}
        {loading && <CardSkeletons count={6} />}
        {result && (
          <section aria-labelledby="results-heading">
            <h2 id="results-heading" className="h-section">Your matches</h2>
            {result.relaxed.length > 0 && result.movies.length > 0 && <p className="mt-2 text-sm text-amber-200">Nothing matched everything, so we loosened: {result.relaxed.join(", ")}.</p>}
            {result.hiddenByHistory > 0 && <p className="mt-2 text-sm text-muted">{result.hiddenByHistory} you've seen, rejected or were just shown are hidden. <Link href="/profile" className="text-accent-soft underline">Change this</Link></p>}
            {result.movies.length
              ? <div className="mt-5 grid gap-4 lg:grid-cols-2">{result.movies.map((m) => <RecommendationCard key={m.id} movie={m} />)}</div>
              : <div className="mt-5"><EmptyState title="No matches">Try fewer genres, add another language or lower the rating.</EmptyState></div>}
          </section>
        )}
      </div>
    </div>
  );
}
