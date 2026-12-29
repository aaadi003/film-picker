import { GENRE_NAMES, LANGUAGES, MOODS, type MoodKey } from "./constants";
import type { Movie, Recommendation } from "./types";
import type { Criteria, History } from "./validation";

/** Change these to tune the engine. They are renormalised over the signals that apply. */
export const WEIGHTS = {
  genre: 25, theme: 20, language: 15, rating: 15, preference: 10, quality: 10, period: 5, runtime: 5,
};
export type Weights = typeof WEIGHTS;

export interface Candidate extends Movie {
  /** Themes TMDB itself linked to this film (keyword query hits). */
  matchedKeywords: string[];
  /** Titles whose TMDB similar/recommended lists contain this film. */
  similarTo: string[];
}

/** Bayesian average so that a 10/10 from three votes does not beat a well-reviewed film. */
export function weightedRating(rating: number, votes: number, prior = 6.5, minVotes = 200) {
  return (votes * rating + minVotes * prior) / (votes + minVotes);
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function moodGenres(moods: string[]): number[] {
  return [...new Set(moods.flatMap((m) => [...(MOODS[m as MoodKey]?.genres ?? [])] as number[]))];
}

export function scoreMovie(m: Candidate, c: Criteria, h: History, weights: Weights = WEIGHTS) {
  const parts: Partial<Record<keyof Weights, number>> = {};
  const wanted = [...new Set([...c.genres, ...moodGenres(c.moods)])];
  if (wanted.length) {
    const target = c.genres.length ? c.genres : wanted;
    const hit = target.filter((g) => m.genreIds.includes(g)).length;
    parts.genre = clamp(hit / Math.min(target.length, 2));
  }
  if (c.keywords.length || c.moods.length || c.similarTo.length) {
    const kw = Math.min(m.matchedKeywords.length / 2, 1);
    parts.theme = Math.max(kw, m.similarTo.length ? 1 : 0);
  }
  if (c.languages.length) parts.language = c.languages.includes(m.language) ? 1 : 0;
  const adjusted = weightedRating(m.rating, m.voteCount);
  parts.rating = m.voteCount === 0 ? 0.3 : clamp((adjusted - 5) / 3.5);
  if (h.likedGenres.length && m.genreIds.length) {
    parts.preference = clamp(m.genreIds.filter((g) => h.likedGenres.includes(g)).length / m.genreIds.length);
  }
  const reach = clamp(Math.log10(m.voteCount + 1) / 4);
  parts.quality = c.popularity === "hidden" ? clamp(1 - reach + 0.25) : reach;
  if (c.yearFrom !== null || c.yearTo !== null) {
    const y = m.releaseDate ? Number(m.releaseDate.slice(0, 4)) : null;
    parts.period = y === null ? 0 : (c.yearFrom === null || y >= c.yearFrom) && (c.yearTo === null || y <= c.yearTo) ? 1 : 0;
  }
  if ((c.runtimeMin !== null || c.runtimeMax !== null) && m.runtime) {
    parts.runtime = (c.runtimeMin === null || m.runtime >= c.runtimeMin) && (c.runtimeMax === null || m.runtime <= c.runtimeMax) ? 1 : 0;
  }

  let total = 0;
  let max = 0;
  for (const key of Object.keys(parts) as (keyof Weights)[]) {
    total += parts[key]! * weights[key];
    max += weights[key];
  }
  let score = max ? total / max : 0;
  if (h.watched.includes(m.id)) score *= 0.6;
  if (h.recent.includes(m.id)) score *= 0.85;
  return score;
}

export function languageName(code: string) {
  return LANGUAGES.find(([id]) => id === code)?.[1] ?? code.toUpperCase();
}

// Use the effective filters after any relaxations. The first reason is the visible line.
export function explain(m: Candidate, c: Criteria, h: History): string[] {
  const reasons: string[] = [];
  const genre = c.genres.find(g => m.genreIds.includes(g) && GENRE_NAMES[g]);
  const language = c.languages.includes(m.language) ? languageName(m.language) : null;
  const runtime = m.runtime && (c.runtimeMin || c.runtimeMax) &&
    (!c.runtimeMin || m.runtime >= c.runtimeMin) && (!c.runtimeMax || m.runtime <= c.runtimeMax)
    ? `${m.runtime} min` : null;
  const year = Number(m.releaseDate?.slice(0, 4));
  const inPeriod = year && (c.yearFrom || c.yearTo) &&
    (!c.yearFrom || year >= c.yearFrom) && (!c.yearTo || year <= c.yearTo);
  const filters = [language, genre && GENRE_NAMES[genre], runtime, inPeriod && year].filter(Boolean);
  if (m.similarTo.length) reasons.push(`TMDB link to ${m.similarTo[0]}`);
  for (const mood of c.moods) {
    const info = MOODS[mood as MoodKey];
    const hit = info.genres.find(g => m.genreIds.includes(g));
    if (hit) {
      reasons.push(`${info.label} · ${GENRE_NAMES[hit]}`);
      break;
    }
  }
  if (filters.length) reasons.push(`Your pick · ${filters.join(" · ")}`);
  if (m.matchedKeywords.length) reasons.push(`TMDB tag · ${m.matchedKeywords[0]}`);
  if (c.streaming) reasons.push(`Your service in ${c.streaming.region} · TMDB listing`);
  if (c.popularity === "hidden" && m.voteCount >= 100 && m.voteCount <= 2500 && m.rating >= 7)
    reasons.push(`Hidden gems · ${m.voteCount.toLocaleString("en-US")} votes`);
  if (c.minRating > 0 && m.rating >= c.minRating && m.voteCount > 0)
    reasons.push(`${m.rating.toFixed(1)} meets your ${c.minRating}+ rating`);
  const liked = m.genreIds.find(g => h.likedGenres.includes(g) && GENRE_NAMES[g]);
  if (liked) reasons.push(`${GENRE_NAMES[liked]} · a genre you like`);
  if (c.popularity === "new" && year) reasons.push(`New releases search · ${year}`);
  if (["popular", "toprated"].includes(c.popularity) && m.voteCount >= 500)
    reasons.push(`${c.popularity === "popular" ? "Popular" : "Top rated"} search · ${m.voteCount.toLocaleString("en-US")} votes`);
  if (c.excludeGenres.length && m.genreIds.length && !c.excludeGenres.some(g => m.genreIds.includes(g)))
    reasons.push("Outside your excluded genres");
  if (!reasons.length) {
    if (c.keywords.length || c.moods.length || c.similarTo.length) reasons.push("Broader pick for your search");
    else if (m.voteCount > 0) reasons.push(`Open search · ${m.rating.toFixed(1)} on TMDB`);
    else reasons.push("Open search · no rating yet");
  }
  return reasons;
}

function similarity(a: Movie, b: Movie) {
  const union = new Set([...a.genreIds, ...b.genreIds]).size || 1;
  const overlap = a.genreIds.filter((g) => b.genreIds.includes(g)).length / union;
  const sameEra = a.releaseDate?.slice(0, 3) === b.releaseDate?.slice(0, 3) ? 0.2 : 0;
  return Math.min(1, overlap * 0.8 + sameEra);
}

/** Maximal marginal relevance: each pick is penalised for resembling earlier picks. */
export function diversify<T extends Movie & { score: number }>(items: T[], limit: number, penalty = 0.18): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (pool.length && out.length < limit) {
    let best = 0;
    let bestValue = -Infinity;
    pool.forEach((m, i) => {
      const value = m.score - penalty * (out.length ? Math.max(...out.map((o) => similarity(o, m))) : 0);
      if (value > bestValue) { bestValue = value; best = i; }
    });
    out.push(pool.splice(best, 1)[0]);
  }
  return out;
}

/** Drops anything the user asked not to see again. */
export function applyHistory<T extends { id: number }>(items: T[], h: History): T[] {
  const blocked = new Set<number>([
    ...(h.avoidWatched ? h.watched : []),
    ...(h.avoidRejected ? h.rejected : []),
    ...(h.avoidRecent ? h.recent : []),
  ]);
  return items.filter((m) => !blocked.has(m.id));
}

export function rank(candidates: Candidate[], c: Criteria, h: History, limit = 12): Recommendation[] {
  const scored = candidates.map((m) => {
    const { matchedKeywords: _k, similarTo: _s, ...movie } = m;
    return { ...movie, score: scoreMovie(m, c, h), reasons: explain(m, c, h) };
  });
  scored.sort((a, b) => b.score - a.score);
  return diversify(scored, limit);
}
