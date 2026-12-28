"use client";
import { useEffect, useState } from "react";
import { Link2, Plus, Trash2, Users } from "lucide-react";
import { api } from "@/lib/client";
import { decodeInvite, encodeInvite, openInvitation } from "@/lib/invite";
import { historyFrom } from "@/lib/library";
import type { Recommendation } from "@/lib/types";
import type { Participant } from "@/lib/validation";
import { RecommendationCard } from "./MovieCard";
import { GenrePicker, LanguageSelect, MoodPicker } from "./Pickers";
import { useLibrary } from "./Providers";
import { CardSkeletons, EmptyState, ErrorState } from "./States";

const person = (n: number): Participant => ({ name: `Person ${n}`, genres: [], avoidGenres: [], moods: [], languages: [] });

export function TogetherView() {
  const { library, remember, toast, ready } = useLibrary();
  const [people, setPeople] = useState<Participant[]>([person(1), person(2)]);
  const [active, setActive] = useState(0);
  const [movies, setMovies] = useState<Recommendation[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const invited = decodeInvite(window.location.hash.slice(1));
    if (!invited) return;
    const { people, active } = openInvitation(invited);
    setPeople(people);
    setActive(active);
  }, []);

  const current = people[active] ?? people[0];
  const edit = (change: Partial<Participant>) => {
    setMovies(null);
    setPeople(people.map((p, i) => i === active ? { ...p, ...change } : p));
  };

  const invite = async () => {
    const named = people.map((p, i) => ({ ...p, name: p.name.trim() || `Person ${i + 1}` }));
    const url = `${window.location.origin}/together#${encodeInvite(named)}`;
    try { await navigator.clipboard.writeText(url); toast("Invite link copied. Your friend adds their taste and finds the match."); }
    catch { window.prompt("Copy this invite link:", url); }
  };

  const find = async () => {
    setError(""); setMovies(null); setLoading(true);
    try {
      const participants = people.map((p, i) => ({ ...p, name: p.name.trim() || `Person ${i + 1}` }));
      const data = await api<{ movies: Recommendation[] }>("/api/together", { body: { participants, history: historyFrom(library) } });
      setMovies(data.movies);
      remember(data.movies.map((m) => m.id), "together");
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  };

  return (
    <div className="shell py-10">
      <h1 className="h-page">Watch together</h1>
      <p className="mt-2 max-w-2xl text-muted">Couple mode is for two people, group mode for up to six. Each person sets genres, moods, languages and deal-breakers. Films are ranked so the person with the weakest match still gets a fair pick.</p>

      <div className="my-6 flex flex-wrap gap-2" role="group" aria-label="People">
        {people.map((p, i) => <button type="button" key={i} className="chip" aria-pressed={i === active} onClick={() => setActive(i)}>{p.name || `Person ${i + 1}`}</button>)}
        {!loading && people.length < 6 && <button type="button" className="chip flex items-center gap-1" onClick={() => { setMovies(null); setPeople([...people, person(people.length + 1)]); setActive(people.length); }}><Plus className="size-4" />Add person</button>}
      </div>

      <fieldset disabled={loading} className="panel min-w-0 space-y-6 p-5 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div><label className="label" htmlFor="p-name">Name</label><input id="p-name" className="field" maxLength={30} value={current.name} onChange={(e) => edit({ name: e.target.value })} /></div>
          <div><label className="label" htmlFor="p-lang">Preferred language</label><LanguageSelect id="p-lang" value={current.languages[0] ?? ""} onChange={(v) => edit({ languages: v ? [v] : [] })} /></div>
          {people.length > 2 && <button type="button" className="btn btn-ghost" onClick={() => { setMovies(null); setPeople(people.filter((_, i) => i !== active)); setActive(0); }}><Trash2 className="size-4" />Remove</button>}
        </div>
        <GenrePicker label="Genres they like" value={current.genres} onChange={(genres) => edit({ genres, avoidGenres: current.avoidGenres.filter((g) => !genres.includes(g)) })} />
        <GenrePicker label="Deal-breakers (never show)" value={current.avoidGenres} onChange={(avoidGenres) => edit({ avoidGenres, genres: current.genres.filter((g) => !avoidGenres.includes(g)) })} />
        <MoodPicker value={current.moods} onChange={(moods) => edit({ moods })} />
      </fieldset>

      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={find} disabled={loading || !ready}><Users className="size-4" />Find our movie</button>
        <button type="button" className="btn btn-ghost" onClick={invite}><Link2 className="size-4" />Copy invite link</button>
      </div>

      <div className="mt-8" aria-live="polite">
        {error && <ErrorState message={error} onRetry={find} />}
        {loading && <CardSkeletons count={6} />}
        {movies && (movies.length
          ? <div className="grid gap-4 lg:grid-cols-2">{movies.map((m) => <RecommendationCard key={m.id} movie={m} />)}</div>
          : <EmptyState title="No common ground">Remove a deal-breaker and try again.</EmptyState>)}
      </div>
    </div>
  );
}
