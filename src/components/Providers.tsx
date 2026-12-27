"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { emptyLibrary, mergeWatchlists, parseGuest, RECENT_LIMIT, toSaved, type Library, type Settings } from "@/lib/library";
import { loadAccount, remote, supabase } from "@/lib/supabase";
import type { Movie, SavedMovie } from "@/lib/types";

const KEY = "filmpicker:guest";
const readGuest = () => { try { return parseGuest(localStorage.getItem(KEY)); } catch { return emptyLibrary(); } };
const writeGuest = (lib: Library) => { try { localStorage.setItem(KEY, JSON.stringify(lib)); return true; } catch { return false; } };

export interface User { id: string; email: string }
interface Context {
  ready: boolean;
  user: User | null;
  library: Library;
  guestPending: SavedMovie[];
  toast: (message: string) => void;
  inWatchlist: (id: number) => boolean;
  toggleWatchlist: (movie: Omit<SavedMovie, "addedAt">) => void;
  rate: (movie: Movie, rating: number | null) => void;
  toggleWatched: (id: number) => void;
  toggleRejected: (id: number) => void;
  remember: (ids: number[], source: string) => void;
  clearHistory: () => void;
  saveSettings: (settings: Settings) => Promise<boolean>;
  mergeGuest: () => Promise<void>;
  dismissMerge: () => void;
  signOut: () => Promise<void>;
}

const LibraryContext = createContext<Context | null>(null);
export const useLibrary = () => useContext(LibraryContext)!;

export function Providers({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [library, setLibrary] = useState<Library>(emptyLibrary);
  const [guestPending, setGuestPending] = useState<SavedMovie[]>([]);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const current = useRef(library);
  const userRef = useRef<User | null>(null);

  const toast = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 3500);
  }, []);

  const put = useCallback((next: Library) => { current.current = next; setLibrary(next); }, []);

  useEffect(() => {
    let alive = true;
    const guest = () => { userRef.current = null; setUser(null); setGuestPending([]); put(readGuest()); setReady(true); };
    if (!supabase) { guest(); return; }
    const signedIn = async (u: User) => {
      if (userRef.current?.id === u.id) return;
      userRef.current = u;
      setReady(false);
      try {
        const account = await loadAccount(u.id);
        if (!alive || userRef.current?.id !== u.id) return;
        setUser(u);
        put(account);
        const saved = new Set(account.watchlist.map((m) => m.id));
        setGuestPending(readGuest().watchlist.filter((m) => !saved.has(m.id)));
      } catch {
        if (!alive) return;
        guest();
        toast("Couldn't load your account. Showing this browser's list instead.");
        return;
      }
      setReady(true);
    };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Deferred: calling Supabase inside this callback can deadlock the auth lock.
      setTimeout(() => {
        if (!alive) return;
        if (session?.user) void signedIn({ id: session.user.id, email: session.user.email ?? "" });
        else guest();
      }, 0);
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [put, toast]);

  /** Optimistic update; rolls back if the account write fails. */
  const commit = useCallback((change: (lib: Library) => Library, write?: (userId: string) => PromiseLike<unknown>) => {
    const before = current.current;
    const next = change(before);
    put(next);
    const u = userRef.current;
    if (!u) {
      if (!writeGuest(next)) toast("Your browser is blocking storage, so this won't be kept after you leave.");
    } else if (write) {
      Promise.resolve(write(u.id)).catch(() => { put(before); toast("Couldn't save that to your account. Please try again."); });
    }
  }, [put, toast]);

  const value = useMemo<Context>(() => {
    const flag = (field: "watched" | "rejected", id: number) => {
      const on = !current.current[field].includes(id);
      commit(
        (l) => ({ ...l, [field]: on ? [...l[field], id] : l[field].filter((x) => x !== id) }),
        (uid) => remote.setFlag(uid, field === "watched" ? "watched_movies" : "rejected_movies", id, on),
      );
      return on;
    };
    return {
      ready, user, library, guestPending, toast,
      inWatchlist: (id) => library.watchlist.some((m) => m.id === id),
      toggleWatchlist: (movie) => {
        if (current.current.watchlist.some((m) => m.id === movie.id)) {
          commit((l) => ({ ...l, watchlist: l.watchlist.filter((m) => m.id !== movie.id) }), (uid) => remote.removeFromWatchlist(uid, movie.id));
          toast(`Removed ${movie.title} from your watchlist`);
        } else {
          const saved = toSaved(movie);
          commit((l) => ({ ...l, watchlist: [saved, ...l.watchlist] }), (uid) => remote.addToWatchlist(uid, [saved]));
          toast(`Added ${movie.title} to your watchlist`);
        }
      },
      rate: (movie, rating) => commit((l) => {
        const ratings = { ...l.ratings };
        if (rating === null) delete ratings[movie.id];
        else ratings[movie.id] = { rating, genreIds: movie.genreIds };
        return { ...l, ratings };
      }, (uid) => remote.setRating(uid, movie.id, rating, movie.genreIds)),
      toggleWatched: (id) => { toast(flag("watched", id) ? "Marked as watched" : "Removed from watched"); },
      toggleRejected: (id) => { toast(flag("rejected", id) ? "Got it. You won't be recommended this." : "It can be recommended again"); },
      remember: (ids, source) => {
        if (!ids.length) return;
        commit((l) => ({ ...l, recent: [...l.recent.filter((x) => !ids.includes(x)), ...ids].slice(-RECENT_LIMIT) }),
          (uid) => remote.addHistory(uid, ids, source));
      },
      clearHistory: () => { commit((l) => ({ ...l, recent: [] }), (uid) => remote.clearHistory(uid)); toast("Recommendation history cleared"); },
      saveSettings: async (settings) => {
        try {
          if (userRef.current) await remote.saveSettings(userRef.current.id, settings);
          const next = { ...current.current, settings };
          put(next);
          if (!userRef.current && !writeGuest(next)) throw new Error("storage");
          toast("Preferences saved");
          return true;
        } catch { toast("Couldn't save your preferences. Please try again."); return false; }
      },
      mergeGuest: async () => {
        const u = userRef.current;
        if (!u || !guestPending.length) return;
        try {
          await remote.addToWatchlist(u.id, guestPending);
          put({ ...current.current, watchlist: mergeWatchlists(current.current.watchlist, guestPending) });
          // Cleared only after the account confirmed the copy.
          writeGuest({ ...readGuest(), watchlist: [] });
          setGuestPending([]);
          toast("Guest watchlist merged into your account");
        } catch { toast("Merge failed. Your guest list is still safe in this browser."); }
      },
      dismissMerge: () => setGuestPending([]),
      signOut: async () => { await supabase?.auth.signOut(); },
    };
  }, [ready, user, library, guestPending, toast, commit, put]);

  return (
    <LibraryContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 lg:bottom-8">
        {message && <p className="overlay animate-fade rounded-md px-5 py-3 text-sm ">{message}</p>}
      </div>
    </LibraryContext.Provider>
  );
}
