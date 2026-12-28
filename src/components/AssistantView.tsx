"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Loader2, Trash2, X } from "lucide-react";
import { chatKey, takePrompt } from "@/lib/chat";
import { api } from "@/lib/client";
import { historyFrom } from "@/lib/library";
import type { Recommendation } from "@/lib/types";
import type { Criteria } from "@/lib/validation";
import { GENRE_NAMES, LANGUAGES, MOODS, img, type MoodKey } from "@/lib/constants";
import { quickPrompts } from "@/lib/quickPicks";
import { RecommendationCard } from "./MovieCard";
import { ServicePicker } from "./Pickers";
import { useLibrary } from "./Providers";

interface Message { id: number; from: "user" | "ai"; text: string; movies?: Recommendation[]; error?: boolean; retry?: string; filters?: Criteria }
interface Session { messages: Message[]; criteria: Criteria | null; shown: number[] }

const MAX_MESSAGES = 30;
const empty: Session = { messages: [], criteria: null, shown: [] };

async function rerun(criteria: Criteria, history: ReturnType<typeof historyFrom>, shown: number[]) {
  const data = await api<{ movies: Recommendation[]; relaxed: string[] }>("/api/recommend", {
    body: { criteria, history, shown },
  });
  const reply = !data.movies.length ? "No new matches left. Remove a filter or start a new chat."
    : data.relaxed.length ? "I widened the search on " + data.relaxed.join(", ") + "."
    : "Here are the matches for your updated filters.";
  return { movies: data.movies, reply, criteria };
}

function activeFilters(c: Criteria): [string, Partial<Criteria>][] {
  const chips: [string, Partial<Criteria>][] = [];
  if (c.genres.length) chips.push([c.genres.map(g => GENRE_NAMES[g]).join(" / "), { genres: [] }]);
  if (c.moods.length) chips.push([c.moods.map(m => MOODS[m as MoodKey].label).join(", "), { moods: [] }]);
  if (c.languages.length) chips.push([c.languages.map(l => LANGUAGES.find(([k]) => l === k)?.[1] ?? l).join(", "), { languages: [] }]);
  if (c.runtimeMax) chips.push([`Up to ${c.runtimeMax} min`, { runtimeMax: null }]);
  if (c.runtimeMin) chips.push([`At least ${c.runtimeMin} min`, { runtimeMin: null }]);
  if (c.yearFrom || c.yearTo) chips.push([`${c.yearFrom ?? "Any year"} to ${c.yearTo ?? "now"}`, { yearFrom: null, yearTo: null }]);
  if (c.minRating) chips.push([`Rated ${c.minRating}+`, { minRating: 0 }]);
  if (c.keywords.length) chips.push([c.keywords.join(", "), { keywords: [] }]);
  if (c.similarTo.length) chips.push(["Like " + c.similarTo.join(", "), { similarTo: [] }]);
  if (c.excludeGenres.length || c.excludeKeywords.length) chips.push(["No " + [...c.excludeGenres.map(g => GENRE_NAMES[g]), ...c.excludeKeywords].join(", "), { excludeGenres: [], excludeKeywords: [] }]);
  if (c.popularity !== "any") chips.push([{ popular: "Popular", hidden: "Hidden gems", new: "New", toprated: "Top rated" }[c.popularity], { popularity: "any" }]);
  return chips;
}

export function AssistantView() {
  const { user, ready } = useLibrary();
  const owner = user?.id ?? "guest";
  if (!ready) return (
    <div className="shell chat-page py-8">
      <h1 className="eyebrow">AI Assistant</h1>
      <section className="chat-intro">
        <h2>What’s the mood?</h2>
        <p className="mt-4 text-muted">Get film suggestions by mood, genre, language or runtime. Choose a streaming service to narrow your list.</p>
        <p className="mt-6 text-sm text-muted" role="status">Loading your assistant…</p>
      </section>
    </div>
  );
  return <Conversation key={owner} owner={owner} />;
}

function Conversation({ owner }: { owner: string }) {
  const key = chatKey(owner);
  const params = useSearchParams();
  const { library, ready, remember, saveSettings } = useLibrary();
  const [session, setSession] = useState<Session>(empty);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [service, setService] = useState(0);
  const [busy, setBusy] = useState(false);
  const sessionRef = useRef(session);
  const busyRef = useRef(false);
  const generation = useRef(0);
  const asked = useRef("");
  const latest = useRef<HTMLDivElement>(null);

  const update = useCallback((next: Session) => {
    sessionRef.current = next;
    setSession(next);
    try { if (next.messages.length) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key); } catch {}
  }, [key]);

  useEffect(() => () => { generation.current++; }, []);

  useEffect(() => {
    if (!ready || loaded) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (Array.isArray(saved?.messages) && Array.isArray(saved.shown)) {
        sessionRef.current = saved;
        setSession(saved);
        if (saved.criteria?.streaming?.region === library.settings.region) setService(saved.criteria.streaming.id);
      }
    } catch {}
    setLoaded(true);
  }, [ready, loaded, library.settings.region, key]);

  const send = useCallback(async (raw: string, filters?: Criteria, serviceId = service) => {
    const message = raw.trim().slice(0, 600);
    if (message.length < 2 || busyRef.current) return;
    busyRef.current = true; setBusy(true); setText("");
    const run = generation.current;
    const before = sessionRef.current;
    const context = before.messages.filter((m) => m.from === "user").slice(-6).map((m) => m.text);
    update({ ...before, messages: [...before.messages, { id: Date.now(), from: "user" as const, text: message }].slice(-MAX_MESSAGES) });
    try {
      const history = historyFrom(library);
      const streaming = serviceId ? { id: serviceId, region: library.settings.region } : undefined;
      const data = filters
        ? await rerun({ ...filters, streaming }, history, before.shown.slice(-500))
        : await api<{ reply: string; movies: Recommendation[]; criteria: Criteria | null }>("/api/ai", {
          body: { message, context, streaming, previous: before.criteria, shown: before.shown.slice(-500), history },
        });
      if (run !== generation.current) return;
      const ids = data.movies.map((m) => m.id);
      const now = sessionRef.current;
      update({
        messages: [...now.messages, { id: Date.now() + 1, from: "ai" as const, text: data.reply, movies: data.movies }].slice(-MAX_MESSAGES),
        criteria: data.criteria, shown: [...new Set([...now.shown, ...ids])].slice(-500),
      });
      remember(ids, "ai");
    } catch (e) {
      if (run !== generation.current) return;
      const now = sessionRef.current;
      update({ ...now, messages: [...now.messages, { id: Date.now() + 1, from: "ai" as const, text: (e as Error).message, error: true, retry: message, filters }] });
    } finally {
      if (run === generation.current) { busyRef.current = false; setBusy(false); }
    }
  }, [library, remember, update, service]);

  // A prompt handed over from the home page runs once.
  useEffect(() => {
    if (!loaded || !ready) return;
    const typed = takePrompt(owner);
    const q = typed || params.get("q");
    if (!q || (!typed && asked.current === q)) return;
    asked.current = q;
    if (params.has("q")) window.history.replaceState(null, "", "/assistant");
    void send(q);
  }, [params, loaded, ready, send, owner]);

  // Anchor at the first result of the latest turn, not the last card.
  const last = session.messages.at(-1);
  useEffect(() => {
    if (session.messages.length > 2) latest.current?.scrollIntoView({ block: "start" });
  }, [last?.id, session.messages.length]);

  const clear = () => {
    generation.current++;
    busyRef.current = false;
    setBusy(false);
    setText("");
    setService(0);
    update(empty);
    window.scrollTo(0, 0);
  };
  const filters = session.criteria;
  const emptyChat = session.messages.length === 0;
  const composer = (
    <form className="chat-composer" onSubmit={e => { e.preventDefault(); void send(text); }}>
      <input value={text} maxLength={600} onChange={e => setText(e.target.value)}
        placeholder={emptyChat ? "A tense mystery set on a train…" : "Refine the list or start a new search…"} aria-label="Message Film Picker AI" />
      <button className="btn btn-primary" disabled={busy || text.trim().length < 2 || !ready} aria-label="Send"><ArrowUp size={20} /></button>
    </form>
  );

  return (
    <div className="shell chat-page py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="eyebrow">AI Assistant</h1>
        <div className="chat-tools flex flex-wrap items-center gap-2">
          <ServicePicker region={library.settings.region} value={service} disabled={busy || !ready} onChange={id => {
            setService(id);
            if (filters) {
              void send(id ? "Filter by selected streaming service" : "Search all services", filters, id);
            }
          }} />
          <button type="button" className="chip" aria-pressed={library.settings.noSpoilers} onClick={() => saveSettings({ ...library.settings, noSpoilers: !library.settings.noSpoilers })}>No spoilers</button>
          {!emptyChat && <button type="button" className="btn btn-ghost !min-h-10" onClick={clear}><Trash2 size={16} />Clear</button>}
        </div>
      </div>
      {emptyChat ? (
        <section className="chat-intro">
          <h2>What’s the mood?</h2>
          <p className="mt-4 text-muted">Start with a film you love, how much time you have or a genre you’d rather skip.</p>
          {composer}
          <div className="grid gap-x-7 sm:grid-cols-2">
            {quickPrompts.map((prompt, i) => (
              <button key={prompt} disabled={!ready} type="button" className="chat-example" onClick={() => send(prompt)}>
                <img width={68} height={42} alt="" src={img(["/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg", "/u7kuUaySqXBVAtqEl9vkTkAzHV9.jpg", "/8sNiAPPYU14PUepFNeSNGUTiHW.jpg", "/6n53UI4mX9QMfe2S0Pgt8mGebY1.jpg"][i], "w300")!} />
                {prompt}<ArrowRight size={16} className="ml-auto shrink-0" />
              </button>
            ))}
          </div>
          <p className="mt-7 text-xs text-muted">The assistant turns your request into filters. Movie data comes from TMDB.</p>
        </section>
      ) : (
        <>
          <div className="chat-log mt-6 min-h-[46vh] space-y-5" role="log" aria-live="polite">
            {session.messages.map(m => (
              <div key={m.id} ref={m === last ? latest : undefined} className={`animate-fade ${m.from === "user" ? "flex justify-end" : ""}`}>
                <p className={`inline-block max-w-[95%] text-sm leading-relaxed wrap-anywhere ${m.from === "user" ? "rounded-lg bg-raised px-5 py-3 font-medium" : m.error ? "text-amber-300" : "text-muted"}`}>{m.text}</p>
                {m.retry && <div className="mt-3 flex gap-2">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => send(m.retry!, m.filters)}>Retry</button>
                  <a href="/discover" className="btn btn-ghost">Choose filters</a>
                </div>}
                {m === last && m.from === "ai" && !m.error && filters && !busy && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {activeFilters(filters).map(([label, patch], i) => <button key={i} type="button"
                      className="chip flex max-w-full items-center gap-2 !text-xs" aria-label={"Remove filter " + label}
                      onClick={() => send("Remove filter: " + label, { ...filters, ...patch })}>
                      <span className="truncate">{label}</span><X size={14} className="shrink-0" />
                    </button>)}
                  </div>
                )}
                {!!m.movies?.length && <div className="mt-5 grid gap-4 lg:grid-cols-2">{m.movies.map(movie => <RecommendationCard key={movie.id} movie={movie} />)}</div>}
              </div>
            ))}
            {busy && <p role="status" className="inline-flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" />Finding films…</p>}
          </div>
          {last?.movies?.length && filters ? <div className="mt-5 flex flex-wrap gap-2">
            <button className="chip" onClick={() => send("Show more like these", filters)}>More like these</button>
            {!filters.runtimeMax && (!filters.runtimeMin || filters.runtimeMin < 90) && <button className="chip" onClick={() => send("Under 90 minutes", { ...filters, runtimeMax: 89 })}>Under 90 minutes</button>}
            {filters.popularity !== "hidden" && <button className="chip" onClick={() => send("Show hidden gems", { ...filters, popularity: "hidden" })}>Hidden gems</button>}
          </div> : null}
          {composer}
        </>
      )}
    </div>
  );
}
