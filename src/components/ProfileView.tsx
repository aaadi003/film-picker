"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { LANGUAGES, REGIONS } from "@/lib/constants";
import type { Settings } from "@/lib/library";
import { GenrePicker, MoodPicker, RatingSlider, toggle } from "./Pickers";
import { useLibrary } from "./Providers";
import { ActivityList, type Activity } from "./ActivityList";
import { Spinner } from "./States";

export function ProfileView() {
  const { library, user, ready, saveSettings, clearHistory, signOut } = useLibrary();
  const [form, setForm] = useState<Settings>(library.settings);
  const [active, setActive] = useState<Activity | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm(library.settings), [library.settings]);
  if (!ready) return <Spinner />;
  const set = (change: Partial<Settings>) => setForm({ ...form, ...change });

  const switches: [keyof Settings, string][] = [
    ["noSpoilers", "No-spoiler mode: hide synopses and taglines and AI notes"],
    ["avoidWatched", "Don't recommend movies I've watched"],
    ["avoidRejected", "Don't recommend movies I've rejected"],
    ["avoidRecent", "Don't repeat recent recommendations"],
  ];

  return (
    <div className="shell !max-w-4xl py-10">
      <h1 className="h-page">Your profile</h1>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-muted">
        <p>{user ? `Signed in as ${user.email}` : <>You're browsing as a guest; preferences stay in this browser. <Link href="/login" className="text-accent-soft underline">Log in or sign up</Link></>}</p>
        {user && <button type="button" className="btn btn-ghost" onClick={signOut}><LogOut className="size-4" />Log out</button>}
      </div>

      <div className="profile-tabs mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link href="/watchlist" className="panel p-4"><b>{library.watchlist.length}</b>Watchlist</Link>
        {(["Watched", "Rated", "Rejected"] as const).map(kind => (
          <button key={kind} type="button" className="panel p-4 text-left" aria-expanded={active === kind}
            onClick={() => setActive(active === kind ? null : kind)}>
            <b>{kind === "Watched" ? library.watched.length : kind === "Rated" ? Object.keys(library.ratings).length : library.rejected.length}</b>
            {kind}
          </button>
        ))}
      </div>
      {active && <ActivityList key={active} kind={active} />}

      <form className="panel mt-6 space-y-7 p-5 sm:p-8" onSubmit={async (e) => { e.preventDefault(); setSaving(true); await saveSettings(form); setSaving(false); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="name">Display name</label><input id="name" className="field" maxLength={50} value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} /></div>
          <div><label className="label" htmlFor="region">Streaming region</label>
            <select id="region" className="field" value={form.region} onChange={(e) => set({ region: e.target.value })}>{REGIONS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
        </div>
        <div><label className="label" htmlFor="bio">About you</label><textarea id="bio" className="field" rows={3} maxLength={300} value={form.bio} onChange={(e) => set({ bio: e.target.value })} /></div>
        <GenrePicker label="Favourite genres" value={form.favoriteGenres} onChange={(favoriteGenres) => set({ favoriteGenres })} />
        <fieldset>
          <legend className="label">Preferred languages</legend>
          <div className="flex flex-wrap gap-2">{LANGUAGES.map(([c, n]) => <button type="button" key={c} className="chip" aria-pressed={form.preferredLanguages.includes(c)} onClick={() => set({ preferredLanguages: toggle(form.preferredLanguages, c).slice(-6) })}>{n}</button>)}</div>
        </fieldset>
        <MoodPicker value={form.favoriteMoods} onChange={(favoriteMoods) => set({ favoriteMoods })} />
        <RatingSlider id="p-rating" value={form.minimumRating} onChange={(minimumRating) => set({ minimumRating })} />
        <fieldset className="space-y-3">
          <legend className="label">Recommendation behaviour</legend>
          {switches.map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={form[key] as boolean} onChange={(e) => set({ [key]: e.target.checked })} />{label}</label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save preferences"}</button>
          <button type="button" className="btn btn-ghost" onClick={clearHistory} disabled={!library.recent.length}>Clear recommendation history</button>
        </div>
      </form>
    </div>
  );
}
