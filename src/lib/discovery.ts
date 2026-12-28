import { MOODS, type MoodKey } from "./constants";
import { applyHistory, moodGenres, rank, type Candidate } from "./ranking";
import { movieList, tmdb, toMovie } from "./tmdb";
import type { Movie, Recommendation } from "./types";
import type { Criteria, History } from "./validation";

const today = () => new Date().toISOString().slice(0, 10);

/** Translates validated criteria into /discover/movie parameters. */
export function discoverParams(c: Criteria, language: string | null, keywordIds: number[] = [], excludeKeywordIds: number[] = []) {
  const genres = c.genres.length ? c.genres : moodGenres(c.moods);
  const p: Record<string, string | number | boolean | null> = {
    ...(c.streaming && {
      watch_region: c.streaming.region,
      with_watch_providers: c.streaming.id,
      with_watch_monetization_types: "flatrate|free|ads",
    }),
    include_adult: c.includeAdult,
    include_video: false,
    sort_by: "popularity.desc",
    "vote_count.gte": 50,
    with_genres: genres.join("|") || null,
    without_genres: c.excludeGenres.join(",") || null,
    with_original_language: language,
    "primary_release_date.gte": c.yearFrom ? `${c.yearFrom}-01-01` : null,
    "primary_release_date.lte": c.yearTo && c.yearTo < Number(today().slice(0, 4)) ? `${c.yearTo}-12-31` : today(),
    "vote_average.gte": c.minRating || null,
    "with_runtime.gte": c.runtimeMin,
    "with_runtime.lte": c.runtimeMax,
    with_keywords: keywordIds.join("|") || null,
    without_keywords: excludeKeywordIds.join(",") || null,
  };
  if (c.runtimeMax !== null && c.runtimeMax <= 45) p["vote_count.gte"] = 10;
  if (c.popularity === "popular") p["vote_count.gte"] = 500;
  if (c.popularity === "toprated") { p.sort_by = "vote_average.desc"; p["vote_count.gte"] = 500; }
  if (c.popularity === "hidden") {
    p.sort_by = "vote_average.desc";
    p["vote_count.gte"] = 100;
    p["vote_count.lte"] = 2500;
    p["vote_average.gte"] = Math.max(c.minRating, 7);
  }
  if (c.popularity === "new") {
    const start = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    p["primary_release_date.gte"] = start;
    p["vote_count.gte"] = 20;
  }
  return p;
}

/** Hard filters. Applied to every candidate, including ones from similar-movie lists. */
export function passes(m: Movie, c: Criteria) {
  const y = m.releaseDate ? Number(m.releaseDate.slice(0, 4)) : null;
  if (!c.includeAdult && m.adult) return false;
  if (c.excludeGenres.some((g) => m.genreIds.includes(g))) return false;
  if (c.genres.length && !c.genres.some((g) => m.genreIds.includes(g))) return false;
  if (c.languages.length && !c.languages.includes(m.language)) return false;
  if (c.minRating && m.rating < c.minRating) return false;
  if (c.yearFrom && (!y || y < c.yearFrom)) return false;
  if (c.yearTo && (!y || y > c.yearTo)) return false;
  if (m.releaseDate && m.releaseDate > today()) return false;
  if (c.popularity === "hidden" && (m.voteCount < 100 || m.voteCount > 2500 || m.rating < 7)) return false;
  return true;
}

async function keywordIds(names: string[]) {
  const found = await Promise.all(names.slice(0, 6).map(async (name) => {
    try {
      const data = await tmdb("/search/keyword", { query: name }, 86400);
      const results: { id: number; name: string }[] = data.results ?? [];
      const hit = results.find((k) => k.name.toLowerCase() === name.toLowerCase()) ?? results[0];
      return hit ? { id: hit.id, name: hit.name } : null;
    } catch { return null; }
  }));
  return found.filter((k): k is { id: number; name: string } => !!k);
}

async function gather(c: Criteria) {
  const themes = [...new Set([...c.keywords, ...c.moods.flatMap((m) => [...(MOODS[m as MoodKey]?.keywords ?? [])])])];
  const [wanted, unwanted] = await Promise.all([keywordIds(themes), keywordIds(c.excludeKeywords)]);
  const exclude = unwanted.map((k) => k.id);
  const pool = new Map<number, Candidate>();
  const available = new Set<number>();
  const add = (movies: Movie[], keyword?: string, seed?: string) => {
    for (const movie of movies) {
      if (c.streaming && !seed) available.add(movie.id);
      const entry = pool.get(movie.id) ?? { ...movie, matchedKeywords: [], similarTo: [] };
      if (keyword && !entry.matchedKeywords.includes(keyword)) entry.matchedKeywords.push(keyword);
      if (seed && !entry.similarTo.includes(seed)) entry.similarTo.push(seed);
      pool.set(movie.id, entry);
    }
  };

  const languages: (string | null)[] = c.languages.length ? c.languages : [null];
  const jobs: Promise<void>[] = [];
  for (const language of languages) {
    for (const page of [1, 2]) {
      jobs.push(movieList("/discover/movie", { ...discoverParams(c, language, [], exclude), page }, c.includeAdult).then((r) => add(r.movies)));
    }
  }
  // One query per theme, so we know which theme each film actually matched.
  for (const keyword of wanted.slice(0, 4)) {
    for (const language of languages.slice(0, 2)) {
      jobs.push(movieList("/discover/movie", discoverParams(c, language, [keyword.id], exclude), c.includeAdult)
        .then((r) => add(r.movies, keyword.name)));
    }
  }

  const missingTitles: string[] = [];
  const seedIds: number[] = [];
  const excluded = new Set<number>();
  for (const title of c.similarTo) {
    const search = await movieList("/search/movie", { query: title, include_adult: false });
    const seed = search.movies[0];
    if (!seed) { missingTitles.push(title); continue; }
    seedIds.push(seed.id);
    for (const kind of ["recommendations", "similar"]) {
      jobs.push(movieList(`/movie/${seed.id}/${kind}`).then((r) => add(r.movies, undefined, seed.title)));
    }
  }
  await Promise.all(jobs);

  // Only discover queries are filtered by service. A seed match must also
  // appear in a filtered list, regardless of which request finished first.
  if (c.streaming) {
    for (const id of pool.keys()) if (!available.has(id)) pool.delete(id);
  }

  // Similar-movie lists ignore discover filters, so remove excluded themes there too.
  if (exclude.length) {
    const fromSeeds = [...pool.values()].filter((m) => m.similarTo.length).slice(0, 30);
    await Promise.all(fromSeeds.map(async (m) => {
      const data = await tmdb(`/movie/${m.id}/keywords`, {}, 86400);
      if ((data.keywords ?? []).some((k: { id: number }) => exclude.includes(k.id))) excluded.add(m.id);
    }));
  }
  for (const id of [...seedIds, ...excluded]) pool.delete(id);
  return { pool: [...pool.values()], missingTitles };
}

async function withRuntime(candidates: Candidate[], c: Criteria) {
  const checked = await Promise.all(candidates.map(async (m) => {
    try {
      const d = await tmdb(`/movie/${m.id}`, {}, 86400);
      return { ...m, runtime: toMovie(d).runtime ?? null };
    } catch { return { ...m, runtime: null }; }
  }));
  return checked.filter((m) => m.runtime !== null &&
    (c.runtimeMin === null || m.runtime >= c.runtimeMin) && (c.runtimeMax === null || m.runtime <= c.runtimeMax));
}

const RELAXATIONS: [string, (c: Criteria) => boolean, (c: Criteria) => Criteria][] = [
  ["runtime", (c) => c.runtimeMin !== null || c.runtimeMax !== null, (c) => ({ ...c, runtimeMin: null, runtimeMax: null })],
  ["minimum rating", (c) => c.minRating > 0, (c) => ({ ...c, minRating: 0 })],
  ["release years", (c) => c.yearFrom !== null || c.yearTo !== null, (c) => ({ ...c, yearFrom: null, yearTo: null })],
  ["popularity preference", (c) => c.popularity !== "any", (c) => ({ ...c, popularity: "any" })],
];

export interface DiscoveryResult {
  movies: Recommendation[];
  relaxed: string[];
  missingTitles: string[];
  hiddenByHistory: number;
}

export function unseenInChat<T extends { id: number }>(items: T[], shown: number[]) {
  const seen = new Set(shown);
  return items.filter(item => !seen.has(item.id));
}

export async function recommend(criteria: Criteria, history: History, limit = 12, shown: number[] = []): Promise<DiscoveryResult> {
  let c = criteria;
  const relaxed: string[] = [];
  let step = 0;
  for (;;) {
    const { pool, missingTitles } = await gather(c);
    const filtered = unseenInChat(pool, shown).filter((m) => passes(m, c));
    let fresh = applyHistory(filtered, history);
    // "Recently shown" is a soft preference: bring those back before giving up.
    if (!fresh.length && filtered.length && history.avoidRecent) fresh = applyHistory(filtered, { ...history, avoidRecent: false });
    const hiddenByHistory = filtered.length - fresh.length;

    if (fresh.length && (c.runtimeMin !== null || c.runtimeMax !== null)) {
      const shortlist = rank(fresh, c, history, 36).map((r) => fresh.find((m) => m.id === r.id)!);
      fresh = await withRuntime(shortlist, c);
    }
    if (fresh.length) return { movies: rank(fresh, c, history, limit), relaxed, missingTitles, hiddenByHistory };

    // Genres, languages and exclusions are never loosened.
    while (step < RELAXATIONS.length && !RELAXATIONS[step][1](c)) step++;
    if (step >= RELAXATIONS.length) return { movies: [], relaxed, missingTitles, hiddenByHistory };
    relaxed.push(RELAXATIONS[step][0]);
    c = RELAXATIONS[step][2](c);
    step++;
  }
}
