"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { historyFrom } from "@/lib/library";
import type { Recommendation } from "@/lib/types";
import type { Criteria } from "@/lib/validation";
import { EXAMPLE_PROMPTS } from "./HomeView";
import { RecommendationCard } from "./MovieCard";
import { useLibrary } from "./Providers";

interface Message { id: number; from: "user" | "ai"; text: string; movies?: Recommendation[]; error?: boolean; retry?: string }
interface Session { messages: Message[]; criteria: Criteria | null; shown: number[] }

const KEY = "filmpicker:chat";
const MAX_MESSAGES = 30;
const empty: Session = { messages: [], criteria: null, shown: [] };

export function AssistantView() {
  const params = useSearchParams();
  const { library, ready, remember, saveSettings } = useLibrary();
  const [session, setSession] = useState<Session>(empty);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const sessionRef = useRef(session);
  const busyRef = useRef(false);
  const generation = useRef(0);
  const asked = useRef("");
  const end = useRef<HTMLDivElement>(null);

  const update = useCallback((next: Session) => {
    sessionRef.current = next;
    setSession(next);
    try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (saved?.messages) { sessionRef.current = saved; setSession(saved); }
    } catch {}
    setLoaded(true);
  }, []);

  const send = useCallback(async (raw: string) => {
    const message = raw.trim().slice(0, 600);
    if (message.length < 2 || busyRef.current) return;
    busyRef.current = true; setBusy(true); setText("");
    const run = generation.current;
    const before = sessionRef.current;
    const context = before.messages.filter((m) => m.from === "user").slice(-6).map((m) => m.text);
    update({ ...before, messages: [...before.messages, { id: Date.now(), from: "user" as const, text: message }].slice(-MAX_MESSAGES) });
    try {
      const data = await api<{ reply: string; movies: Recommendation[]; criteria: Criteria | null }>("/api/ai", {
        body: { message, context, previous: before.criteria, shown: before.shown.slice(-100), history: historyFrom(library) },
      });
      if (run !== generation.current) return;
      const ids = data.movies.map((m) => m.id);
      const now = sessionRef.current;
      update({
        messages: [...now.messages, { id: Date.now() + 1, from: "ai" as const, text: data.reply, movies: data.movies }].slice(-MAX_MESSAGES),
        criteria: data.criteria, shown: [...now.shown, ...ids].slice(-100),
      });
      remember(ids, "ai");
    } catch (e) {
      if (run !== generation.current) return;
      const now = sessionRef.current;
      update({ ...now, messages: [...now.messages, { id: Date.now() + 1, from: "ai" as const, text: (e as Error).message, error: true, retry: message }] });
    } finally {
      if (run === generation.current) { busyRef.current = false; setBusy(false); }
    }
  }, [library, remember, update]);

  // A prompt handed over from the home page runs once.
  useEffect(() => {
    const q = params.get("q");
    if (!q || !loaded || !ready || asked.current === q) return;
    asked.current = q;
    window.history.replaceState(null, "", "/assistant");
    void send(q);
  }, [params, loaded, ready, send]);

  useEffect(() => { if (session.messages.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [session.messages.length, busy]);

  const clear = () => { generation.current++; busyRef.current = false; setBusy(false); update(empty); };

  return (
    <div className="shell !max-w-4xl py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold">AI Assistant</h1>
            <p className="text-sm text-muted">Every film comes from TMDB. The AI only works out what to search for.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="chip" aria-pressed={library.settings.noSpoilers} onClick={() => saveSettings({ ...library.settings, noSpoilers: !library.settings.noSpoilers })}>No-spoiler mode</button>
          <button type="button" className="btn btn-ghost !min-h-10" onClick={clear} disabled={!session.messages.length}><Trash2 className="size-4" />Clear</button>
        </div>
      </div>

      <div className="mt-6 min-h-[45vh] space-y-5" role="log" aria-live="polite">
        {!session.messages.length && (
          <div className="panel p-6 sm:p-10">
            <h2 className="h-section">What do you feel like watching?</h2>
            <p className="mt-2 text-muted">Mention a mood, a film you loved, a language, or what you want to avoid. Then refine: “something less popular”, “newer”, “no horror”.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {EXAMPLE_PROMPTS.map((p) => <button type="button" key={p} className="chip !rounded-lg !py-3 text-left" onClick={() => send(p)}>{p}</button>)}
            </div>
          </div>
        )}
        {session.messages.map((m) => (
          <div key={m.id} className={`animate-fade ${m.from === "user" ? "flex justify-end" : ""}`}>
            <p className={`inline-block max-w-[90%] rounded-lg px-5 py-3 text-sm leading-relaxed ${m.from === "user" ? "rounded-br-sm bg-accent text-ink" : m.error ? "rounded-bl-sm border border-amber-300/40 bg-amber-300/10" : "overlay rounded-bl-sm"}`}>{m.text}</p>
            {m.retry && <a href="/discover" className="btn btn-ghost ml-2">Choose filters</a>}
            {m.retry && <button type="button" className="btn btn-ghost ml-2 !min-h-9 text-xs" disabled={busy} onClick={() => send(m.retry!)}>Retry</button>}
            {!!m.movies?.length && <div className="mt-3 space-y-3">{m.movies.map((movie) => <RecommendationCard key={movie.id} movie={movie} />)}</div>}
          </div>
        ))}
        {busy && (
          <p role="status" className="overlay inline-flex items-center gap-2 rounded-lg px-5 py-4 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" />Finding films…
          </p>
        )}
        <div ref={end} />
      </div>

      <form className="overlay sticky bottom-20 mt-6 flex gap-2 rounded-md p-2 lg:bottom-4" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input className="field !border-0" value={text} maxLength={600} onChange={(e) => setText(e.target.value)} placeholder="Describe your ideal movie…" aria-label="Message Film Picker AI" />
        <button className="btn btn-primary !px-4" disabled={busy || text.trim().length < 2 || !ready} aria-label="Send"><Send className="size-5" /></button>
      </form>
    </div>
  );
}
