// Server only: reads the TMDB token. Import from API routes, never from components.
import type { Movie, MovieDetails, Person, Provider } from "./types";

export class ApiError extends Error {
  constructor(message: string, public status = 500) { super(message); }
}

type Params = Record<string, string | number | boolean | null | undefined>;

export async function tmdb<T = any>(path: string, params: Params = {}, revalidate = 3600): Promise<T> {
  const token = process.env.TMDB_API_READ_ACCESS_TOKEN;
  const key = process.env.TMDB_API_KEY;
  if (!token && !key) throw new ApiError("Movie data isn't configured yet. Add TMDB_API_READ_ACCESS_TOKEN to .env.local.", 503);
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  if (!token && key) url.searchParams.set("api_key", key);
  // Retry a transient GET once, sharing the same ten-second deadline.
  const signal = AbortSignal.timeout(10000);
  const get = () => fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" },
    signal, next: { revalidate },
  } as RequestInit);
  let res: Response;
  try {
    const first = await get().catch(() => null);
    if (!first || [500, 502, 503, 504].includes(first.status)) {
      if (signal.aborted) throw signal.reason;
      await first?.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 220));
      res = await get();
    } else res = first;
  } catch {
    throw new ApiError("Couldn't reach TMDB. Check your connection and try again.", 502);
  }
  if (res.status === 404) throw new ApiError("That movie wasn't found.", 404);
  if (res.status === 401) throw new ApiError("TMDB rejected the server's token.", 503);
  if (res.status === 429) throw new ApiError("TMDB is rate limiting requests. Try again in a moment.", 429);
  if (!res.ok) throw new ApiError("TMDB returned an error. Please try again.", 502);
  return res.json() as Promise<T>;
}

export function toMovie(r: any): Movie {
  return {
    id: r.id,
    title: r.title ?? r.original_title ?? "Untitled",
    overview: r.overview ?? "",
    posterPath: r.poster_path ?? null,
    backdropPath: r.backdrop_path ?? null,
    releaseDate: r.release_date || null,
    rating: Math.round((r.vote_average ?? 0) * 10) / 10,
    voteCount: r.vote_count ?? 0,
    popularity: r.popularity ?? 0,
    genreIds: r.genre_ids ?? r.genres?.map((g: any) => g.id) ?? [],
    language: r.original_language ?? "",
    adult: !!r.adult,
    ...(r.runtime !== undefined ? { runtime: r.runtime || null } : {}),
  };
}

export const movieList = async (path: string, params: Params = {}, includeAdult = false) => {
  const data = await tmdb(path, params);
  return {
    movies: (data.results ?? []).map(toMovie).filter((m: Movie) => includeAdult || !m.adult) as Movie[],
    page: (data.page ?? 1) as number,
    totalPages: Math.min(data.total_pages ?? 1, 500) as number,
    totalResults: (data.total_results ?? 0) as number,
  };
};

export function pickTrailer(videos: any[]): string | null {
  const yt = videos.filter((v) => v.site === "YouTube" && v.type === "Trailer" && /^[\w-]{6,20}$/.test(v.key));
  yt.sort((a, b) => Number(b.official) - Number(a.official));
  return yt[0]?.key ?? null;
}

/** Only https links on themoviedb.org are passed to the browser, so a bad value can never become a script or phishing link. */
export function safeTmdbLink(link: unknown): string | null {
  if (typeof link !== "string") return null;
  try {
    const u = new URL(link);
    return u.protocol === "https:" && (u.hostname === "www.themoviedb.org" || u.hostname === "themoviedb.org") ? u.toString() : null;
  } catch { return null; }
}

const provider = (p: any): Provider => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path ?? null });

export async function movieDetails(id: number, region = "IN"): Promise<MovieDetails> {
  const d = await tmdb(`/movie/${id}`, {
    append_to_response: "credits,videos,similar,recommendations,watch/providers",
  });
  if (d.adult) throw new ApiError("That title isn't available on Film Picker.", 404);
  const watch = d["watch/providers"]?.results?.[region];
  const person = (p: any): Person => ({ id: p.id, name: p.name, role: p.character ?? p.job ?? "", profilePath: p.profile_path ?? null });
  const list = (r: any) => (r?.results ?? []).map(toMovie).filter((m: Movie) => !m.adult).slice(0, 12);
  return {
    ...toMovie(d),
    tagline: d.tagline ?? "",
    runtime: d.runtime || null,
    genres: d.genres ?? [],
    cast: (d.credits?.cast ?? []).slice(0, 12).map(person),
    directors: (d.credits?.crew ?? []).filter((c: any) => c.job === "Director").map((c: any) => c.name),
    companies: (d.production_companies ?? []).map((c: any) => c.name).slice(0, 5),
    countries: (d.production_countries ?? []).map((c: any) => c.name),
    status: d.status ?? "",
    budget: d.budget ?? 0,
    revenue: d.revenue ?? 0,
    trailerKey: pickTrailer(d.videos?.results ?? []),
    similar: list(d.similar),
    recommended: list(d.recommendations),
    providers: {
      link: safeTmdbLink(watch?.link),
      stream: [...(watch?.flatrate ?? []), ...(watch?.free ?? []), ...(watch?.ads ?? [])].map(provider)
        .filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i),
      rent: (watch?.rent ?? []).map(provider),
      buy: (watch?.buy ?? []).map(provider),
    },
    region,
  };
}
