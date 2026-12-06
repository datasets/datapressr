import { test } from "node:test";
import assert from "node:assert/strict";
import { failing, sinceDates, formatBody, changeComment } from "./commons-watch.mjs";

const report = { date: "2026-12-07", complete: true, results: [
  { name: "b-set", url: "https://github.com/datasets/b-set", status: "fail", errors: ["data/b.csv: has a header but no data rows", "other"] },
  { name: "a-set", url: "https://github.com/datasets/a-set", status: "fail", errors: ["refresh job failing: last schedule run failure on 2026-12-06"] },
  { name: "ok-set", url: "https://github.com/datasets/ok-set", status: "warn", errors: [] },
] };

test("failing: sorted, first error only", () => {
  const f = failing(report);
  assert.deepEqual(f.map((x) => x.name), ["a-set", "b-set"]);
  assert.equal(f[1].error, "data/b.csv: has a header but no data rows");
  assert.deepEqual(failing([{ name: "x", status: "pass" }]), []);
});

test("since dates carry over from the previous body; new failures start today", () => {
  const prev = "<!-- commons-watch -->\n<!-- failing: a-set@2026-12-01,gone@2026-11-30 -->\n...";
  assert.deepEqual(sinceDates(prev, ["a-set", "b-set"], "2026-12-07"), { "a-set": "2026-12-01", "b-set": "2026-12-07" });
  assert.deepEqual(sinceDates(undefined, ["a-set"], "2026-12-07"), { "a-set": "2026-12-07" });
});

test("body: marker, table, activity, partial flag; comment only on change", () => {
  const fails = failing(report);
  const since = sinceDates(null, fails.map((f) => f.name), "2026-12-07");
  const activity = [{ repo: "natural-gas", number: 13, url: "u", title: "daily.csv lost history", user: "someone", kind: "issue", updated: "2026-12-07", comments: 1 }];
  const body = formatBody({ date: "2026-12-07", complete: false, fails, since, activity });
  assert.match(body, /<!-- failing: a-set@2026-12-07,b-set@2026-12-07 -->/);
  assert.match(body, /\*\*partial run\*\*/);
  assert.match(body, /\| \[a-set\]\(https:\/\/github.com\/datasets\/a-set\) \| 2026-12-07 \| refresh job failing/);
  assert.match(body, /issue \[natural-gas#13\]\(u\) by someone/);
  // Same failing set, no activity: silent. New failure or recovery: a comment.
  assert.equal(changeComment(body, fails, [], "2026-12-08"), null);
  const c = changeComment(body, fails.slice(0, 1), [], "2026-12-08");
  assert.match(c, /recovered: b-set/);
  const c2 = changeComment(body, [...fails, { name: "c-set", url: "", error: "boom" }], [], "2026-12-08");
  assert.match(c2, /now failing: \*\*c-set\*\*: boom/);
  assert.match(changeComment(body, fails, activity, "2026-12-08"), /natural-gas#13/);
});
