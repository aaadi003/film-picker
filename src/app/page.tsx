import { HomeView } from "@/components/HomeView";
import { catalogue } from "@/lib/catalogue";
import { jsonLd, pageMeta } from "@/lib/seo";
import { publicOrigin } from "@/lib/site";

export const metadata = pageMeta("/");
export const revalidate = 3600;

export default async function Page() {
  const home = await catalogue().catch(() => null);
  const url = publicOrigin() + "/";
  const site = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "Film Picker", alternateName: "FilmPicker", url, inLanguage: "en" },
      {
        "@type": "WebApplication", name: "Film Picker", url, applicationCategory: "EntertainmentApplication",
        operatingSystem: "Web browser", description: metadata.description, image: publicOrigin() + "/share.png",
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(site) }} />
      <HomeView initial={home} />
    </>
  );
}