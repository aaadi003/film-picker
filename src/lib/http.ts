import { ZodError, type ZodTypeAny, type z } from "zod";
import { ApiError } from "./tmdb";

export function fail(error: unknown) {
  if (error instanceof ZodError) return Response.json({ error: error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  console.error(error);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

// Two 10k movie ID lists, plus filters and chat context.
const MAX_BODY_BYTES = 260000;

/**
 * Browsers attach an Origin header to cross-site requests. Refuse any request whose Origin is not
 * this site, so another website cannot make a visitor's browser spend this app's TMDB or Gemini quota.
 * Requests with no Origin (same-origin page loads, curl, server calls) pass and are still rate limited.
 */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  let originHost = "";
  try { originHost = new URL(origin).host; } catch { /* "null" or malformed: treated as foreign */ }
  if (!host || originHost !== host) throw new ApiError("Cross-site requests are not allowed.", 403);
}

async function readLimited(request: Request, limit: number): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new ApiError("Request too large.", 413); }
    chunks.push(value);
  }
  return new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
}

export async function body<S extends ZodTypeAny>(request: Request, schema: S): Promise<z.output<S>> {
  assertSameOrigin(request);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    throw new ApiError("Unsupported content type.", 415);
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw new ApiError("Request too large.", 413);
  const text = await readLimited(request, MAX_BODY_BYTES);
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ApiError("Invalid JSON.", 400); }
  return schema.parse(json);
}

/** The visitor's address. Vercel sets x-vercel-forwarded-for itself; the others are fallbacks for other hosts. */
export function clientIp(request: Request) {
  const h = request.headers;
  return h.get("x-vercel-forwarded-for")?.split(",")[0].trim()
    || h.get("x-real-ip")?.trim()
    || h.get("x-forwarded-for")?.split(",")[0].trim()
    || "local";
}

// Per-instance limiter. On serverless hosting each instance counts separately,
// so also set a quota on the Gemini key (see README).
const hits = new Map<string, number[]>();
const MAX_TRACKED = 5000;

const LONGEST_WINDOW_MS = 3600000;

function prune(now: number) {
  for (const [key, times] of hits) {
    if (!times.length || now - times[times.length - 1] >= LONGEST_WINDOW_MS) hits.delete(key);
  }
  // Still full: drop the oldest entries instead of wiping everyone's counters.
  for (const key of hits.keys()) {
    if (hits.size <= MAX_TRACKED - 1000) break;
    hits.delete(key);
  }
}

function count(key: string, max: number, windowMs: number, message: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new ApiError(message, 429);
  recent.push(now);
  hits.delete(key);
  hits.set(key, recent);
  if (hits.size > MAX_TRACKED) prune(now);
}

export function rateLimit(request: Request, bucket: string, max: number, windowMs = 60000) {
  count(`${bucket}:${clientIp(request)}`, max, windowMs, "You're going a bit fast. Wait a minute and try again.");
}

/** A cap across all visitors, so a crowd of addresses cannot run up the Gemini or TMDB bill. */
export function globalLimit(bucket: string, max: number, windowMs = 3600000) {
  count(`global:${bucket}`, max, windowMs, "This feature is busy right now. Please try again later.");
}

/** For read-only GET endpoints: refuse cross-site callers, then rate limit by address. */
export function guard(request: Request, bucket: string, max: number) {
  assertSameOrigin(request);
  rateLimit(request, bucket, max);
}
