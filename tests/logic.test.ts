import { publicPages, pageMeta, socialMeta, jsonLd } from "../src/lib/seo";
import { forYou } from "../src/lib/personalize";
import { features, moodPicks } from "../src/lib/spotlight";
import { publicOrigin } from "../src/lib/site";
import { quickPick, quickPrompts } from "../src/lib/quickPicks";
import assert from "node:assert/strict";
import { z } from "zod";
import { test } from "node:test";
import { transientFailure, summarise, toCriteria } from "../src/lib/ai";
import { img, periodToYears } from "../src/lib/constants";
import { discoverParams, passes } from "../src/lib/discovery";
import { assertSameOrigin, body, clientIp, globalLimit, guard, rateLimit } from "../src/lib/http";
import { decodeInvite, encodeInvite } from "../src/lib/invite";
import { emptyLibrary, historyFrom, mergeWatchlists, parseGuest, viewWatchlist } from "../src/lib/library";
import { applyHistory, diversify, rank, scoreMovie, weightedRating, type Candidate } from "../src/lib/ranking";
import { groupReasons, groupScore, personFit } from "../src/lib/together";
import { pickTrailer, safeTmdbLink } from "../src/lib/tmdb";
import type { SavedMovie } from "../src/lib/types";
import { aiOutputSchema, criteriaSchema, historySchema, participantSchema } from "../src/lib/validation";

const movie = (over: Partial<Candidate> = {}): Candidate => ({
  id: 1, title: "Test", overview: "", posterPath: null, backdropPath: null, releaseDate: "2015-05-01",
  rating: 7.5, voteCount: 1000, popularity: 10, genreIds: [53], language: "en", adult: false,
  matchedKeywords: [], similarTo: [], ...over,
});
const crit = (over: object = {}) => criteriaSchema.parse(over);
const hist = (over: object = {}) => historySchema.parse(over);
const saved = (id: number, over: Partial<SavedMovie> = {}): SavedMovie =>
  ({ id, title: `M${id}`, posterPath: null, releaseDate: "2000-01-01", rating: 5, genreIds: [18], addedAt: "2026-01-01", ...over });

test("weighted rating distrusts tiny vote counts", () => {
  assert.ok(weightedRating(10, 1) < weightedRating(8, 5000));
});

test("matching genre, language and theme ranks higher", () => {
  const c = crit({ genres: [53], languages: ["en"], keywords: ["plot twist"] });
  const good = scoreMovie(movie({ matchedKeywords: ["plot twist"] }), c, hist());
  const bad = scoreMovie(movie({ genreIds: [35], language: "fr" }), c, hist());
  assert.ok(good > bad);
  assert.ok(good <= 1 && bad >= 0);
});

test("reasons only claim what the record supports", () => {
  const [result] = rank([movie()], crit({ genres: [53, 27], languages: ["hi"] }), hist(), 1);
  const text = result.reasons.join(" ");
  assert.match(text, /Thriller/);
  assert.doesNotMatch(text, /Horror|Hindi/);
  assert.equal("matchedKeywords" in result, false);
});

test("the headline uses matching filters and drops missing or relaxed facts", () => {
  const [hit] = rank([movie({ language: "hi", runtime: 87 })],
    crit({ genres: [53], languages: ["hi"], runtimeMax: 90 }), hist());
  assert.equal(hit.reasons[0], "Your pick · Hindi · Thriller · 87 min");
  const [near] = rank([movie({ runtime: 100, genreIds: [99], rating: 0, voteCount: 0 })],
    crit({ moods: ["happy"], runtimeMax: 90 }), hist());
  assert.deepEqual(near.reasons, ["Broader pick for your search"]);
  const [open] = rank([movie({ runtime: 87 })], crit({}), hist());
  assert.doesNotMatch(open.reasons.join(" "), /87|your pick|well-regarded/i);
});

test("group reasons count actual matches once per person", () => {
  const people = [
    participantSchema.parse({ name: "A", genres: [53], languages: ["en"] }),
    participantSchema.parse({ name: "B", genres: [35] }),
  ];
  const reasons = groupReasons(movie(), people);
  assert.equal(reasons[0], "Matches picks from 1 of 2");
  assert.match(reasons[1], /Thriller · English/);
  assert.doesNotMatch(reasons[2], /Comedy/);
});

test("history exclusions follow the user's switches", () => {
  const list = [movie({ id: 1 }), movie({ id: 2 }), movie({ id: 3 })];
  assert.deepEqual(applyHistory(list, hist({ watched: [1], rejected: [2] })).map((m) => m.id), [3]);
  assert.equal(applyHistory(list, hist({ watched: [1], avoidWatched: false })).length, 3);
});

test("diversity lifts a different film above a near-duplicate", () => {
  const items = [
    { ...movie({ id: 1 }), score: 0.9 }, { ...movie({ id: 2 }), score: 0.89 },
    { ...movie({ id: 3, genreIds: [35], releaseDate: "1970-01-01" }), score: 0.8 },
  ];
  assert.deepEqual(diversify(items, 2).map((m) => m.id), [1, 3]);
});

test("criteria validation rejects bad input", () => {
  assert.equal(criteriaSchema.safeParse({ yearFrom: 2020, yearTo: 1990 }).success, false);
  assert.equal(criteriaSchema.safeParse({ minRating: 11 }).success, false);
  assert.equal(criteriaSchema.safeParse({ languages: ["English"] }).success, false);
  assert.equal(criteriaSchema.safeParse({ moods: ["furious"] }).success, false);
});

test("AI output is cleaned before it becomes a query", () => {
  const c = toCriteria(aiOutputSchema.parse({
    genres: ["Thriller", "Sci-Fi", "Nonsense"], excludeGenres: ["Horror"], languages: ["EN", "english"],
    moods: ["Mysterious", "grumpy"], minimumRating: 99, releaseYearFrom: 2020, releaseYearTo: 2000,
  }));
  assert.deepEqual(c.genres, [53, 878]);
  assert.deepEqual(c.excludeGenres, [27]);
  assert.deepEqual(c.languages, ["en"]);
  assert.deepEqual(c.moods, ["mysterious"]);
  assert.equal(c.minRating, 0);
  assert.deepEqual([c.yearFrom, c.yearTo], [2000, 2020]);
  assert.equal(c.includeAdult, false);
  assert.match(summarise(c), /Thriller \/ Science Fiction/);
});

test("a search alone cannot supply facts about a film", () => {
  const [pick] = rank([movie()], crit({ yearFrom: 1999, yearTo: 1999, minRating: 9.8,
    similarTo: ["Unmatched title"], keywords: ["underdog"] }), hist());
  assert.doesNotMatch(pick.reasons.join(" "), /1999|9\.8|Unmatched title|underdog/);
  assert.equal("aiNote" in pick, false);
});

test("discover parameters and hard filters agree", () => {
  const c = crit({ genres: [53], minRating: 7, yearFrom: 2010, popularity: "hidden", excludeGenres: [27] });
  const p = discoverParams(c, "ko");
  assert.equal(p.with_genres, "53");
  assert.equal(p.without_genres, "27");
  assert.equal(p.with_original_language, "ko");
  assert.equal(p["vote_count.gte"], 100);
  assert.equal(p["vote_count.lte"], 2500);
  assert.equal(passes(movie(), c), true);
  assert.equal(passes(movie({ genreIds: [53, 27] }), c), false);
  assert.equal(passes(movie({ rating: 6.9 }), c), false);
  assert.equal(passes(movie({ releaseDate: "2009-12-31" }), c), false);
  assert.equal(passes(movie({ voteCount: 40000 }), c), false);
  assert.equal(passes(movie({ releaseDate: "2999-01-01" }), crit()), false);
  assert.equal(passes(movie({ adult: true }), crit()), false);
});

test("release period presets", () => {
  const now = new Date("2026-12-09");
  assert.deepEqual(periodToYears("last5", null, null, now), { from: 2022, to: 2026 });
  assert.deepEqual(periodToYears("classic", null, null, now), { from: null, to: 1999 });
});

test("only a real YouTube trailer is offered", () => {
  assert.equal(pickTrailer([{ site: "YouTube", type: "Teaser", key: "abcdefgh" }]), null);
  assert.equal(pickTrailer([{ site: "Vimeo", type: "Trailer", key: "abcdefgh" }]), null);
  assert.equal(pickTrailer([{ site: "YouTube", type: "Trailer", key: "bad key\"" }]), null);
  assert.equal(pickTrailer([{ site: "YouTube", type: "Trailer", key: "fanmade1", official: false }, { site: "YouTube", type: "Trailer", key: "official1", official: true }]), "official1");
});

test("group picking protects the least happy person", () => {
  const a = participantSchema.parse({ name: "A", genres: [28] });
  const b = participantSchema.parse({ name: "B", genres: [35], avoidGenres: [27] });
  assert.equal(personFit(movie({ genreIds: [28, 27] }), b), 0);
  assert.ok(groupScore(movie({ genreIds: [28, 35] }), [a, b]) > groupScore(movie({ genreIds: [28] }), [a, b]));
});

test("watchlist merge keeps everything without duplicates", () => {
  assert.deepEqual(mergeWatchlists([saved(1)], [saved(1), saved(2)]).map((m) => m.id), [1, 2]);
});

test("watchlist search, filter and sort", () => {
  const list = [saved(1, { title: "Zed", rating: 9 }), saved(2, { title: "Alpha", genreIds: [35], releaseDate: "2020-01-01" })];
  assert.deepEqual(viewWatchlist(list, "", null, "title").map((m) => m.id), [2, 1]);
  assert.deepEqual(viewWatchlist(list, "", null, "rating").map((m) => m.id), [1, 2]);
  assert.deepEqual(viewWatchlist(list, "", null, "release").map((m) => m.id), [2, 1]);
  assert.deepEqual(viewWatchlist(list, "ze", 18, "added").map((m) => m.id), [1]);
});

test("corrupt browser storage never crashes the app", () => {
  assert.deepEqual(parseGuest("{not json"), emptyLibrary());
  assert.deepEqual(parseGuest('{"watchlist":[null,{"id":"x"}],"watched":["a",4]}').watched, [4]);
});

test("liked genres come from high ratings", () => {
  const lib = emptyLibrary();
  lib.ratings = { 1: { rating: 9, genreIds: [53] }, 2: { rating: 3, genreIds: [35] } };
  assert.deepEqual(historyFrom(lib).likedGenres, [53]);
});

test("invite links round-trip and reject tampering", () => {
  const people = [participantSchema.parse({ name: "Zoë 🎬", genres: [18] })];
  assert.deepEqual(decodeInvite(encodeInvite(people)), people);
  assert.equal(decodeInvite("garbage!!"), null);
});

test("rate limit blocks bursts per address", () => {
  const request = new Request("http://x", { headers: { "x-forwarded-for": "9.9.9.9" } });
  rateLimit(request, "t", 2); rateLimit(request, "t", 2);
  assert.throws(() => rateLimit(request, "t", 2), /fast/);
});

const post = (text: string, headers: Record<string, string> = {}) =>
  new Request("http://site.test/api/x", { method: "POST", body: text, headers: { "content-type": "application/json", host: "site.test", ...headers } });
const schema = z.object({ a: z.string().max(10) });

test("cross-site requests are refused, same-site and header-less ones pass", () => {
  assert.throws(() => assertSameOrigin(post("{}", { origin: "https://evil.test" })), /Cross-site/);
  assert.throws(() => assertSameOrigin(post("{}", { origin: "null" })), /Cross-site/);
  assert.doesNotThrow(() => assertSameOrigin(post("{}", { origin: "http://site.test" })));
  assert.doesNotThrow(() => assertSameOrigin(post("{}")));
});

test("request bodies must be JSON and small", async () => {
  assert.deepEqual(await body(post('{"a":"ok"}'), schema), { a: "ok" });
  await assert.rejects(body(post('{"a":"ok"}', { "content-type": "text/plain" }), schema), /content type/);
  await assert.rejects(body(post("x".repeat(260001)), schema), /too large/);
  await assert.rejects(body(post("{bad"), schema), /Invalid JSON/);
  await assert.rejects(body(post('{"a":"way too long for this"}'), schema));
});

test("client address prefers the host's own header and limits are per address", () => {
  const r = new Request("http://x", { headers: { "x-vercel-forwarded-for": "1.1.1.1", "x-forwarded-for": "6.6.6.6" } });
  assert.equal(clientIp(r), "1.1.1.1");
  const a = new Request("http://x", { headers: { "x-forwarded-for": "7.7.7.1" } });
  const b = new Request("http://x", { headers: { "x-forwarded-for": "7.7.7.2" } });
  guard(a, "g", 1); guard(b, "g", 1);
  assert.throws(() => guard(a, "g", 1), /fast/);
});

test("global limit stops a crowd of addresses", () => {
  globalLimit("t", 2); globalLimit("t", 2);
  assert.throws(() => globalLimit("t", 2), /busy/);
});

test("only https themoviedb.org links and plain image paths get through", () => {
  assert.equal(safeTmdbLink("https://www.themoviedb.org/movie/1/watch"), "https://www.themoviedb.org/movie/1/watch");
  for (const bad of ["javascript:alert(1)", "http://www.themoviedb.org/x", "https://evil.test/x", "https://themoviedb.org.evil.test/x", null, 5]) {
    assert.equal(safeTmdbLink(bad), null);
  }
  assert.equal(img("/abc123.jpg"), "https://image.tmdb.org/t/p/w342/abc123.jpg");
  assert.equal(img("/../../x.jpg"), null);
  assert.equal(img("/a.jpg?x=<script>"), null);
});

test("metadata uses a public origin without paths", () => {
  assert.equal(publicOrigin("http://localhost:3000"), "https://film-picker-gamma.vercel.app");
  assert.equal(publicOrigin("https://example.org/foo?q=1"), "https://example.org");
});

test("quick picks work without Gemini and never capture refinements", () => {
  for (const prompt of quickPrompts) criteriaSchema.parse(quickPick(prompt));
  assert.equal(quickPick("Comedies under 90 minutes")?.runtimeMax, 89);
  assert.equal(quickPick("Twisty thrillers in French"), null);
  assert.equal(quickPick("constructor"), null);
});

test("retry transient errors without retrying invalid credentials or quota failures", () => {
  assert.ok(transientFailure(503, new Error()));
  assert.ok(transientFailure(0, new SyntaxError()));
  assert.equal(transientFailure(403, new Error()), false);
  assert.equal(transientFailure(429, new Error()), false);
});

test("full library history keeps older exclusions and respects database caps", () => {
  const library = emptyLibrary();
  library.watched = Array.from({ length: 10000 }, (_, i) => i + 1);
  library.rejected = [...library.watched];
  const h = historySchema.parse(historyFrom(library));
  assert.equal(h.watched[0], 1);
  assert.equal(h.rejected.length, 10000);
  assert.equal(historySchema.safeParse({ watched: [...h.watched, 10001] }).success, false);
});

test("student shortcuts use Indian-language filters and family genres without claiming suitability", () => {
  const exams = crit(quickPick("Exams are over")!);
  const parents = crit(quickPick("Watching with parents")!);
  assert.deepEqual(exams.languages, ["hi", "ta", "te", "ml"]);
  assert.equal(passes(movie({ genreIds: [35], language: "ta" }), exams), true);
  const family = movie({ genreIds: [10751], language: "hi" });
  assert.equal(passes(family, parents), true);
  assert.equal(passes({ ...family, genreIds: [10751, 27] }, parents), false);
  assert.equal(passes({ ...family, genreIds: [35] }, parents), false);
  assert.equal(rank([family], parents, hist())[0].reasons[0], "Watching with parents · Family");
});

test("all mood buttons have validated filters and featured films have usable images", () => {
  for (const pick of moodPicks) {
    assert.ok(img(pick.image));
    const criteria = criteriaSchema.parse(quickPick(pick.prompt));
    assert.ok(criteria.genres.length || criteria.moods.length);
  }
  assert.equal(new Set(features.map(f => f.id)).size, features.length);
  for (const f of features) {
    assert.ok(img(f.backdrop));
    assert.ok(img(f.posterPath));
    assert.match(f.trailer, /^[\w-]{11}$/);
  }
});

test("personal recommendations need a signal and exclude unavailable, saved and blocked films", () => {
  const lib = emptyLibrary();
  const entry = (id: number, over: Partial<Candidate> = {}) => movie({ id, posterPath: "/test.jpg", ...over });
  const pool = [entry(1), entry(2), entry(2), entry(3), entry(4), entry(5), entry(6, { releaseDate: "2030-01-01" }),
    entry(7, { rating: 5 }), entry(8, { genreIds: [35] }), entry(9, { adult: true })];
  const picks = () => forYou(pool, lib, "2026-01-01").map(m => m.id);
  assert.deepEqual(picks(), []);
  lib.watchlist = [saved(1, { genreIds: [53] })];
  lib.settings.minimumRating = 7;
  lib.watched = [3];
  lib.rejected = [4];
  lib.recent = [5];
  assert.deepEqual(picks(), [2]);
  assert.equal(forYou(pool, lib, "2026-01-01")[0].reason, "Thriller · like your list");
  lib.settings.avoidRecent = false;
  assert.deepEqual(picks(), [2, 5]);
  lib.settings.preferredLanguages = ["en"];
  assert.ok(picks().includes(8));
});

test("streaming region and service stay together in movie discovery queries", () => {
  const query = discoverParams(crit({ streaming: { id: 8, region: "IN" } }), "hi");
  assert.equal(query.watch_region, "IN");
  assert.equal(query.with_watch_providers, 8);
  assert.equal(query.with_watch_monetization_types, "flatrate|free|ads");
  assert.equal(discoverParams(crit(), null).watch_region, undefined);
  assert.equal(criteriaSchema.safeParse({ streaming: { id: 0, region: "XX" } }).success, false);
});

test("public pages have unique titles, descriptions and canonical sharing links", () => {
  const pages = publicPages.map(path => pageMeta(path));
  assert.equal(new Set(pages.map(meta => JSON.stringify(meta.title))).size, pages.length);
  assert.equal(new Set(pages.map(meta => meta.description)).size, pages.length);
  for (const path of publicPages) {
    const meta = pageMeta(path);
    assert.equal(meta.alternates?.canonical, publicOrigin() + path);
    assert.equal(meta.openGraph?.url, meta.alternates?.canonical);
    assert.ok(meta.openGraph?.images && meta.twitter?.images);
    assert.doesNotMatch(path, /profile|watchlist|search|login|reset-password/);
  }
});

test("movie metadata uses the movie link and escapes embedded markup in JSON-LD", () => {
  const meta = socialMeta("/movie/550", "Movie", "Test");
  assert.ok(meta.openGraph && "type" in meta.openGraph);
  assert.equal(meta.openGraph.type, "video.movie");
  const info = { name: "</script><em>film</em>" };
  assert.ok(!jsonLd(info).includes("<"));
  assert.deepEqual(JSON.parse(jsonLd(info)), info);
});
