// Pure helpers for the user's library, shared by guest (localStorage) and account (Supabase) modes.
import type { SavedMovie } from "./types";
import type { History } from "./validation";

export interface Settings {
  displayName: string;
  bio: string;
  favoriteGenres: number[];
  preferredLanguages: string[];
  favoriteMoods: string[];
  minimumRating: number;
  region: string;
  noSpoilers: boolean;
  avoidWatched: boolean;
  avoidRejected: boolean;
  avoidRecent: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  displayName: "", bio: "", favoriteGenres: [], preferredLanguages: [], favoriteMoods: [], minimumRating: 0,
  region: "IN", noSpoilers: false, avoidWatched: true, avoidRejected: true, avoidRecent: true,
};

export interface Library {
  watchlist: SavedMovie[];
  ratings: Record<number, { rating: number; genreIds: number[] }>;
  watched: number[];
  rejected: number[];
  recent: number[];
  settings: Settings;
}

export const emptyLibrary = (): Library => ({
  watchlist: [], ratings: {}, watched: [], rejected: [], recent: [], settings: { ...DEFAULT_SETTINGS },
});

export const RECENT_LIMIT = 60;

export const toSaved = (m: Omit<SavedMovie, "addedAt">): SavedMovie => ({
  id: m.id, title: m.title, posterPath: m.posterPath, releaseDate: m.releaseDate, rating: m.rating,
  genreIds: m.genreIds, addedAt: new Date().toISOString(),
});

/** Union of both lists; the account copy wins on duplicates. Nothing is dropped. */
export function mergeWatchlists(account: SavedMovie[], guest: SavedMovie[]): SavedMovie[] {
  const seen = new Set(account.map((m) => m.id));
  return [...account, ...guest.filter((m) => !seen.has(m.id))];
}

export function historyFrom(lib: Library): History {
  const liked = Object.values(lib.ratings).filter((r) => r.rating >= 7).flatMap((r) => r.genreIds);
  return {
    watched: lib.watched.slice(-10000),
    rejected: lib.rejected.slice(-10000),
    recent: lib.recent.slice(-RECENT_LIMIT),
    likedGenres: [...liked, ...lib.settings.favoriteGenres].slice(-100),
    avoidWatched: lib.settings.avoidWatched,
    avoidRejected: lib.settings.avoidRejected,
    avoidRecent: lib.settings.avoidRecent,
  };
}

export type SortKey = "added" | "title" | "rating" | "release";
export function viewWatchlist(list: SavedMovie[], query: string, genre: number | null, sort: SortKey) {
  const q = query.trim().toLowerCase();
  const out = list.filter((m) => (!q || m.title.toLowerCase().includes(q)) && (!genre || m.genreIds.includes(genre)));
  return out.sort((a, b) =>
    sort === "title" ? a.title.localeCompare(b.title)
      : sort === "rating" ? b.rating - a.rating
        : sort === "release" ? (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "")
          : b.addedAt.localeCompare(a.addedAt));
}

export function parseGuest(raw: string | null): Library {
  const base = emptyLibrary();
  if (!raw) return base;
  try {
    const data = JSON.parse(raw);
    return {
      watchlist: Array.isArray(data.watchlist) ? data.watchlist.filter((m: SavedMovie) => Number.isInteger(m?.id) && typeof m.title === "string") : [],
      ratings: data.ratings && typeof data.ratings === "object" ? data.ratings : {},
      watched: Array.isArray(data.watched) ? data.watched.filter(Number.isInteger) : [],
      rejected: Array.isArray(data.rejected) ? data.rejected.filter(Number.isInteger) : [],
      recent: Array.isArray(data.recent) ? data.recent.filter(Number.isInteger) : [],
      settings: { ...base.settings, ...(data.settings ?? {}) },
    };
  } catch {
    return base;
  }
}
