import { parseIntent, summarise, toCriteria } from "@/lib/ai";
import { recommend } from "@/lib/discovery";
import { checkAIBudget } from "@/lib/aiBudget";
import { body, fail, rateLimit } from "@/lib/http";
import { quickPick } from "@/lib/quickPicks";
import { chatSchema, criteriaSchema } from "@/lib/validation";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    rateLimit(request, "ai", 8);
    const input = await body(request, chatSchema);
    const preset = quickPick(input.message);
    if (!preset) await checkAIBudget();
    const intent = preset ? null : await parseIntent(input.message, input.context, input.previous);
    if (intent?.needsClarification && intent.clarifyingQuestion) {
      return Response.json({ reply: intent.clarifyingQuestion, movies: [], criteria: input.previous });
    }
    const criteria = { ...(intent ? toCriteria(intent) : criteriaSchema.parse(preset)), streaming: input.streaming };
    const result = await recommend(criteria, input.history, 8, input.shown);

    const lines = [`I searched for ${summarise(criteria)}.`];
    if (result.missingTitles.length) lines.push(`I couldn't find "${result.missingTitles.join('", "')}" on TMDB, so I didn't use it for similarity.`);
    if (result.movies.length && result.relaxed.length) lines.push(`Nothing matched everything, so I loosened: ${result.relaxed.join(", ")}.`);
    if (!result.movies.length) lines.push("I couldn't find a match. Try another language or genre, or drop an exclusion.");

    // All film explanations come from the same checked matches as Discover.
    const { movies } = result;
    return Response.json({ reply: lines.join(" "), movies, criteria });
  } catch (error) { return fail(error); }
}
