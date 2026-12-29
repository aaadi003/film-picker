"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Dices, Volume2, VolumeX } from "lucide-react";
import { year } from "@/lib/constants";
import { api } from "@/lib/client";
import type { Movie } from "@/lib/types";
import { Poster, WatchlistButton } from "./MovieCard";
import { GenrePicker, LanguageSelect, RatingSlider } from "./Pickers";
import { useLibrary } from "./Providers";
import { ErrorState } from "./States";

type Pick = Movie & { reason: string };

export function RouletteView() {
  const { library, remember, ready } = useLibrary();
  const [genres, setGenres] = useState<number[]>([]);
  const [language, setLanguage] = useState("");
  const [minRating, setMinRating] = useState(6);
  const [exclude, setExclude] = useState(true);
  const [sound, setSound] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [frame, setFrame] = useState<Movie | null>(null);
  const [movie, setMovie] = useState<Pick | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState("");
  const [empty, setEmpty] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => { clearTimeout(timer.current); void audio.current?.close(); }, []);

  const beep = (frequency: number, length = 0.05) => {
    const ctx = audio.current;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + length);
  };

  const spin = async () => {
    setError(""); setEmpty(false); setMovie(null); setSpinning(true);
    // Browsers only allow audio that starts from a click.
    if (sound) { audio.current ??= new AudioContext(); void audio.current.resume(); }
    try {
      const blocked = [
        ...(exclude ? picked : []),
        ...(exclude && library.settings.avoidRecent ? library.recent : []),
        ...(library.settings.avoidWatched ? library.watched : []),
        ...(library.settings.avoidRejected ? library.rejected : []),
      ];
      const data = await api<{ movie: Pick | null; reel: Movie[] }>("/api/roulette", {
        body: { genres, language: language || null, minRating, exclude: [...new Set(blocked)].slice(-21000) },
      });
      if (!data.movie) { setEmpty(true); setSpinning(false); setFrame(null); return; }
      const winner = data.movie;
      const reel = data.reel.length ? data.reel : [winner];
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const steps = reduced ? 0 : 24;
      const tick = (i: number) => {
        if (i >= steps) {
          setFrame(winner); setMovie(winner); setSpinning(false);
          setPicked((p) => [...p, winner.id]);
          remember([winner.id], "roulette");
          if (sound) { beep(660, 0.2); setTimeout(() => beep(990, 0.35), 120); }
          return;
        }
        setFrame(reel[i % reel.length]);
        if (sound) beep(420, 0.03);
        timer.current = setTimeout(() => tick(i + 1), 60 + (i / steps) ** 3 * 320);
      };
      tick(0);
    } catch (e) { setError((e as Error).message); setSpinning(false); }
  };

  return (
    <div className="shell py-10">
      <h1 className="h-page">Movie Roulette</h1>
      <p className="mt-2 text-muted">Pick a few filters and get one random movie from TMDB.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="panel space-y-6 p-5 sm:p-7" aria-label="Roulette filters">
          <GenrePicker value={genres} onChange={setGenres} />
          <div>
            <label className="label" htmlFor="r-language">Language</label>
            <LanguageSelect id="r-language" value={language} onChange={setLanguage} />
          </div>
          <RatingSlider id="r-rating" value={minRating} onChange={setMinRating} />
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={exclude} onChange={(e) => setExclude(e.target.checked)} />Exclude previously selected movies</label>
          <button type="button" className="chip flex items-center gap-2" aria-pressed={sound} onClick={() => setSound(!sound)}>
            {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}Sound effects {sound ? "on" : "off"}
          </button>
        </section>

        <section className="panel relative flex flex-col items-center overflow-hidden p-6 text-center" aria-label="Result">
          <div className={`relative w-52 rounded-lg border-2 border-accent p-1 sm:w-60 ${spinning ? "animate-pulse" : ""}`}>
            {frame ? <Poster path={frame.posterPath} title={movie ? movie.title : "Spinning"} /> : (
              <div className="grid aspect-[2/3] place-items-center rounded-lg bg-surface"><Dices className={`size-16 text-accent-soft ${spinning ? "animate-spin" : ""}`} /></div>
            )}
          </div>
          <div aria-live="polite" className="relative mt-5 w-full">
            {movie && (
              <div className="animate-fade">
                <h2 className="h-section">{movie.title}</h2>
                <p className="match-reason">{movie.reason}</p>
                <p className="text-sm text-muted">{year(movie.releaseDate)} · {movie.rating ? `${movie.rating.toFixed(1)} TMDB` : "Not rated"}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <Link href={`/movie/${movie.id}`} className="btn btn-ghost">View Movie</Link>
                  <WatchlistButton movie={movie} full />
                </div>
              </div>
            )}
            {empty && <p className="text-amber-200">No new movie matches. Loosen a filter or turn off “exclude previously selected”.</p>}
            {error && <ErrorState message={error} />}
            <button type="button" className="btn btn-primary mt-5 !px-10 !py-3 text-lg" onClick={spin} disabled={spinning || !ready}>
              <Dices className="size-5" />{spinning ? "Spinning…" : movie ? "Spin Again" : "Spin the Wheel"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
