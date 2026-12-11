"use client";
import { useEffect, useState } from "react";
import { GENRES, LANGUAGES, MOODS, MOOD_KEYS } from "@/lib/constants";
import { api } from "@/lib/client";

export const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export function GenrePicker({ value, onChange, label = "Genres" }: { value: number[]; onChange: (v: number[]) => void; label?: string }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {GENRES.map((g) => <button type="button" key={g.id} className="chip" aria-pressed={value.includes(g.id)} onClick={() => onChange(toggle(value, g.id))}>{g.name}</button>)}
      </div>
    </fieldset>
  );
}

export function MoodPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="label">Mood</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MOOD_KEYS.map((key) => (
          <button type="button" key={key} className="chip !py-3 text-left" aria-pressed={value.includes(key)} onClick={() => onChange(toggle(value, key))}>
            {MOODS[key].label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Popular languages first, then the full list from TMDB. */
export function LanguageSelect({ value, onChange, id, placeholder = "Any language" }: { value: string; onChange: (v: string) => void; id: string; placeholder?: string }) {
  const [all, setAll] = useState<[string, string][]>([]);
  useEffect(() => { api<[string, string][]>("/api/languages").then(setAll).catch(() => {}); }, []);
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      <optgroup label="Popular">{LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</optgroup>
      {all.length > 0 && (
        <optgroup label="All TMDB languages">
          {all.filter(([code]) => !LANGUAGES.some(([c]) => c === code)).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </optgroup>
      )}
    </select>
  );
}

export function RatingSlider({ value, onChange, id }: { value: number; onChange: (v: number) => void; id: string }) {
  return (
    <div>
      <label className="label" htmlFor={id}>Minimum TMDB rating: {value === 0 ? "Any" : value.toFixed(1)}</label>
      <input id={id} type="range" min={0} max={10} step={0.5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-accent" />
    </div>
  );
}
