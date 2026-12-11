import { recommend } from "@/lib/discovery";
import { body, fail, rateLimit } from "@/lib/http";
import { recommendSchema } from "@/lib/validation";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    rateLimit(request, "recommend", 30);
    const { criteria, history } = await body(request, recommendSchema);
    return Response.json(await recommend(criteria, history));
  } catch (error) { return fail(error); }
}
