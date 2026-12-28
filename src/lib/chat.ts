// Never put a visitor's search text in a URL or in persistent browser storage.
let pending: { text: string; owner: string } | undefined;
export function handOffPrompt(text: string, owner: string) {
  pending = { text, owner };
}
export function takePrompt(owner: string) {
  const text = pending?.owner === owner ? pending.text : "";
  pending = undefined;
  return text;
}

export function chatKey(owner: string) { return "filmpicker:chat:" + owner; }
export function resetConversation() {
  pending = undefined;
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key === "filmpicker:chat" || key.startsWith("filmpicker:chat:")) sessionStorage.removeItem(key);
    }
  } catch { /* Storage is optional. */ }
}
