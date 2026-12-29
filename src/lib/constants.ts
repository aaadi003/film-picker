export const GENRES = [
  { id: 28, name: "Action" }, { id: 12, name: "Adventure" }, { id: 16, name: "Animation" },
  { id: 35, name: "Comedy" }, { id: 80, name: "Crime" }, { id: 99, name: "Documentary" },
  { id: 18, name: "Drama" }, { id: 10751, name: "Family" }, { id: 14, name: "Fantasy" },
  { id: 36, name: "History" }, { id: 27, name: "Horror" }, { id: 10402, name: "Music" },
  { id: 9648, name: "Mystery" }, { id: 10749, name: "Romance" }, { id: 878, name: "Science Fiction" },
  { id: 53, name: "Thriller" }, { id: 10752, name: "War" }, { id: 37, name: "Western" },
] as const;

export const GENRE_NAMES: Record<number, string> = Object.fromEntries(GENRES.map((g) => [g.id, g.name]));

export function genreIdByName(name: string): number | null {
  const n = name.trim().toLowerCase().replace(/^sci[- ]?fi$/, "science fiction");
  return GENRES.find((g) => g.name.toLowerCase() === n)?.id ?? null;
}

/**
 * TMDB has no "mood" filter. This table is Film Picker's own, openly shown
 * translation of a mood into genres and TMDB keyword searches.
 */
export const MOODS = {
  postexams: { label: "Exams are over", genres: [35, 12], keywords: ["friendship"] },
  parents: { label: "Watching with parents", genres: [10751], keywords: ["family relationships"] },
  happy: { label: "Happy", genres: [35, 10751, 16], keywords: ["feel good", "friendship"] },
  excited: { label: "Excited", genres: [28, 12, 53], keywords: ["chase", "heist"] },
  relaxed: { label: "Relaxed", genres: [35, 16, 10751], keywords: ["slice of life", "road trip"] },
  romantic: { label: "Romantic", genres: [10749], keywords: ["love", "romance"] },
  emotional: { label: "Emotional", genres: [18], keywords: ["loss of loved one", "family relationships"] },
  adventurous: { label: "Adventurous", genres: [12, 14, 28], keywords: ["quest", "expedition"] },
  mysterious: { label: "Mysterious", genres: [9648, 53, 80], keywords: ["investigation", "plot twist"] },
  scared: { label: "Scared", genres: [27, 53], keywords: ["haunting", "supernatural"] },
  thoughtful: { label: "Thought-provoking", genres: [18, 878, 99], keywords: ["philosophy", "dystopia"] },
  nostalgic: { label: "Nostalgic", genres: [10751, 35, 18], keywords: ["coming of age", "childhood"] },
  inspirational: { label: "Inspirational", genres: [18, 36, 99], keywords: ["based on true story", "underdog"] },
} as const;

export type MoodKey = keyof typeof MOODS;
export const MOOD_KEYS = Object.keys(MOODS) as MoodKey[];

export const LANGUAGES = [
  ["en", "English"], ["hi", "Hindi"], ["ta", "Tamil"], ["te", "Telugu"], ["ml", "Malayalam"],
  ["kn", "Kannada"], ["ko", "Korean"], ["ja", "Japanese"], ["es", "Spanish"], ["fr", "French"],
] as const;

export const REGIONS = [
  ["IN", "India"], ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"],
  ["AU", "Australia"], ["DE", "Germany"], ["FR", "France"], ["JP", "Japan"], ["KR", "South Korea"],
  ["BR", "Brazil"], ["AE", "United Arab Emirates"], ["SG", "Singapore"],
] as const;

export const RUNTIMES = {
  any: { label: "Any duration", min: null, max: null },
  short: { label: "Short films (45 min or less)", min: 1, max: 45 },
  under90: { label: "Under 90 minutes", min: 1, max: 89 },
  "90to120": { label: "90 to 120 minutes", min: 90, max: 120 },
  "120to150": { label: "120 to 150 minutes", min: 120, max: 150 },
  over150: { label: "More than 150 minutes", min: 151, max: null },
} as const;
export type RuntimeKey = keyof typeof RUNTIMES;

export const PERIODS = {
  any: "Any year", recent: "Recent (last 2 years)", last5: "Last 5 years",
  last10: "Last 10 years", classic: "Classics (before 2000)", custom: "Custom range",
} as const;
export type PeriodKey = keyof typeof PERIODS;

export function periodToYears(period: PeriodKey, from?: number | null, to?: number | null, now = new Date()) {
  const y = now.getFullYear();
  switch (period) {
    case "recent": return { from: y - 1, to: y };
    case "last5": return { from: y - 4, to: y };
    case "last10": return { from: y - 9, to: y };
    case "classic": return { from: null, to: 1999 };
    case "custom": return { from: from ?? null, to: to ?? null };
    default: return { from: null, to: null };
  }
}

export const img = (path: string | null | undefined, size = "w342") =>
  path && /^\/[\w.-]+\.(jpg|jpeg|png|svg)$/i.test(path) ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export const year = (date: string | null | undefined) => (date ? date.slice(0, 4) : "TBA");
