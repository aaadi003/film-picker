"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Compass, Dices, Home, MessageCircle, Search, User, X } from "lucide-react";
import { img, year } from "@/lib/constants";
import { api } from "@/lib/client";
import type { Movie } from "@/lib/types";
import { Logo } from "./Logo";
import { useLibrary } from "./Providers";

export const NAV = [
  { href: "/", label: "Home", short: "Home", icon: Home },
  { href: "/discover", label: "Discover", short: "Discover", icon: Compass },
  { href: "/assistant", label: "AI Assistant", short: "AI", icon: MessageCircle },
  { href: "/roulette", label: "Roulette", short: "Roulette", icon: Dices },
  { href: "/watchlist", label: "Watchlist", short: "Watchlist", icon: Bookmark },
];

const mobileNav = [...NAV.filter(n => n.href !== "/roulette"), { href: "/profile", short: "Profile", icon: User }];

function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ movies: Movie[]; loading: boolean; error: string; done: boolean }>({ movies: [], loading: false, error: "", done: false });
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    input.current?.focus();
  }, []);
  useEffect(() => {
    const q = query.trim();
    setActive(-1);
    if (q.length < 2) { setState({ movies: [], loading: false, error: "", done: false }); return; }
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "" }));
    const timer = setTimeout(async () => {
      try {
        const data = await api<{ movies: Movie[] }>(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        setState({ movies: data.movies.slice(0, 6), loading: false, error: "", done: true });
      } catch (error) {
        if ((error as Error).name !== "AbortError") setState({ movies: [], loading: false, error: (error as Error).message, done: true });
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const go = (href: string) => { onClose(); router.push(href); };

  return (
    <dialog ref={dialog} aria-label="Search movies" onCancel={onClose} onClick={onClose} className="search-dialog">
      <div className="overlay animate-fade rounded-xl p-4" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (state.movies[active]) go(`/movie/${state.movies[active].id}`);
          else if (query.trim()) go(`/search?q=${encodeURIComponent(query.trim())}`);
        }} className="flex gap-2">
          <input ref={input} className="field" value={query} maxLength={120} placeholder="Search movie titles" aria-label="Search movie titles"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, state.movies.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
            }} />
          <button type="button" className="btn btn-ghost !px-3" onClick={onClose} aria-label="Close search"><X className="size-5" /></button>
        </form>
        <div aria-live="polite">
          {state.loading && <p className="p-4 text-sm text-muted">Searching…</p>}
          {state.error && <p className="p-4 text-sm text-amber-300">{state.error}</p>}
          {!state.loading && state.done && !state.error && !state.movies.length && <p className="p-4 text-sm text-muted">No movies match “{query.trim()}”.</p>}
          {!state.loading && state.movies.length > 0 && (
            <ul className="mt-2">
              {state.movies.map((m, i) => (
                <li key={m.id}>
                  <button type="button" onClick={() => go(`/movie/${m.id}`)} className={`flex w-full cursor-pointer items-center gap-3 rounded-md p-2 text-left hover:bg-white/10 ${i === active ? "bg-white/10" : ""}`}>
                    {m.posterPath ? <img src={img(m.posterPath, "w92")!} alt="" className="h-16 w-11 rounded-md object-cover" /> : <span className="h-16 w-11 rounded-md bg-raised" />}
                    <span><span className="block font-semibold">{m.title}</span><span className="text-xs text-muted">{year(m.releaseDate)} · {m.rating ? `${m.rating.toFixed(1)} TMDB` : "Not rated"}</span></span>
                  </button>
                </li>
              ))}
              <li><button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}>See all results</button></li>
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function Navbar() {
  const path = usePathname() || "/";
  const home = path === "/" || path === "/index";
  const { user, library, guestPending, mergeGuest, dismissMerge } = useLibrary();
  const [searching, setSearching] = useState(false);
  const isActive = (href: string) => (href === "/" ? home : path.startsWith(href));
  useEffect(() => setSearching(false), [path]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea, select"))) return;
      event.preventDefault();
      setSearching(true);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <>
      <header className="masthead sticky top-0 z-40">
        <div className="shell flex items-center justify-between gap-3">
          <Link href="/" aria-label="FilmPicker home"><Logo /></Link>
          <nav aria-label="Main" className="desktop-nav hidden lg:flex">
            {NAV.filter(n => !home || n.href !== "/roulette").map((n) => (
              <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined}>
                {n.label}
                {n.href === "/watchlist" && !!library.watchlist.length && <span className="text-accent"> {library.watchlist.length}</span>}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <button type="button" className="search-launch" onClick={() => setSearching(true)} aria-label="Search films" aria-keyshortcuts="/">
              <Search size={18} /><span>Search films</span><kbd>/</kbd>
            </button>
            {!home && <Link href="/roulette" aria-label="Movie Roulette" className="grid size-10 place-items-center lg:hidden"><Dices size={21} /></Link>}
            <Link href="/profile" className="hidden size-10 place-items-center text-white/80 hover:text-white lg:grid" aria-label="Your profile"><User size={21} /></Link>
            {!user && <Link href="/login" className="btn btn-ghost login-link">Log in</Link>}
          </div>
        </div>
      </header>

      {guestPending.length > 0 && (
        <div className="shell mt-3">
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-4 text-sm" role="region" aria-label="Merge guest watchlist">
            <p>You saved {guestPending.length} movie{guestPending.length > 1 ? "s" : ""} as a guest. Add {guestPending.length > 1 ? "them" : "it"} to your account?</p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary" onClick={mergeGuest}>Merge</button>
              <button type="button" className="btn btn-ghost" onClick={dismissMerge}>Not now</button>
            </div>
          </div>
        </div>
      )}

      <nav aria-label="Mobile" className="overlay mobile-nav fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 !border-x-0 !border-b-0 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {mobileNav.map((n) => (
          <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${isActive(n.href) ? "text-accent" : "text-muted"}`}>
            <n.icon className="size-5" />
            {n.short}
          </Link>
        ))}
      </nav>
      {searching && <SearchDialog onClose={() => setSearching(false)} />}
    </>
  );
}
