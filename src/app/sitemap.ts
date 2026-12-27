import { publicOrigin } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const site = publicOrigin();
  return ["", "/discover", "/assistant", "/roulette", "/together", "/compare", "/about", "/privacy", "/terms", "/contact"].map((path) => ({ url: `${site}${path}` }));
}
