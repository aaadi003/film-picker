import { movieList } from "./tmdb";
import type { Movie } from "./types";

const sources = {
  trending: () => movieList("/trending/movie/week"),
  popular: () => movieList("/movie/popular", { region: "IN" }),
  topRated: () => movieList("/movie/top_rated"),
  upcoming: () => movieList("/movie/upcoming", { region: "IN" }),
  hidden: () => movieList("/discover/movie", {
    sort_by: "vote_average.desc", "vote_count.gte": 150, "vote_count.lte": 2000,
    "vote_average.gte": 7.3, include_adult: false,
  }),
  short: (today: string) => movieList("/discover/movie", {
    sort_by: "popularity.desc", "vote_count.gte": 100, "vote_average.gte": 6.5,
    "with_runtime.gte": 46, "with_runtime.lte": 89, "primary_release_date.lte": today, include_adult: false,
  }),
};
export type ShelfKey = keyof typeof sources;
export type HomeData = Record<ShelfKey, Movie[] | null>;
const keys = Object.keys(sources) as ShelfKey[];
export function isShelf(value: string): value is ShelfKey {
  return Object.hasOwn(sources, value);
}

export async function loadShelf(key: ShelfKey) {
  const today = new Date().toISOString().slice(0, 10);
  const { movies } = await sources[key](today);
  return movies
    .filter(m => key !== "upcoming" || (m.releaseDate && m.releaseDate > today))
    .map(m => ({ ...m, overview: "", backdropPath: null }));
}

// A failed collection is null. A valid response with no matching titles is [].
export async function homeData(load: (key: ShelfKey) => Promise<Movie[]> = loadShelf): Promise<HomeData> {
  const results = await Promise.allSettled(keys.map(key => load(key)));
  return Object.fromEntries(results.map((result, i) => [
    keys[i], result.status === "fulfilled" ? result.value : null,
  ])) as HomeData;
}

// Preserve the original array-only API and sitemap format.
export async function catalogue() {
  const results = await homeData();
  if (keys.every(key => results[key] === null)) throw new Error("Movie collections unavailable");
  return Object.fromEntries(keys.map(key => [key, results[key] ?? []])) as Record<ShelfKey, Movie[]>;
}
