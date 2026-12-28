import test from "node:test";
import assert from "node:assert/strict";
import { openInvitation, decodeInvite, encodeInvite } from "../src/lib/invite";
import { chatKey, handOffPrompt, resetConversation, takePrompt } from "../src/lib/chat";
import { historySchema, participantSchema, recommendSchema } from "../src/lib/validation";
import { unseenInChat } from "../src/lib/discovery";
import { applyHistory } from "../src/lib/ranking";
import { setFlag } from "../src/lib/guest";
import { guides } from "../src/lib/guides";
import { publicPages } from "../src/lib/seo";

const host = participantSchema.parse({ name: "Host", genres: [35] });
const blank = participantSchema.parse({ name: "Person 2" });

test("a two-person invitation fills the untouched second slot", () => {
  const decoded = decodeInvite(encodeInvite([host, blank]))!;
  assert.deepEqual(openInvitation(decoded), { people: decoded, active: 1 });
});

test("a named or customized participant keeps their slot and groups stop at six", () => {
  for (const participant of [{ ...blank, name: "Guest" }, { ...blank, moods: ["happy"] }]) {
    const result = openInvitation([host, participant]);
    assert.equal(result.active, 2);
    assert.deepEqual(result.people[1], participant);
  }
  assert.equal(openInvitation(Array(6).fill(host)).people.length, 6);
});

test("the current chat excludes previous results even when recent filtering is off", () => {
  const { history, shown } = recommendSchema.parse({
    criteria: {}, history: { avoidRecent: false, recent: [2], rejected: [3] }, shown: [1],
  });
  const list = [1, 2, 3].map(id => ({ id }));
  assert.deepEqual(applyHistory(unseenInChat(list, shown), history), [{ id: 2 }]);
  assert.deepEqual(unseenInChat(list, [1, 2, 3]), []);
});

test("private prompts have one owner and are consumed at most once", () => {
  assert.notEqual(chatKey("a"), chatKey("b"));
  handOffPrompt("test", "a");
  assert.equal(takePrompt("b"), "");
  handOffPrompt("second", "a");
  assert.equal(takePrompt("a"), "second");
  assert.equal(takePrompt("a"), "");
  handOffPrompt("third", "a");
  resetConversation();
  assert.equal(takePrompt("a"), "");
});

test("replaying a flag during tab synchronization cannot duplicate or toggle it", () => {
  const first = setFlag([2], 5, true);
  assert.deepEqual(setFlag(first, 5, true), [2, 5]);
  assert.deepEqual(setFlag(setFlag(first, 2, false), 2, false), [5]);
  assert.deepEqual(first, [2, 5]);
});

test("omitted history still has safe defaults after the Zod migration", () => {
  assert.deepEqual(historySchema.parse(undefined), historySchema.parse({}));
  assert.equal(historySchema.parse(undefined).avoidRejected, true);
  assert.deepEqual(recommendSchema.parse({ criteria: {} }).shown, []);
  assert.equal(recommendSchema.safeParse({ criteria: { includeAdult: true } }).success, false);
});

test("published shortlists have their own search pages and valid runtimes", () => {
  for (const [slug, guide] of Object.entries(guides)) {
    assert.ok(publicPages.some(p => p === "/film-suggestions/" + slug));
    assert.ok(guide.films.every(f => f.runtime > 0 && f.runtime < 120 && f.id > 0));
    assert.equal(new Set(guide.films.map(f => f.id)).size, guide.films.length);
  }
});
