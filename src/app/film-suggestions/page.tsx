import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WatchlistButton } from "@/components/MovieCard";
import { img, year } from "@/lib/constants";
import { pageMeta } from "@/lib/seo";
import { features } from "@/lib/spotlight";

export const metadata = pageMeta("/film-suggestions");

const picks = [
  [244786, "For a short, intense evening", "A drummer and his teacher turn a rehearsal room into a pressure cooker. Choose this if you enjoy the tension of a close sporting final, even if you’ve never listened to jazz."],
  [129, "For a little wonder", "The best reason to visit Chihiro’s spirit world is the time you get to spend there. Between the strange creatures and the bustling bathhouse, a quiet train ride might be the scene you remember most."],
  [313369, "For a bittersweet date night", "One of you wants a romance and the other wants music. This one opens with a dance in a traffic jam and leaves you with a question worth talking about on the way home."],
  [496243, "For a group that likes a twist", "Start with the comedy of a family improvising its way into a wealthy household. Pay attention to the layout of the house. If everyone’s going in fresh, skip the trailer."],
  [693134, "For a big-screen weekend", "Save a long evening for the desert landscapes and the rumble of sandworms. Watch the first Dune before this one so the competing loyalties on Arrakis make sense."],
] as const;

export default function Suggestions() {
  return (
    <article className="shell !max-w-5xl py-10 sm:py-16">
      <p className="eyebrow">Film Picker</p>
      <h1 className="h-page mt-4">Five film suggestions for tonight</h1>
      <p className="mt-4 max-w-2xl text-muted">Choose by the kind of evening you want. These picks run from shortest to longest. Open a film to see its trailer and where to watch it in your region.</p>
      <ol className="mt-8 divide-y divide-line">
        {picks.map(([id, occasion, reason]) => {
          const film = features.find(f => f.id === id)!;
          const href = "/movie/" + id;
          return (
            <li key={id} className="grid gap-5 py-7 sm:grid-cols-[35%_1fr]">
              <Link href={href} aria-label={"View " + film.title}>
                <img loading="lazy" src={img(film.backdrop, "w780")!} width={780} height={439} className="aspect-video w-full rounded-lg object-cover" alt="" />
              </Link>
              <div>
                <p className="text-sm font-semibold text-accent-soft">{occasion}</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <h2 className="h-section"><Link href={href}>{film.title}</Link></h2>
                  <WatchlistButton movie={film} />
                </div>
                <p className="text-sm text-muted">{year(film.releaseDate)} · {film.runtime} min</p>
                <p className="mt-3 leading-relaxed text-white/85">{reason}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <nav aria-label="More film suggestions" className="guide-links border-y border-line py-4">
        <Link prefetch={false} href="/film-suggestions/hindi-comedies">Hindi comedies under two hours <ArrowRight /></Link>
        <Link prefetch={false} href="/film-suggestions/family-movies">Weekend family films <ArrowRight /></Link>
      </nav>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link className="btn btn-primary" href="/discover">Find more films <ArrowRight size={16}/></Link>
        <Link className="btn btn-ghost" href="/together">Pick a film together</Link>
      </div>
    </article>
  );
}
