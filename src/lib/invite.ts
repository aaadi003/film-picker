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
