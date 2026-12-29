import type { Criteria } from "./validation";

// Exact matches only. Free-form refinements still go through the assistant.
const picks: Record<string, Partial<Criteria>> = {
  "Twisty thrillers": { genres: [53], keywords: ["plot twist"] },
  "Feel-good Hindi films": { languages: ["hi"], moods: ["happy"] },
  "Hidden sci-fi gems": { genres: [878], popularity: "hidden" },
  "Comedies under 90 minutes": { genres: [35], runtimeMax: 89 },
};

export const quickPrompts = Object.keys(picks);

const moods: Record<string, Partial<Criteria>> = {
  "Exams are over": { genres: [35, 12], moods: ["postexams"], languages: ["hi", "ta", "te", "ml"] },
  "Watching with parents": { genres: [10751], moods: ["parents"], languages: ["hi", "ta", "te", "ml"], excludeGenres: [27, 80] },
  "Feel-good films": { moods: ["happy"] },
  "Mind-bending movies": { genres: [878, 9648], moods: ["thoughtful"], keywords: ["plot twist"] },
  "Romantic movies": { genres: [10749], moods: ["romantic"] },
  "High-energy action": { genres: [28], moods: ["excited"] },
  "Atmospheric late-night thrillers": { genres: [53], moods: ["mysterious"] },
  "Family movie night": { genres: [10751], excludeGenres: [27] },
};

export function quickPick(message: string) {
  if (Object.hasOwn(moods, message)) return moods[message];
  return Object.hasOwn(picks, message) ? picks[message] : null;
}
