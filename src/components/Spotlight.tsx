"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Info, Play, Star } from "lucide-react";
import { GENRE_NAMES, img, year } from "@/lib/constants";
import { features } from "@/lib/spotlight";
import { useLibrary } from "./Providers";
import { TrailerModal } from "./TrailerModal";
import { WatchlistButton } from "./MovieCard";

export function Spotlight() {
  const { library, ready } = useLibrary();
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const movie = features[index];
  const details = `/movie/${movie.id}`;
  const step = (delta: number) => setIndex(i => (i + delta + features.length) % features.length);
  return (
    <section aria-label="Featured films" aria-roledescription="carousel" className="spotlight"
      onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={e => {
        if (!touch.current || play) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 2)) step(dx < 0 ? 1 : -1);
        touch.current = null;
      }}>
      <div className="feature-frame" key={movie.id}>
        <img src={img(movie.backdrop, "w1280")!} alt="" fetchPriority="high"
          srcSet={`${img(movie.backdrop, "w780")} 780w, ${img(movie.backdrop, "w1280")} 1280w`}
          sizes="(max-width: 800px) 100vw, 55vw"
          onError={e => { e.currentTarget.hidden = true; }} />
      </div>
      <div className="feature-body">
        <div className="feature-copy">
          <p className="eyebrow">In the spotlight <span className="feature-number">{String(index + 1).padStart(2, "0")} / {String(features.length).padStart(2, "0")}</span></p>
          <h2 aria-live="polite" aria-atomic="true"><Link href={details}>{movie.title}</Link></h2>
          <div className="feature-meta">
            <span title="TMDB rating at selection"><Star size={16} fill="currentColor" />{movie.rating.toFixed(1)}</span>
            <span>{year(movie.releaseDate)}</span>
            <span>{Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m</span>
            <span>{movie.genreIds.slice(0, 2).map(g => g === 878 ? "Sci-Fi" : GENRE_NAMES[g]).join(" / ")}</span>
          </div>
          <p className="feature-blurb">{ready && !library.settings.noSpoilers ? movie.blurb : ""}</p>
          <div className="feature-actions">
            <button className="btn btn-ghost" onClick={() => setPlay(true)}><Play size={17} fill="currentColor" />Watch trailer</button>
            <Link className="btn btn-ghost" href={details}><Info size={18} />More info</Link>
            <WatchlistButton movie={movie} />
          </div>
        </div>
        <div className="feature-controls">
          <div className="feature-index" role="group" aria-label="Choose a featured film"
            onKeyDown={event => {
              if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
              event.preventDefault();
              const next = (index + (event.key === "ArrowRight" ? 1 : -1) + features.length) % features.length;
              setIndex(next);
              event.currentTarget.querySelectorAll("button")[next].focus();
            }}>
            {features.map((f, i) => (
              <button key={f.id} tabIndex={i === index ? 0 : -1} aria-label={`Show ${f.title}`} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)} />
            ))}
          </div>
          <button className="stepper" aria-label="Previous film" onClick={() => step(-1)}><ChevronLeft /></button>
          <button className="stepper" aria-label="Next film" onClick={() => step(1)}><ChevronRight /></button>
        </div>
      </div>
      {play && <TrailerModal videoKey={movie.trailer} title={movie.title} onClose={() => setPlay(false)} />}
    </section>
  );
}
