import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, RECENT_LIMIT, type Library, type Settings } from "./library";
import type { SavedMovie } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** null when Supabase isn't configured; the app then runs in guest mode only. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

/** Supabase reports failures in the result; turn them into exceptions. */
async function check(request: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<{ data: any }> {
  const result = await request;
  if (result.error) throw new Error(result.error.message);
  return result;
}

const row = (userId: string, m: SavedMovie) => ({
  user_id: userId, tmdb_movie_id: m.id, movie_title: m.title, poster_path: m.posterPath,
  release_date: m.releaseDate, vote_average: m.rating, genre_ids: m.genreIds, created_at: m.addedAt,
});

export async function loadAccount(userId: string): Promise<Library> {
  const db = supabase!;
  const [profile, prefs, list, ratings, watched, rejected, history] = await Promise.all([
    check(db.from("profiles").select("*").eq("id", userId).maybeSingle()),
    check(db.from("user_preferences").select("*").eq("user_id", userId).maybeSingle()),
    check(db.from("watchlists").select("*").eq("user_id", userId).order("created_at", { ascending: false })),
    check(db.from("movie_ratings").select("*").eq("user_id", userId)),
    check(db.from("watched_movies").select("tmdb_movie_id").eq("user_id", userId)),
    check(db.from("rejected_movies").select("tmdb_movie_id").eq("user_id", userId)),
    check(db.from("recommendation_history").select("tmdb_movie_id").eq("user_id", userId)
      .order("recommended_at", { ascending: false }).limit(RECENT_LIMIT)),
  ]);
  const p: any = prefs.data;
  return {
    watchlist: (list.data ?? []).map((r: any) => ({
      id: r.tmdb_movie_id, title: r.movie_title, posterPath: r.poster_path, releaseDate: r.release_date,
      rating: Number(r.vote_average ?? 0), genreIds: r.genre_ids ?? [], addedAt: r.created_at,
    })),
    ratings: Object.fromEntries((ratings.data ?? []).map((r: any) => [r.tmdb_movie_id, { rating: r.rating, genreIds: r.genre_ids ?? [] }])),
    watched: (watched.data ?? []).map((r: any) => r.tmdb_movie_id),
    rejected: (rejected.data ?? []).map((r: any) => r.tmdb_movie_id),
    recent: (history.data ?? []).map((r: any) => r.tmdb_movie_id).reverse(),
    settings: {
      ...DEFAULT_SETTINGS,
      displayName: (profile.data as any)?.display_name ?? "",
      bio: (profile.data as any)?.bio ?? "",
      ...(p ? {
        favoriteGenres: p.favorite_genres, preferredLanguages: p.preferred_languages, favoriteMoods: p.favorite_moods,
        minimumRating: Number(p.minimum_rating), region: p.region, noSpoilers: p.no_spoilers,
        avoidWatched: p.avoid_watched, avoidRejected: p.avoid_rejected, avoidRecent: p.avoid_recent,
      } : {}),
    },
  };
}

export const remote = {
  addToWatchlist: (userId: string, movies: SavedMovie[]) =>
    check(supabase!.from("watchlists").upsert(movies.map((m) => row(userId, m)), { onConflict: "user_id,tmdb_movie_id", ignoreDuplicates: true })),
  removeFromWatchlist: (userId: string, id: number) =>
    check(supabase!.from("watchlists").delete().eq("user_id", userId).eq("tmdb_movie_id", id)),
  setRating: (userId: string, id: number, rating: number | null, genreIds: number[]) =>
    check(rating === null
      ? supabase!.from("movie_ratings").delete().eq("user_id", userId).eq("tmdb_movie_id", id)
      : supabase!.from("movie_ratings").upsert({ user_id: userId, tmdb_movie_id: id, rating, genre_ids: genreIds }, { onConflict: "user_id,tmdb_movie_id" })),
  setFlag: (userId: string, table: "watched_movies" | "rejected_movies", id: number, on: boolean) =>
    check(on
      ? supabase!.from(table).upsert({ user_id: userId, tmdb_movie_id: id }, { onConflict: "user_id,tmdb_movie_id", ignoreDuplicates: true })
      : supabase!.from(table).delete().eq("user_id", userId).eq("tmdb_movie_id", id)),
  addHistory: (userId: string, ids: number[], source: string) =>
    check(supabase!.from("recommendation_history").upsert(
      ids.map((id) => ({ user_id: userId, tmdb_movie_id: id, recommendation_source: source, recommended_at: new Date().toISOString() })),
      { onConflict: "user_id,tmdb_movie_id" })),
  clearHistory: (userId: string) => check(supabase!.from("recommendation_history").delete().eq("user_id", userId)),
  saveSettings: async (userId: string, s: Settings) => {
    // Strip control characters (a NUL byte is rejected by Postgres) and enforce the same limits as the database.
    const clean = (text: string, max: number) => text.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim().slice(0, max);
    await check(supabase!.from("profiles").upsert({ id: userId, display_name: clean(s.displayName, 50), bio: clean(s.bio, 300) }));
    await check(supabase!.from("user_preferences").upsert({
      user_id: userId, favorite_genres: s.favoriteGenres, preferred_languages: s.preferredLanguages,
      favorite_moods: s.favoriteMoods, minimum_rating: s.minimumRating, region: s.region, no_spoilers: s.noSpoilers,
      avoid_watched: s.avoidWatched, avoid_rejected: s.avoidRejected, avoid_recent: s.avoidRecent,
    }, { onConflict: "user_id" }));
  },
};
