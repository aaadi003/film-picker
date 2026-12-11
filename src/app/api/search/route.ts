import { z } from "zod";
import { fail, guard } from "@/lib/http";
import { movieList } from "@/lib/tmdb";

export async function GET(request: Request) {
  try {
    guard(request, "search", 60);
    const url = new URL(request.url);
    const q = z.string().trim().min(1, "Type something to search.").max(120).parse(url.searchParams.get("q") ?? "");
    const page = z.coerce.number().int().min(1).max(500).catch(1).parse(url.searchParams.get("page") ?? 1);
    return Response.json(await movieList("/search/movie", { query: q, page, include_adult: false }));
  } catch (error) { return fail(error); }
}
