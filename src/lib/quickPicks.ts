import type { Criteria } from "./validation";

// Exact matches only. Free-form refinements still go through the assistant.
const picks: Record<string, Partial<Criteria>> = {
  "Twisty thrillers": { genres: [53], keywords: ["plot twist"] },
  "Feel-good Hindi films": { languages: ["hi"], moods: ["happy"] },
  "Hidden sci-fi gems": { genres: [878], popularity: "hidden" },
  "Comedies under 90 minutes": { genres: [35], runtimeMax: 89 },
};

export const quickPrompts = Object.keys(picks);
export function quickPick(message: string) {
  return Object.hasOwn(picks, message) ? picks[message] : null;
}
