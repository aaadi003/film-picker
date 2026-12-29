import { body, fail, rateLimit } from "@/lib/http";
import { discoverParams } from "@/lib/discovery";
import { movieList } from "@/lib/tmdb";
import { explain } from "@/lib/ranking";
import { criteriaSchema, historySchema, rouletteSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    rateLimit(request, "roulette", 40);
    const input = await body(request, rouletteSchema);
    const criteria = criteriaSchema.parse({ genres: input.genres, minRating: input.minRating, languages: input.language ? [input.language] : [] });
    const params = { ...discoverParams(criteria, input.language), "vote_count.gte": 100 };
    const first = await movieList("/discover/movie", params);
    const pages = Math.min(first.totalPages, 20);
    const blocked = new Set(input.exclude);

    // Start on a random page, then walk until something not yet picked turns up.
    const start = 1 + Math.floor(Math.random() * pages);
    for (let i = 0; i < Math.min(pages, 6); i++) {
      const page = ((start - 1 + i) % pages) + 1;
      const list = page === 1 ? first : await movieList("/discover/movie", { ...params, page });
      const pool = list.movies.filter((m) => !blocked.has(m.id) && m.posterPath);
      if (pool.length) {
        const movie = pool[Math.floor(Math.random() * pool.length)];
        const reel = list.movies.filter((m) => m.id !== movie.id && m.posterPath).slice(0, 14);
        const [reason] = explain({ ...movie, matchedKeywords: [], similarTo: [] }, criteria, historySchema.parse({}));
        return Response.json({ movie: { ...movie, reason }, reel });
      }
    }
    return Response.json({ movie: null, reel: [] });
  } catch (error) { return fail(error); }
}
