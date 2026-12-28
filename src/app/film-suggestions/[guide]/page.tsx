import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { guides, type GuideName } from "@/lib/guides";
import { pageMeta, jsonLd } from "@/lib/seo";
import { publicOrigin } from "@/lib/site";
import { img } from "@/lib/constants";

type Props = { params: Promise<{ guide: GuideName }> };
export const dynamicParams = false;
export function generateStaticParams() { return Object.keys(guides).map(guide => ({ guide })); }
export async function generateMetadata({ params }: Props) {
  const { guide } = await params;
  if (!Object.hasOwn(guides, guide)) notFound();
  return pageMeta(`/film-suggestions/${guide}`);
}

export default async function GuidePage({ params }: Props) {
  const { guide } = await params;
  if (!Object.hasOwn(guides, guide)) notFound();
  const { title, intro, films } = guides[guide];
  const list = {
    "@context": "https://schema.org", "@type": "ItemList", name: title,
    itemListElement: films.map((film, i) => ({ "@type": "ListItem", position: i + 1, url: publicOrigin() + "/movie/" + film.id })),
  };
  return <article className="shell !max-w-5xl py-10 sm:py-16">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(list) }} />
    <Link href="/film-suggestions" className="eyebrow">Film suggestions</Link>
    <h1 className="h-page mt-4">{title}</h1>
    <p className="mt-4 max-w-2xl leading-relaxed text-muted">{intro}</p>
    <ol className="mt-8 divide-y divide-line">
      {films.map((film, i) => <li key={film.id} className="grid gap-5 py-8 sm:grid-cols-[38%_1fr]">
        <Link href={"/movie/" + film.id} aria-label={"View " + film.title}>
          <img alt="" width="780" height="439" className="aspect-video rounded-lg object-cover" loading={i ? "lazy" : "eager"} src={img(film.image, "w780")!}/>
        </Link>
        <div>
          <p className="text-sm font-semibold text-accent-soft">{film.runtime} min · {film.year}</p>
          <h2 className="h-section mt-1"><Link className="hover:underline" href={"/movie/" + film.id}>{film.title}</Link></h2>
          <p className="my-3 leading-relaxed text-white/80">{film.reason}</p>
          <Link href={"/movie/" + film.id} className="inline-flex items-center gap-1 text-sm font-semibold text-accent-soft">Where to watch <ArrowUpRight size={16}/></Link>
        </div>
      </li>)}
    </ol>
    <Link className="btn btn-ghost" href="/discover">Find more films</Link>
  </article>;
}
