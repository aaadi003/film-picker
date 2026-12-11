import { fail, guard } from "@/lib/http";
import { tmdb } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guard(request, "languages", 20);
    const list = await tmdb<{ iso_639_1: string; english_name: string }[]>("/configuration/languages", {}, 86400);
    return Response.json(list
      .filter((l) => /^[a-z]{2}$/.test(l.iso_639_1) && l.iso_639_1 !== "xx")
      .map((l) => [l.iso_639_1, l.english_name])
      .sort((a, b) => a[1].localeCompare(b[1])));
  } catch (error) { return fail(error); }
}
