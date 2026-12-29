import { applyHistory, languageName, moodGenres, weightedRating } from "./ranking";
import { movieList } from "./tmdb";
import { GENRE_NAMES } from "./constants";
import type { Movie, Recommendation } from "./types";
import type { History, Participant } from "./validation";

/** How well one person is served by a film, 0-1. */
export function personFit(m: Movie, p: Participant) {
  if (p.avoidGenres.some((g) => m.genreIds.includes(g))) return 0;
  const wanted = [...new Set([...p.genres, ...moodGenres(p.moods)])];
  const genre = wanted.length ? Math.min(m.genreIds.filter((g) => wanted.includes(g)).length / Math.min(wanted.length, 2), 1) : 0.7;
  const language = p.languages.length ? (p.languages.includes(m.language) ? 1 : 0) : 0.7;
  return genre * 0.7 + language * 0.3;
}

/** The least-happy person counts most, so nobody gets steamrolled. */
export function groupScore(m: Movie, people: Participant[]) {
  const fits = people.map((p) => personFit(m, p));
  const fairness = 0.6 * Math.min(...fits) + 0.4 * (fits.reduce((a, b) => a + b, 0) / fits.length);
  const quality = Math.max(0, Math.min(1, (weightedRating(m.rating, m.voteCount) - 5) / 3.5));
  return fairness * 0.75 + quality * 0.25;
}

export function groupReasons(movie: Movie, people: Participant[]) {
  let matches = 0;
  const details = people.map(person => {
    const genres = [...person.genres, ...moodGenres(person.moods)];
    const shared = movie.genreIds.filter(id => genres.includes(id)).map(id => GENRE_NAMES[id]);
    const language = person.languages.includes(movie.language) ? languageName(movie.language) : null;
    const why = [...shared, language].filter(Boolean).join(" · ");
    if (why) matches++;
    const fallback = genres.length || person.languages.length ? "compromise pick" : "open to any genre or language";
    return `${person.name} · ${why || fallback}`;
  });
  const anyChoices = people.some(p => p.genres.length || p.moods.length || p.languages.length);
  const summary = matches ? `Matches picks from ${matches} of ${people.length}` :
    anyChoices ? "Group compromise" : "Open group search";
  return [summary, ...details];
}

export async function recommendTogether(people: Participant[], history: History): Promise<Recommendation[]> {
  const avoid = new Set(people.flatMap((p) => p.avoidGenres));
  const queries: Record<string, string | null>[] = [{ with_genres: null, with_original_language: null }];
  for (const p of people) {
    const genres = (p.genres.length ? p.genres : moodGenres(p.moods)).filter((g) => !avoid.has(g));
    if (genres.length || p.languages.length) {
      queries.push({ with_genres: genres.join("|") || null, with_original_language: p.languages[0] ?? null });
    }
  }
  const lists = await Promise.all(queries.map((q) => movieList("/discover/movie", {
    ...q, without_genres: [...avoid].join(",") || null, include_adult: false,
    "vote_count.gte": 200, "vote_average.gte": 6, sort_by: "popularity.desc",
  })));
  const pool = new Map(lists.flatMap((l) => l.movies).map((m) => [m.id, m]));
  const allowed = applyHistory([...pool.values()], history).filter((m) => !m.genreIds.some((g) => avoid.has(g)));
  return allowed
    .map((m) => ({
      ...m,
      score: groupScore(m, people),
      reasons: groupReasons(m, people),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
}
