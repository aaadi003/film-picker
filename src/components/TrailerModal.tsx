"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Native <dialog> gives focus trapping and Escape handling. */
export function TrailerModal({ videoKey, title, onClose }: { videoKey: string; title: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={`${title} trailer`}
      className="m-auto w-[min(94vw,60rem)] rounded-lg border border-line bg-ink p-3 text-white backdrop:bg-black/85">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="truncate font-semibold">{title} trailer</p>
        <a href={`https://www.youtube.com/watch?v=${videoKey}`} target="_blank" rel="noreferrer" className="ml-auto shrink-0 text-xs text-accent-soft underline">Open on YouTube</a>
        <button type="button" className="btn btn-ghost !min-h-10 !px-3" onClick={onClose} aria-label="Close trailer"><X className="size-5" /></button>
      </div>
      <iframe className="aspect-video w-full rounded-lg" src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1&rel=0`}
        title={`${title} trailer`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    </dialog>
  );
}
