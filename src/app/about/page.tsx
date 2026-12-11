import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/Article";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return (
    <Article title="About Film Picker">
      <p>Film Picker helps you decide what to watch, whether you know exactly what you want or only how you feel.</p>
      <h2>How recommendations work</h2>
      <p>All movie information comes from TMDB. Your filters, or the filters our AI reads out of your sentence, are turned into TMDB searches. The results are then ranked on genre, theme, language, rating, your taste, popularity, release period and runtime, with a penalty for near-duplicates.</p>
      <h2>About moods</h2>
      <p>TMDB doesn't tag films by mood. We map each mood to genres and keywords, so treat it as a helpful nudge rather than a precise measurement.</p>
      <p><Link href="/discover">Start discovering</Link></p>
    </Article>
  );
}
