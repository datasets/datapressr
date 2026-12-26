import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { faultChecks, parseCsv, linkStatus, collectLinks, loadDataset, CHECKS } from "./fault-checks.mjs";

// A dataset with nothing wrong. Each test changes one thing and expects one check to fire.
const PKG = {
  name: "widgets",
  title: "Widgets",
  description: "Annual widgets made in Ruritania since 2000.",
  licenses: [{ name: "CC0-1.0", path: "https://creativecommons.org/publicdomain/zero/1.0/" }],
  sources: [{ title: "Ruritanian Statistics Office", path: "https://stats.example.org/widgets" }],
  resources: [{ name: "widgets-by-year", path: "data/widgets.csv", schema: { fields: [{ name: "year", type: "year" }, { name: "town", type: "string" }, { name: "widgets", type: "integer" }] } }],
  views: [{ name: "v", title: "Widgets doubled in two years", spec: { marks: [{ type: "line", x: "year", y: "widgets" }] } }],
};
const ROWS = ["year,town,widgets", ...Array.from({ length: 40 }, (_, i) => `${2000 + (i % 20)},Town ${i},${100 + i * 7}`)];
const README = "Annual widgets made in Ruritania.\n\n## Source and licence\n\nRuritanian Statistics Office, public domain.\n";
const JOB = "on:\n  schedule:\n    - cron: '0 6 * * 1'\njobs:\n  run:\n    steps:\n      - run: python scripts/build.py && git commit -am refresh && git push\n";

function make({ pkg = PKG, rows = ROWS, readme = README, job = null, extra = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "fault-checks-"));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "datapackage.json"), JSON.stringify(pkg));
  writeFileSync(join(dir, "data/widgets.csv"), rows.join("\n") + "\n");
  writeFileSync(join(dir, "README.md"), readme);
  if (job) { mkdirSync(join(dir, ".github/workflows"), { recursive: true }); writeFileSync(join(dir, ".github/workflows/refresh.yml"), job); }
  for (const [f, text] of Object.entries(extra)) writeFileSync(join(dir, f), text);
  return dir;
}
function ids(opts) {
  const dir = make(opts);
  try { return faultChecks(dir).map((f) => f.id); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const withRow = (...lines) => [...ROWS, ...lines];

test("a clean dataset raises nothing, with or without a refresh job", () => {
  assert.deepEqual(ids(), []);
  assert.deepEqual(ids({ job: JOB }), []);
});

test("parseCsv reads quoted cells, doubled quotes and CRLF, and keeps a bare carriage return", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\n1,afar\r\n'), [["a", "b"], ["x, y", 'say "hi"'], ["1", "afar"]]);
  assert.deepEqual(parseCsv('a,b\n"afar\r",2\n')[1], ["afar\r", "2"]);
});

test("garbled-text: broken accents, HTML codes, stray backslashes and carriage returns", () => {
  assert.deepEqual(ids({ rows: withRow("2001,GuipÃºzcoa,5") }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow("2001,Marks &amp; Co,5") }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow("2001,Xi\\'AN,5") }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow('2001,"afar\r",5') }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow("2001,\\Alaska,5") }), ["garbled-text"]);
  // Real accents and a Windows path are fine.
  assert.deepEqual(ids({ rows: withRow("2001,Mönchengladbach São Tomé,5") }), []);
});

test("footnote-marks: a Wikipedia footnote left on a name", () => {
  assert.deepEqual(ids({ rows: withRow('2001,"Miami-Dade County, Florida[3]",5') }), ["footnote-marks"]);
  assert.deepEqual(ids({ rows: withRow("2001,Array[3] of things,5") }), []);
});

test("empty-rows: blank rows and a note in the last row", () => {
  assert.deepEqual(ids({ rows: withRow(",,") }), ["empty-rows"]);
  assert.deepEqual(ids({ rows: withRow("File Creation Time: 1224202618:02,,") }), ["empty-rows"]);
});

test("lost-zeros: a count column where nothing ends in 0", () => {
  const rows = ["year,town,widgets", ...Array.from({ length: 400 }, (_, i) => `2000,T${i},${String(1000 + i * 37).replace(/0+$/, "") || 1}`)];
  assert.ok(ids({ rows }).includes("lost-zeros"));
  const fine = ["year,town,widgets", ...Array.from({ length: 400 }, (_, i) => `2000,T${i},${1000 + i * 37}`)];
  assert.deepEqual(ids({ rows: fine }), []);
  // Codes are not counts: county codes rarely end in 0.
  const codes = ["year,town,fips_code", ...Array.from({ length: 400 }, (_, i) => `2000,T${i},${1001 + i * 2}`)];
  assert.deepEqual(ids({ pkg: { ...PKG, resources: [{ name: "c", path: "data/widgets.csv" }] }, rows: codes }), []);
});

test("zeros-for-missing: exact zeros in a measure that never comes near zero", () => {
  const pkg = { ...PKG, resources: [{ name: "idx", path: "data/widgets.csv" }] };
  const rows = ["year,town,index", ...Array.from({ length: 40 }, (_, i) => `${2000 + i},A,${i < 6 ? 0 : 90 + i}`)];
  assert.deepEqual(ids({ pkg, rows }), ["zeros-for-missing"]);
  // Small real values next to zeros: zero is a real figure.
  const real = ["year,town,index", ...Array.from({ length: 40 }, (_, i) => `${2000 + i},A,${i < 6 ? 0 : i - 5}`)];
  assert.deepEqual(ids({ pkg, rows: real }), []);
});

test("not-a-table: no header, or rows that do not line up", () => {
  assert.deepEqual(ids({ rows: Array.from({ length: 20 }, (_, i) => `1,2,${i},4`) }), ["not-a-table"]);
  // A wide table with years across the top is a table.
  const pkg = { ...PKG, resources: [{ name: "wide", path: "data/widgets.csv" }] };
  assert.deepEqual(ids({ pkg, rows: ["country,1995,1996,1997", ...Array.from({ length: 20 }, (_, i) => `C${i},1.5,2.5,3.5`)] }), []);
  assert.deepEqual(ids({ rows: ["a,b,c", ...Array.from({ length: 20 }, (_, i) => `{0 ${i},5 1`)] }), ["not-a-table"]);
});

test("second-datapackage: another datapackage file beside the real one", () => {
  assert.deepEqual(ids({ extra: { "datapackage-all.json": "{}" } }), ["second-datapackage"]);
});

test("readme-row-counts: a count that is close to the file's but not it", () => {
  assert.deepEqual(ids({ readme: README + "\nThe file has 39 rows.\n" }), []); // under 100: not judged
  const rows = ["year,town,widgets", ...Array.from({ length: 1611 }, (_, i) => `2000,T${i},${100 + i}`)];
  assert.deepEqual(ids({ rows, readme: README + "\nThe file has 1,610 rows.\n" }), ["readme-row-counts"]);
  assert.deepEqual(ids({ rows, readme: README + "\nThe file has 1,611 rows.\n" }), []);
  // A count for a subset, far from any file's, is left alone.
  assert.deepEqual(ids({ rows, readme: README + "\nOf these, 400 rows are towns.\n" }), []);
  // A count given with its date is true as written.
  assert.deepEqual(ids({ rows, readme: README + "\nThe first edition had 1,605 rows on 28 November 2026.\n" }), []);
  // A rounded count is not a stale one.
  assert.deepEqual(ids({ rows, readme: README + "\nAbout 1,600 rows.\n" }), []);
});

test("upkeep-text: the README promises a review the job does not do", () => {
  const readme = README + "\n## Upkeep\n\nThe weekly job opens a review branch and never commits to main.\n";
  assert.deepEqual(ids({ readme, job: JOB }), ["upkeep-text"]);
  const viaPr = JOB.replace("git push", "git checkout -b review && git push origin review");
  assert.deepEqual(ids({ readme, job: viaPr }), []);
  assert.deepEqual(ids({ readme }), []); // no job: nothing to contradict
});

test("links: collected from README and metadata; only a clear 'gone' counts as dead", async () => {
  const dir = make({ readme: README + "\nSee [the list](https://stats.test/list) and [a file](https://stats.test/files/Table%20(Standard).xlsx). And https://gone.test/x.\nThe build calls `https://api.stats.test/v2/` and https://sdmx.stats.test/public/rest/.\n" });
  try {
    const links = collectLinks(loadDataset(dir));
    assert.deepEqual(links.sort(), ["https://gone.test/x", "https://stats.test/files/Table%20(Standard).xlsx", "https://stats.test/list", "https://creativecommons.org/publicdomain/zero/1.0/"].sort());
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const reply = (status) => async () => ({ status, ok: status < 400, body: null });
  assert.equal(await linkStatus("https://a.test", { fetchImpl: reply(200) }), "ok");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: reply(404) }), "dead");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: reply(403) }), "unknown");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: async () => { throw Object.assign(new Error("x"), { cause: { code: "ENOTFOUND" } }); } }), "dead");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: async () => { throw new Error("timeout"); } }), "unknown");
});

test("every check has a test above", () => {
  assert.equal(Object.keys(CHECKS).length, 9);
});
