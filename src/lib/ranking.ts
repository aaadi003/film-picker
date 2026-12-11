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

/** Only states things that can be checked against the movie record. */
export function explain(m: Candidate, c: Criteria, h: History): string[] {
  const reasons: string[] = [];
  if (m.similarTo.length) reasons.push(`TMDB links it to ${m.similarTo.slice(0, 2).join(" and ")}`);
  const picked = c.genres.filter((g) => m.genreIds.includes(g)).map((g) => GENRE_NAMES[g]);
  if (picked.length) reasons.push(`Matches your genres: ${picked.join(", ")}`);
  for (const mood of c.moods) {
    const info = MOODS[mood as MoodKey];
    const hit = (info.genres as readonly number[]).filter((g) => m.genreIds.includes(g)).map((g) => GENRE_NAMES[g]);
    if (hit.length) {
      reasons.push(`${hit.join(" / ")} suits a ${info.label.toLowerCase()} mood`);
      break;
    }
  }
  if (m.matchedKeywords.length) reasons.push(`Tagged on TMDB: ${m.matchedKeywords.slice(0, 3).join(", ")}`);
  if (c.languages.includes(m.language)) {
    reasons.push(`In ${LANGUAGES.find(([code]) => code === m.language)?.[1] ?? m.language.toUpperCase()}`);
  }
  if (c.popularity === "hidden" && m.voteCount > 0) reasons.push(`Lesser known: ${m.rating.toFixed(1)} from ${m.voteCount.toLocaleString("en-US")} votes`);
  else if (m.voteCount >= 100 && m.rating >= Math.max(c.minRating, 7)) reasons.push(`Rated ${m.rating.toFixed(1)} on TMDB`);
  if (m.runtime && (c.runtimeMin !== null || c.runtimeMax !== null)) reasons.push(`Runs ${m.runtime} minutes`);
  if (m.genreIds.some((g) => h.likedGenres.includes(g))) reasons.push("Shares a genre with films you rated highly");
  if (!reasons.length) reasons.push("A well-regarded pick within your filters");
  return reasons.slice(0, 3);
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
