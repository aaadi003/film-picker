import { z } from "zod";
import { fail, guard } from "@/lib/http";
import { movieDetails } from "@/lib/tmdb";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    guard(request, "movie", 60);
    const id = z.coerce.number().int().positive().parse((await params).id);
    const region = z.string().regex(/^[A-Z]{2}$/).catch("IN").parse(new URL(request.url).searchParams.get("region"));
    return Response.json(await movieDetails(id, region));
  } catch (error) { return fail(error); }
}
