import type { MetadataRoute } from "next";
import { guides } from "@/lib/guides";
import { catalogue } from "@/lib/catalogue";
import { publicPages } from "@/lib/seo";
import { publicOrigin } from "@/lib/site";
import { features } from "@/lib/spotlight";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = publicOrigin();
  const home = await catalogue().catch(() => null);
  const ids = new Set(features.map(f => f.id));
  for (const guide of Object.values(guides)) for (const film of guide.films) ids.add(film.id);
  if (home) {
    for (const movie of Object.values(home).flat()) {
      if (Number.isSafeInteger(movie.id) && movie.id > 0 && !movie.adult) ids.add(movie.id);
    }
  }
  return [
    ...publicPages.map(path => ({ url: site + path })),
    ...[...ids].map(id => ({ url: site + "/movie/" + id })),
  ];
}
