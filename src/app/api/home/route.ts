import { fail, guard } from "@/lib/http";
import { movieList } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guard(request, "home", 30);
    const [trending, popular, topRated, upcoming, hidden] = await Promise.all([
      movieList("/trending/movie/week"),
      movieList("/movie/popular", { region: "IN" }),
      movieList("/movie/top_rated"),
      movieList("/movie/upcoming", { region: "IN" }),
      movieList("/discover/movie", { sort_by: "vote_average.desc", "vote_count.gte": 150, "vote_count.lte": 2000, "vote_average.gte": 7.3, include_adult: false }),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    return Response.json({
      trending: trending.movies, popular: popular.movies, topRated: topRated.movies,
      upcoming: upcoming.movies.filter((m) => m.releaseDate && m.releaseDate > today), hidden: hidden.movies,
    });
  } catch (error) { return fail(error); }
}
