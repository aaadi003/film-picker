import { z } from "zod";
import { discoverParams } from "@/lib/discovery";
import { fail, guard } from "@/lib/http";
import { movieList } from "@/lib/tmdb";
import { criteriaSchema } from "@/lib/validation";

const query = z.object({
  genre: z.coerce.number().int().positive().optional(),
  sort: z.enum(["any", "popular", "hidden", "new", "toprated"]).default("any"),
  language: z.string().regex(/^[a-z]{2}$/).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

/** Paginated browse, used by genre pages. */
export async function GET(request: Request) {
  try {
    guard(request, "movies", 60);
    const q = query.parse(Object.fromEntries(new URL(request.url).searchParams));
    const criteria = criteriaSchema.parse({ genres: q.genre ? [q.genre] : [], popularity: q.sort });
    return Response.json(await movieList("/discover/movie", { ...discoverParams(criteria, q.language ?? null), page: q.page }));
  } catch (error) { return fail(error); }
}
