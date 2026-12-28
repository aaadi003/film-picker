"use client";
import Link from "next/link";
import { useState } from "react";
import { GENRES } from "@/lib/constants";
import { viewWatchlist, type SortKey } from "@/lib/library";
import { MovieCard } from "./MovieCard";
import { useLibrary } from "./Providers";
import { CardSkeletons, EmptyState } from "./States";

export function WatchlistView() {
  const { library, user, ready, temporary } = useLibrary();
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState(0);
  const [sort, setSort] = useState<SortKey>("added");
  const shown = viewWatchlist(library.watchlist, query, genre || null, sort);

  return (
    <div className="shell py-10">
      <h1 className="h-page">My Watchlist</h1>
      <p className="mt-2 text-muted">
        {library.watchlist.length} saved. {temporary ? "Temporary list. Retry saving before leaving." : user ? "Synced to your account." : <>Stored in this browser. <Link href="/login" className="text-accent-soft underline">Log in</Link> to keep it across devices.</>}
      </p>
      {!ready ? <div className="mt-8"><CardSkeletons count={6} /></div> : !library.watchlist.length ? (
        <div className="mt-8"><EmptyState title="Nothing saved yet">Tap the bookmark on any movie. <br /><Link href="/discover" className="btn btn-primary mt-4">Discover movies</Link></EmptyState></div>
      ) : (
        <>
          <div className="my-6 grid gap-3 sm:grid-cols-3">
            <input className="field" placeholder="Search your watchlist" aria-label="Search your watchlist" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className="field" aria-label="Filter by genre" value={genre} onChange={(e) => setGenre(Number(e.target.value))}>
              <option value={0}>All genres</option>
              {GENRES.filter((g) => library.watchlist.some((m) => m.genreIds.includes(g.id))).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            <select className="field" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="added">Recently added</option>
              <option value="title">Title A to Z</option>
              <option value="rating">Highest rated</option>
              <option value="release">Newest release</option>
            </select>
          </div>
          {shown.length ? <div className="grid-movies">{shown.map((m) => <MovieCard key={m.id} movie={m} />)}</div>
            : <EmptyState title="No saved movies match">Clear the search or genre filter.</EmptyState>}
        </>
      )}
    </div>
  );
}
