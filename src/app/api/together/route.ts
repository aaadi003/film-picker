import { body, fail, rateLimit } from "@/lib/http";
import { recommendTogether } from "@/lib/together";
import { togetherSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    rateLimit(request, "together", 30);
    const { participants, history } = await body(request, togetherSchema);
    return Response.json({ movies: await recommendTogether(participants, history) });
  } catch (error) { return fail(error); }
}
