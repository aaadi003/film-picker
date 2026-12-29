import { z } from "zod";
import { MOOD_KEYS } from "./constants";

const ids = z.array(z.number().int().positive()).max(500).default([]);
const libraryIds = z.array(z.number().int().positive().max(2147483647)).max(10000).default([]);
const genreList = z.array(z.number().int().positive()).max(18).default([]);
const langCode = z.string().regex(/^[a-z]{2}$/);
const yearValue = z.number().int().min(1880).max(2100).nullable().default(null);

/** What the user has already seen or turned down, sent by the browser. */
export const historySchema = z.object({
  watched: libraryIds, rejected: libraryIds, recent: ids, likedGenres: z.array(z.number().int()).max(100).default([]),
  avoidWatched: z.boolean().default(true),
  avoidRejected: z.boolean().default(true),
  avoidRecent: z.boolean().default(true),
}).prefault({});
export type History = z.infer<typeof historySchema>;

const streamingSchema = z.object({
  id: z.number().int().positive().max(100000),
  region: z.string().regex(/^[A-Z]{2}$/),
}).optional();

export const criteriaSchema = z.object({
  genres: genreList,
  excludeGenres: genreList,
  moods: z.array(z.enum(MOOD_KEYS as [string, ...string[]])).max(MOOD_KEYS.length).default([]),
  languages: z.array(langCode).max(6).default([]),
  yearFrom: yearValue,
  yearTo: yearValue,
  minRating: z.number().min(0).max(10).default(0),
  runtimeMin: z.number().int().min(1).max(600).nullable().default(null),
  runtimeMax: z.number().int().min(1).max(600).nullable().default(null),
  streaming: streamingSchema,
  includeAdult: z.literal(false).default(false),
  popularity: z.enum(["any", "popular", "hidden", "new", "toprated"]).default("any"),
  keywords: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  excludeKeywords: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  similarTo: z.array(z.string().trim().min(1).max(120)).max(3).default([]),
}).refine((c) => c.yearFrom === null || c.yearTo === null || c.yearFrom <= c.yearTo, {
  message: "The start year must not be after the end year.",
}).refine((c) => c.runtimeMin === null || c.runtimeMax === null || c.runtimeMin <= c.runtimeMax, {
  message: "The minimum runtime must not exceed the maximum.",
});
export type Criteria = z.infer<typeof criteriaSchema>;

export const recommendSchema = z.object({ criteria: criteriaSchema, history: historySchema, shown: ids });

export const rouletteSchema = z.object({
  genres: genreList,
  language: langCode.nullable().default(null),
  minRating: z.number().min(0).max(10).default(0),
  exclude: z.array(z.number().int().positive()).max(21000).default([]),
});

export const participantSchema = z.object({
  name: z.string().trim().min(1).max(30),
  genres: genreList,
  avoidGenres: genreList,
  moods: z.array(z.enum(MOOD_KEYS as [string, ...string[]])).max(MOOD_KEYS.length).default([]),
  languages: z.array(langCode).max(6).default([]),
});
export type Participant = z.infer<typeof participantSchema>;

export const togetherSchema = z.object({
  participants: z.array(participantSchema).min(2).max(6),
  history: historySchema,
});

/** Shape Gemini must return. Everything is re-validated here; never trusted as-is. */
export const aiOutputSchema = z.object({
  needsClarification: z.boolean().default(false),
  clarifyingQuestion: z.string().max(300).nullable().default(null),
  genres: z.array(z.string()).max(8).default([]),
  excludeGenres: z.array(z.string()).max(8).default([]),
  moods: z.array(z.string()).max(8).default([]),
  languages: z.array(z.string()).max(6).default([]),
  keywords: z.array(z.string()).max(12).default([]),
  excludeKeywords: z.array(z.string()).max(12).default([]),
  similarMovieTitles: z.array(z.string()).max(5).default([]),
  minimumRating: z.number().nullable().default(null),
  releaseYearFrom: z.number().nullable().default(null),
  releaseYearTo: z.number().nullable().default(null),
  runtimeMinimum: z.number().nullable().default(null),
  runtimeMaximum: z.number().nullable().default(null),
  popularity: z.enum(["any", "popular", "hidden", "new", "toprated"]).default("any"),
});
export type AiOutput = z.infer<typeof aiOutputSchema>;

export const chatSchema = z.object({
  streaming: streamingSchema,
  message: z.string().trim().min(2).max(600),
  /** Only recent user turns are kept, which bounds token use. */
  context: z.array(z.string().max(600)).max(6).default([]),
  previous: criteriaSchema.nullable().default(null),
  shown: ids,
  history: historySchema,
});
