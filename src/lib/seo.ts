import type { Metadata } from "next";
import { publicOrigin } from "./site";

const pages = {
  "/": ["Film Picker – Movie Suggestions by Mood and Genre", "Get movie recommendations by mood, genre, language and runtime. Explore hidden gems, compare films and find where to stream your next pick."],
  "/film-suggestions": ["Five Film Suggestions for Tonight", "Pick a movie for a date night, a weekend epic or an evening with friends. Five spoiler-free recommendations sorted by runtime, with links to streaming options."],
  "/film-suggestions/hindi-comedies": ["Three Hindi Comedies Under Two Hours", "Choose between Bheja Fry, Do Dooni Chaar and Kathal with spoiler-free picks, exact runtimes and regional streaming information."],
  "/film-suggestions/family-movies": ["Four Family Movies for the Weekend", "Pick a family film in 85 to 104 minutes, with a guide to each film’s mood, the story and where to watch in your region."],
  "/discover": ["Movie Finder by Mood, Genre and Streaming Service", "Filter films by genre, mood, language, release year, rating and runtime. Pick a streaming service in your region to narrow the list."],
  "/assistant": ["AI Movie Recommendations", "Describe your ideal movie in a sentence. Get a shortlist with reasons for each match and refine it by mood, length or streaming service."],
  "/roulette": ["Random Movie Picker – Movie Roulette", "Choose a genre, language or minimum rating and spin for a random movie. Skip titles you've seen and save the winner to your watchlist."],
  "/together": ["Pick a Movie Together for Couples and Groups", "Planning a movie night? Combine the tastes of two to six people, leave out genres anyone wants to avoid and get a shared shortlist."],
  "/compare": ["Compare Movies Side by Side", "Compare up to four movies by rating, runtime, genre and other details to choose what to watch tonight."],
  "/about": ["How Film Picker Works", "Learn how Film Picker uses movie data, mood, language, runtime and your preferences to rank recommendations and help you find something to watch."],
  "/privacy": ["Privacy Policy", "Read how Film Picker handles your watchlist, preferences, chat messages and account information, and how to request deletion."],
  "/terms": ["Terms and Conditions", "Read the terms for using Film Picker, including account responsibilities, movie data, streaming information and third-party services."],
  "/contact": ["Contact Film Picker", "Contact Film Picker for help with recommendations, report a bug, or request that your account and data be deleted."],
} as const;

export const publicPages = Object.keys(pages) as (keyof typeof pages)[];

export function pageMeta(path: keyof typeof pages): Metadata {
  const [title, description] = pages[path];
  return socialMeta(path, path === "/" ? title : title + " | Film Picker", description);
}

export function socialMeta(path: string, title: string, description: string, image?: string | null): Metadata {
  const url = new URL(path, publicOrigin()).href;
  const preview = image || publicOrigin() + "/share.png";
  const alt = image ? title : "Film Picker – Less scrolling. More watching.";
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      siteName: "Film Picker", type: path.startsWith("/movie/") ? "video.movie" : "website",
      title, description, url, locale: "en_US",
      images: [{ url: preview, alt, ...(!image && { width: 1200, height: 630, type: "image/png" }) }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: preview, alt }] },
  };
}

export const noIndex: Metadata["robots"] = { index: false, follow: false };

export function jsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
