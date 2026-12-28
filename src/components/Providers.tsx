"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { emptyLibrary, mergeWatchlists, RECENT_LIMIT, toSaved, type Library, type Settings } from "@/lib/library";
import { loadAccount, remote, supabase } from "@/lib/supabase";
import type { Movie, SavedMovie } from "@/lib/types";

import { guestKey, persistGuest, readGuest, setFlag, type LibraryEdit } from "@/lib/guest";
import { resetConversation } from "@/lib/chat";

export interface User { id: string; email: string }
interface Context {
  ready: boolean;
  temporary: boolean;
  retrySave: () => void;
  user: User | null;
  library: Library;
  guestPending: SavedMovie[];
  toast: (message: string) => void;
  inWatchlist: (id: number) => boolean;
  toggleWatchlist: (movie: Omit<SavedMovie, "addedAt">) => void;
  rate: (movie: Pick<Movie, "id" | "genreIds">, rating: number | null) => void;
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

  const [temporary, setTemporary] = useState(false);
  const pending = useRef<LibraryEdit[]>([]);
  const confirmed = useRef(emptyLibrary());
  const queue = useRef(Promise.resolve());
  const generation = useRef(0);

  const publish = useCallback((base: Library) => {
    confirmed.current = base;
    put(pending.current.reduce((state, change) => change(state), base));
  }, [put]);

  useEffect(() => {
    let alive = true;
    // Invalidate late responses before a new library becomes visible.
    function start(owner: User | null) {
      generation.current++;
      if (userRef.current && userRef.current.id !== owner?.id) resetConversation();
      try {
        const previous = sessionStorage.getItem("filmpicker:owner");
        const identity = owner?.id ?? "guest";
        if (previous && previous !== identity) resetConversation();
        sessionStorage.setItem("filmpicker:owner", identity);
      } catch { /* Storage is optional. */ }
      userRef.current = owner;
      pending.current = [];
      queue.current = Promise.resolve();
      setTemporary(false);
      setUser(null);
      setGuestPending([]);
      setMessage("");
      publish(owner ? emptyLibrary() : readGuest());
      setReady(!owner);
    }
    const signedIn = async (u: User) => {
      if (userRef.current?.id === u.id) return;
      start(u);
      const run = generation.current;
      try {
        const account = await loadAccount(u.id);
        if (!alive || run !== generation.current) return;
        setUser(u);
        publish(account);
        const saved = new Set(account.watchlist.map(m => m.id));
        setGuestPending(readGuest().watchlist.filter(m => !saved.has(m.id)));
        setReady(true);
      } catch {
        if (!alive || run !== generation.current) return;
        start(null);
        toast("Couldn't load your account. Showing this browser's list instead.");
      }
    };
    function sync(event: StorageEvent) {
      if ((event.key === guestKey || event.key === null) && !userRef.current) {
        const next = readGuest();
        // Keep a draft profile form intact when another tab only changed a film.
        if (JSON.stringify(next.settings) === JSON.stringify(confirmed.current.settings)) {
          next.settings = confirmed.current.settings;
        }
        publish(next);
      }
    }
    window.addEventListener("storage", sync);
    try { sessionStorage.removeItem("filmpicker:chat"); } catch {}
    if (!supabase) start(null);
    const subscription = supabase?.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (!alive) return;
        if (session?.user) void signedIn({ id: session.user.id, email: session.user.email ?? "" });
        else if (userRef.current || _event === "INITIAL_SESSION") start(null);
      }, 0);
    }).data.subscription;
    return () => {
      alive = false;
      generation.current++;
      userRef.current = null;
      window.removeEventListener("storage", sync);
      subscription?.unsubscribe();
    };
  }, [publish, toast]);

  const flushGuest = useCallback(async () => {
    if (userRef.current || !pending.current.length) return true;
    const run = generation.current;
    const changes = pending.current.slice();
    try {
      const saved = await persistGuest(changes);
      if (run !== generation.current) return false;
      pending.current.splice(0, changes.length);
      publish(saved);
      setTemporary(false);
      return true;
    } catch {
      if (run === generation.current) { setMessage(""); setTemporary(true); }
      return false;
    }
  }, [publish]);

  // Serialize writes. The displayed state is the last confirmed snapshot plus outstanding edits.
  const commit = useCallback((change: LibraryEdit, write: (id: string) => PromiseLike<unknown>, success?: string) => {
    if (!ready || userRef.current !== user) return Promise.resolve(false);
    const run = generation.current;
    pending.current.push(change);
    put(change(current.current));
    const result = queue.current.then(async () => {
      if (run !== generation.current) return false;
      if (user) {
        let saved = false;
        try { await write(user.id); saved = true; } catch { /* discard only this edit */ }
        if (run !== generation.current) return false;
        pending.current.shift();
        publish(saved ? change(confirmed.current) : confirmed.current);
        if (!saved) { toast("Couldn't save that to your account. Please try again."); return false; }
      } else if (!await flushGuest()) return false;
      if (success && run === generation.current) toast(success);
      return true;
    });
    queue.current = result.then(() => {});
    return result;
  }, [flushGuest, publish, put, ready, toast, user]);

  const value = useMemo<Context>(() => {
    function flag(field: "watched" | "rejected", id: number) {
      const on = !current.current[field].includes(id);
      void commit(
        l => ({ ...l, [field]: setFlag(l[field], id, on) }),
        uid => remote.setFlag(uid, field === "watched" ? "watched_movies" : "rejected_movies", id, on),
        field === "watched" ? (on ? "Marked as watched" : "Removed from watched") :
          (on ? "Marked as not for me" : "Removed from rejected films"),
      );
    }
    return {
      ready, user, library, guestPending, toast, temporary,
      retrySave: () => {
        queue.current = queue.current.then(async () => {
          if (await flushGuest()) toast("Saved in this browser");
          else toast("Storage is still unavailable");
        });
      },
      inWatchlist: id => library.watchlist.some(m => m.id === id),
      toggleWatchlist: movie => {
        const remove = current.current.watchlist.some(m => m.id === movie.id);
        const saved = toSaved(movie);
        void commit(l => {
          const others = l.watchlist.filter(m => m.id !== movie.id);
          return { ...l, watchlist: remove ? others : [saved, ...others] };
        }, uid => remove ? remote.removeFromWatchlist(uid, movie.id) : remote.addToWatchlist(uid, [saved]),
          (remove ? "Removed " : "Added ") + movie.title + (remove ? " from" : " to") + " your watchlist");
      },
      rate: (movie, rating) => commit((l) => {
        const ratings = { ...l.ratings };
        if (rating === null) delete ratings[movie.id];
        else ratings[movie.id] = { rating, genreIds: movie.genreIds };
        return { ...l, ratings };
      }, (uid) => remote.setRating(uid, movie.id, rating, movie.genreIds)),
      toggleWatched: id => flag("watched", id),
      toggleRejected: id => flag("rejected", id),
      remember: (ids, source) => {
        if (ids.length) void commit(l => ({ ...l, recent: [...l.recent.filter(x => !ids.includes(x)), ...ids].slice(-RECENT_LIMIT) }),
          uid => remote.addHistory(uid, ids, source));
      },
      clearHistory: () => commit(l => ({ ...l, recent: [] }), uid => remote.clearHistory(uid), "Recommendation history cleared"),
      saveSettings: settings => commit(l => ({ ...l, settings }), uid => remote.saveSettings(uid, settings), "Preferences saved"),
      mergeGuest: async () => {
        if (!user || !guestPending.length) return;
        const run = generation.current;
        const saved = await commit(l => ({ ...l, watchlist: mergeWatchlists(l.watchlist, guestPending) }),
          uid => remote.addToWatchlist(uid, guestPending));
        if (!saved || run !== generation.current) return;
        const copied = new Set(guestPending.map(m => m.id));
        setGuestPending([]);
        try {
          await persistGuest([l => ({ ...l, watchlist: l.watchlist.filter(m => !copied.has(m.id)) })]);
          if (run === generation.current) toast("Guest watchlist merged into your account");
        } catch { if (run === generation.current) toast("Saved to your account. A copy remains on this device."); }
      },
      dismissMerge: () => setGuestPending([]),
      signOut: async () => {
        const result = await supabase?.auth.signOut();
        if (result?.error) toast("Sign out failed. Please try again.");
        else resetConversation();
      },
    };
  }, [ready, user, library, guestPending, toast, commit, temporary, flushGuest]);

  return (
    <LibraryContext.Provider value={value}>
      {temporary && <div role="alert" className="sticky top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-2 text-sm text-black">
        Changes are temporary. This browser couldn’t save them.
        <button className="cursor-pointer font-bold underline" onClick={value.retrySave}>Retry save</button>
      </div>}
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 lg:bottom-8">
        {message && <p className="overlay animate-fade rounded-md px-5 py-3 text-sm ">{message}</p>}
      </div>
    </LibraryContext.Provider>
  );
}
