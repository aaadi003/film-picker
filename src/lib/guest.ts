import { emptyLibrary, parseGuest, type Library } from "./library";

export const guestKey = "filmpicker:guest";
export type LibraryEdit = (library: Library) => Library;
export function readGuest() {
  try { return parseGuest(localStorage.getItem(guestKey)); }
  catch { return emptyLibrary(); }
}

// Each edit is replayable. A second tab can commit while this tab is waiting for the lock.
export function persistGuest(changes: LibraryEdit[]) {
  const write = () => {
    const latest = parseGuest(localStorage.getItem(guestKey));
    const next = changes.reduce((state, edit) => edit(state), latest);
    localStorage.setItem(guestKey, JSON.stringify(next));
    return next;
  };
  return navigator.locks ? navigator.locks.request(guestKey, write) : Promise.resolve().then(write);
}

export function setFlag(values: number[], id: number, on: boolean) {
  const rest = values.filter(value => value !== id);
  return on ? [...rest, id] : rest;
}
