import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MovieView } from "@/components/MovieView";
import { tmdb } from "@/lib/tmdb";

type Props = { params: Promise<{ id: string }> };

/** Gives shared links a title and poster preview. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return { title: "Movie" };
  try {
    const m = await tmdb(`/movie/${id}`);
    if (m.adult) return { title: "Movie" };
    return { title: m.title, openGraph: { title: m.title, images: m.poster_path ? [`https://image.tmdb.org/t/p/w500${m.poster_path}`] : [] } };
  } catch {
    return { title: "Movie" };
  }
}

export default async function Page({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <MovieView key={id} id={id} />;
}
