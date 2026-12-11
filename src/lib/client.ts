export async function api<T>(url: string, init?: { body?: unknown; signal?: AbortSignal }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init?.body !== undefined
      ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(init.body), signal: init.signal }
      : { signal: init?.signal });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new Error("You seem to be offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}
