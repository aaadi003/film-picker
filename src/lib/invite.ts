import { z } from "zod";
import { participantSchema, type Participant } from "./validation";

/** Group preferences travel in the link's #fragment, which is never sent to a server. */
export function encodeInvite(people: Participant[]) {
  const bytes = new TextEncoder().encode(JSON.stringify(people));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeInvite(text: string): Participant[] | null {
  if (!text || text.length > 6000) return null;
  try {
    const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    return z.array(participantSchema).min(1).max(6).parse(json);
  } catch {
    return null;
  }
}

export function openInvitation(invited: Participant[]) {
  const available = invited.findIndex((p, index) => index > 0 &&
    (!p.name.trim() || p.name === "Person " + (index + 1)) &&
    !p.genres.length && !p.avoidGenres.length && !p.moods.length && !p.languages.length);
  if (available >= 0) return { people: invited, active: available };
  if (invited.length >= 6) return { people: invited, active: invited.length - 1 };
  const guest: Participant = { name: "Person " + (invited.length + 1), genres: [], avoidGenres: [], moods: [], languages: [] };
  return { people: [...invited, guest], active: invited.length };
}
