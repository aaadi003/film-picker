import { fail, guard } from "@/lib/http";
import { movieList } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guard(request, "home", 30);
    const today = new Date().toISOString().slice(0, 10);
    const lists = await Promise.allSettled([
      movieList("/trending/movie/week"),
      movieList("/movie/popular", { region: "IN" }),
      movieList("/movie/top_rated"),
      movieList("/movie/upcoming", { region: "IN" }),
      movieList("/discover/movie", { sort_by: "vote_average.desc", "vote_count.gte": 150, "vote_count.lte": 2000, "vote_average.gte": 7.3, include_adult: false }),
      movieList("/discover/movie", {
        sort_by: "popularity.desc", "vote_count.gte": 100, "vote_average.gte": 6.5,
        "with_runtime.gte": 46, "with_runtime.lte": 89, "primary_release_date.lte": today, include_adult: false,
      }),
    ]);
    // An unavailable collection should not take down the other shelves.
    const firstFailure = lists.find(list => list.status === "rejected");
    if (firstFailure && !lists.some(list => list.status === "fulfilled")) throw firstFailure.reason;
    const [trending, popular, topRated, upcoming, hidden, short] = lists.map(list =>
      list.status === "fulfilled" ? list.value.movies : []);
    return Response.json({
      trending, popular, topRated, short, hidden,
      upcoming: upcoming.filter((m) => m.releaseDate && m.releaseDate > today),
    });
  } catch (error) { return fail(error); }
}
