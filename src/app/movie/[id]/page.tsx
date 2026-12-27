import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { MovieView } from "@/components/MovieView";
import { img, year } from "@/lib/constants";
import { jsonLd, socialMeta } from "@/lib/seo";
import { publicOrigin } from "@/lib/site";
import { ApiError, movieDetails } from "@/lib/tmdb";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (raw: string) => {
  if (!/^[1-9]\d{0,9}$/.test(raw)) notFound();
  try {
    return await movieDetails(Number(raw));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    // Keep the client retry path available through temporary upstream failures.
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const m = await load(id);
  if (!m) return { title: "Movie details" };
  const title = m.title + (m.releaseDate ? " (" + year(m.releaseDate) + ")" : "");
  const summary = m.overview.replace(/\s+/g, " ").trim();
  const description = summary.length > 155 ? summary.slice(0, 152).replace(/\s+\S*$/, "") + "…"
    : summary || "Explore the cast, ratings and streaming options for " + title + ".";
  return socialMeta("/movie/" + id, title + " | Film Picker", description,
    img(m.backdropPath, "w1280") || img(m.posterPath, "w500"));
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const m = await load(id);
  const person = (name: string) => ({ "@type": "Person", name });
  const data = m && {
    "@context": "https://schema.org", "@type": "Movie",
    name: m.title, url: publicOrigin() + "/movie/" + id,
    image: img(m.posterPath, "w500") || img(m.backdropPath, "w1280") || undefined,
    description: m.overview || undefined, datePublished: m.releaseDate || undefined,
    duration: m.runtime ? "PT" + m.runtime + "M" : undefined,
    genre: m.genres.map(g => g.name), director: m.directors.map(person), actor: m.cast.map(p => person(p.name)),
  };
  return (
    <>
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />}
      <MovieView key={id} id={Number(id)} initial={m} />
    </>
  );
}