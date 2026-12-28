import { version } from "../../package.json";
import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  const columns: [string, [string, string][]][] = [
    ["Explore", [["/", "Home"], ["/discover", "Discover"], ["/film-suggestions", "Film suggestions"], ["/assistant", "AI Assistant"], ["/roulette", "Movie Roulette"], ["/watchlist", "My Watchlist"]]],
    ["Together", [["/together", "Watch together"], ["/compare", "Compare Movies"], ["/discover?preset=hidden", "Hidden Gems"]]],
    ["Company", [["/about", "About"], ["/privacy", "Privacy Policy"], ["/terms", "Terms and Conditions"], ["/contact", "Contact"]]],
  ];
  return (
    <footer className="mt-16 border-t border-white/10 bg-surface pb-24 pt-12 lg:pb-10">
      <div className="shell grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted">Less scrolling. More watching.</p>
        </div>
        {columns.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2 className="mb-3 text-sm font-semibold">{title}</h2>
            <ul className="space-y-2 text-sm text-muted">
              {links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="shell mt-10 border-t border-white/10 pt-6 text-xs text-muted">
        <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" className="mb-3 inline-block"><img src="/tmdb-logo.svg" alt="TMDB" height={14} className="h-3.5 w-auto" /></a>
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Movie data and images are provided by <a className="underline" href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">The Movie Database (TMDB)</a>. Streaming availability data is provided by JustWatch.</p>
        <p className="mt-2">© {new Date().getFullYear()} Film Picker <span className="ml-1">v{version}</span></p>
      </div>
    </footer>
  );
}
