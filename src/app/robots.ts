import { publicOrigin } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = publicOrigin();
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/profile", "/login", "/reset-password"] }, sitemap: `${site}/sitemap.xml` };
}
