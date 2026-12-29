import { GENRE_NAMES } from "./constants";
import { historyFrom, type Library } from "./library";
import { applyHistory, diversify, languageName, moodGenres, weightedRating } from "./ranking";
import type { Movie } from "./types";

/** Rank the loaded catalogue locally. No viewing history is sent for homepage visits. */
export function forYou(catalogue: Movie[], library: Library, today: string) {
  const { settings, watchlist } = library;
  const history = historyFrom(library);
  const favorite = new Set([...history.likedGenres, ...moodGenres(settings.favoriteMoods)]);
  const savedGenres = new Set(watchlist.slice(0, 12).flatMap(m => m.genreIds));
  const languages = settings.preferredLanguages;
  if (!favorite.size && !savedGenres.size && !languages.length) return [];
  const skip = new Set(watchlist.map(m => m.id));
  const picks = [];
  for (const movie of applyHistory(catalogue, history)) {
    if (skip.has(movie.id) || movie.adult || !movie.releaseDate || movie.releaseDate > today ||
        movie.rating < settings.minimumRating || !movie.posterPath) continue;
    skip.add(movie.id);
    const affinity = movie.genreIds.reduce((sum, g) => sum + (favorite.has(g) ? 2 : savedGenres.has(g) ? 1 : 0), 0)
      + (languages.includes(movie.language) ? 3 : 0);
    if (!affinity) continue;
    const liked = movie.genreIds.find(g => favorite.has(g));
    const shared = movie.genreIds.find(g => savedGenres.has(g));
    const reason = languages.includes(movie.language) ? `You chose ${languageName(movie.language)}`
      : liked && GENRE_NAMES[liked] ? `${GENRE_NAMES[liked]} · your tastes`
      : shared && GENRE_NAMES[shared] ? `${GENRE_NAMES[shared]} · like your list`
      : "Based on your library";
    picks.push({ ...movie, reason, score: Math.min(affinity, 5) * 0.1 + weightedRating(movie.rating, movie.voteCount) / 20 });
  }
  return diversify(picks.sort((a, b) => b.score - a.score), 12);
}
