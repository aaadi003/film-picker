import { getCache } from "@vercel/functions";
import { globalLimit } from "./http";
import { ApiError } from "./tmdb";

// Only an hourly count is shared, never an IP address, user ID or prompt.
// Runtime Cache is regional and best effort. Retain the independent rolling local limit.
const maxPerHour = 300;
let queue = Promise.resolve();

export async function checkAIBudget() {
  globalLimit("ai", maxPerHour);
  if (!process.env.VERCEL) return;
  const result = queue.then(async () => {
    try {
      const cache = getCache({ namespace: "film-picker-ai" });
      const key = "requests-" + Math.floor(Date.now() / 3600000);
      const count = Number(await cache.get(key)) || 0;
      if (count >= maxPerHour) throw new ApiError("The assistant is busy. Try a quick pick instead.", 429);
      await cache.set(key, count + 1, { ttl: 3600 });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      console.warn("AI usage cache unavailable. Local limits are active.");
    }
  });
  queue = result.catch(() => {});
  return result;
}
