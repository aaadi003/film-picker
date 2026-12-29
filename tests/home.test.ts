import test from "node:test";
import assert from "node:assert/strict";
import { homeData, isShelf } from "../src/lib/catalogue";
import { ApiError, tmdb, toMovie } from "../src/lib/tmdb";

test("empty, slow and failed shelves stay independent", async () => {
  const film = toMovie({ id: 17, title: "Sample" });
  const data = await homeData(async key => {
    if (key === "short") throw new Error("offline");
    if (key === "hidden") return [];
    if (key === "upcoming") await new Promise(resolve => setTimeout(resolve, 15));
    return [film];
  });
  assert.equal(data.short, null);
  assert.deepEqual(data.hidden, []);
  assert.deepEqual(data.popular, [film]);
  assert.deepEqual(data.upcoming, [film]);
  assert.deepEqual(data.trending, [film]);
});

test("retries use only known shelf names", () => {
  for (const name of ["short", "popular", "upcoming", "hidden"]) assert.ok(isShelf(name));
  assert.equal(isShelf("random"), false);
  assert.equal(isShelf("constructor"), false);
});

test("TMDB retries a transient response once and respects rate limits", async t => {
  const original = process.env.TMDB_API_READ_ACCESS_TOKEN;
  process.env.TMDB_API_READ_ACCESS_TOKEN = "test-only";
  t.after(() => {
    if (original === undefined) delete process.env.TMDB_API_READ_ACCESS_TOKEN;
    else process.env.TMDB_API_READ_ACCESS_TOKEN = original;
  });
  const statuses = [502, 200, 429, 503, 503];
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({ ok: true }, { status: statuses.shift() }));
  assert.deepEqual(await tmdb("/movie/popular"), { ok: true });
  assert.equal(mock.mock.callCount(), 2);
  await assert.rejects(tmdb("/movie/popular"), (e: unknown) => e instanceof ApiError && e.status === 429);
  assert.equal(mock.mock.callCount(), 3);
  await assert.rejects(tmdb("/movie/popular"), (e: unknown) => e instanceof ApiError && e.status === 502);
  assert.equal(mock.mock.callCount(), 5);
});
