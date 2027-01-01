import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { checkDataHealth, compareFile, countCsvRows, summariseBuffer, summariseDir, readPkg, dataFilePaths, gateConfig } from "./data-health.mjs";
import { runGate } from "./data-gate.mjs";

const FIX = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "data-health");
const GOOD = join(FIX, "language-codes-good");
const BAD = join(FIX, "language-codes-bad");

const csv = (s) => summariseBuffer(Buffer.from(s), "data/x.csv");
const rows = (n, cols = "a,b") => cols + "\n" + Array.from({ length: n }, (_, i) => `${i},${i * 2}`).join("\n") + "\n";

// Seeded faults: the language-codes refresh of 30 Nov 2026 (commit 4222c4e)
// against the version before it (4901a18). datasets/language-codes#18.
test("seeded fault: the 4222c4e language-codes files fail against 4901a18", () => {
  const prev = summariseDir(GOOD);
  const cur = summariseDir(BAD);
  const r = checkDataHealth(cur, prev, { pkg: readPkg(BAD) });
  const text = r.errors.join("\n");
  assert.match(text, /language-codes\.csv: has a header but no data rows/);
  assert.match(text, /language-codes-3b2\.csv: has a header but no data rows/);
  assert.match(text, /language-codes-full\.csv: contains an error-page cell: "error code: 1015"/);
  assert.match(text, /language-codes-full\.csv: shrank from 487 to 1 rows/);
  assert.match(text, /language-codes\.csv: shrank from 183 to 0 rows/);
  assert.doesNotMatch(text, /ietf-language-tags/);
});

test("seeded fault: the good tree passes against itself, and with no baseline", () => {
  const good = summariseDir(GOOD);
  assert.deepEqual(checkDataHealth(good, good, { pkg: readPkg(GOOD) }), { errors: [], warnings: [] });
  assert.deepEqual(checkDataHealth(good, null, { pkg: readPkg(GOOD) }).errors, []);
  assert.equal(good["data/language-codes-full.csv"].rows, 487);
  assert.deepEqual(good["data/language-codes.csv"].header, ["alpha2", "English"]);
});

test("the bad files fail with no baseline at all (intrinsic checks)", () => {
  const r = checkDataHealth(summariseDir(BAD), null, { pkg: readPkg(BAD) });
  assert.equal(r.errors.filter((e) => /no data rows|error-page cell/.test(e)).length, 3);
});

test("a restore over a broken HEAD passes, with warnings that there was nothing to compare", () => {
  const r = checkDataHealth(summariseDir(GOOD), summariseDir(BAD), { pkg: readPkg(GOOD) });
  assert.deepEqual(r.errors, []);
  assert.equal(r.warnings.filter((w) => /previous version was already broken/.test(w)).length, 3);
});

test("present and parses: empty file, missing file, bad UTF-8, HTML page, malformed JSON", () => {
  assert.match(csv("").problems[0], /empty \(0 bytes\)/);
  assert.match(summariseBuffer(Buffer.from([0xff, 0xfe, 0x41]), "data/x.csv").problems[0], /not valid UTF-8/);
  // A two-byte character straddling the 4 MB sample boundary of a valid file.
  const pad = "a,b\n" + "1,2\n".repeat(1024 * 1024 - 2) + "12,";
  const cut = Buffer.concat([Buffer.from(pad), Buffer.from("é\n" + "3,4\n".repeat(10))]);
  assert.equal(cut[4 * 1024 * 1024 - 1], 0xc3);
  assert.ok(!(summariseBuffer(cut, "data/big.csv").problems ?? []).some((p) => /UTF-8/.test(p)), "multibyte char at the 4 MB boundary");
  // An ASCII CSV a little over 4 MB is counted in full, not cut at the sample.
  const big = summariseBuffer(Buffer.from("a,b\n" + "1,2\n".repeat(1100 * 1024)), "data/big.csv");
  assert.equal(big.rows, 1100 * 1024);
  assert.match(csv("<!DOCTYPE html><html><head><title>Just a moment...</title>").problems[0], /HTML page/);
  assert.match(summariseBuffer(Buffer.from("{\"a\": [1,"), "data/x.json").problems[0], /not valid JSON/);
  const prev = { "data/a.csv": csv(rows(20)), "data/b.csv": csv(rows(20)) };
  const cur = { "data/a.csv": csv(rows(20)) };
  assert.deepEqual(checkDataHealth(cur, prev).errors, ["data/b.csv: was in the previous version, now missing"]);
});

test("has rows: header-only CSV, empty JSON array, empty features", () => {
  assert.match(csv("a,b\n").problems[0], /no data rows/);
  assert.equal(csv("a,b\n").rows, 0);
  assert.match(summariseBuffer(Buffer.from("[]"), "data/x.json").problems[0], /no elements/);
  assert.match(summariseBuffer(Buffer.from('{"type":"FeatureCollection","features":[]}'), "data/x.geojson").problems[0], /no elements/);
  assert.equal(summariseBuffer(Buffer.from('{"type":"FeatureCollection","features":[{},{}]}'), "data/x.geojson").rows, 2);
});

test("not an error page: error cell, tiny file with a phrase, API error object; big files with the phrase pass", () => {
  assert.match(csv('a,b,c\n"error code: 1015","",""\n').problems[0], /error-page cell/);
  assert.match(csv("a,b\nAccess denied,1\n").problems[0], /tiny file carrying an error-page phrase/);
  assert.match(summariseBuffer(Buffer.from('{"message":"API rate limit exceeded"}'), "data/x.json").problems[0], /API error object/);
  // 40 rows and one of them says "access denied": a text column, not an error page.
  const big = csv("a,b\n" + Array.from({ length: 40 }, (_, i) => `${i},${i === 30 ? "access denied" : "fine"}`).join("\n") + "\n");
  assert.equal(big.problems, undefined);
});

test("shrink: below 80% fails, 80% passes, tables under 10 rows are exempt, minRatio override", () => {
  const prev = csv(rows(100));
  assert.match(compareFile(prev, csv(rows(79))).errors[0], /shrank from 100 to 79 rows \(79%; floor 80%\)/);
  assert.deepEqual(compareFile(prev, csv(rows(80))).errors, []);
  assert.deepEqual(compareFile(csv(rows(5)), csv(rows(3))).errors, []);
  assert.match(csv("a,b\n").problems[0], /no data rows/);
  assert.deepEqual(compareFile(prev, csv(rows(50)), { minRatio: 0.5 }).errors, []);
  const pkg = { resources: [{ path: "data/x.csv" }], upkeep: { gate: { minRatio: 0.4 } } };
  assert.deepEqual(checkDataHealth({ "data/x.csv": csv(rows(50)) }, { "data/x.csv": prev }, { pkg }).errors, []);
  // JSON elements and other files by bytes.
  const j = (n) => summariseBuffer(Buffer.from(JSON.stringify(Array.from({ length: n }, (_, i) => i))), "data/x.json");
  assert.match(compareFile(j(100), j(10)).errors[0], /shrank from 100 to 10 elements/);
  const o = (n) => summariseBuffer(Buffer.alloc(n, 65), "data/x.bin");
  assert.match(compareFile(o(4096), o(1000)).errors[0], /shrank from 4096 to 1000 bytes/);
});

test("same shape: header change fails unless the schema changed with it or allowSchemaChange; populated column gone empty", () => {
  const prev = csv(rows(20, "a,b"));
  const cur = csv(rows(20, "a,c"));
  assert.match(compareFile(prev, cur).errors[0], /header changed from \[a, b\] to \[a, c\]/);
  assert.deepEqual(compareFile(prev, cur, { schemaFields: ["a", "c"] }).errors, []);
  assert.deepEqual(compareFile(prev, cur, { allowSchemaChange: true }).errors, []);
  const pkg = { resources: [{ path: "data/x.csv", schema: { fields: [{ name: "a" }, { name: "c" }] } }] };
  const r = checkDataHealth({ "data/x.csv": cur }, { "data/x.csv": prev }, { pkg });
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings[0], /schema changed with it/);
  const empty = csv("a,b\n" + Array.from({ length: 20 }, (_, i) => `${i},`).join("\n") + "\n");
  assert.match(compareFile(prev, empty).errors[0], /column "b" is now entirely empty/);
  assert.deepEqual(compareFile(empty, empty).errors, []);
  // A column with a single value that lapses is not a populated column going empty.
  const oneValue = csv("a,b\n" + Array.from({ length: 20 }, (_, i) => `${i},${i === 3 ? "2026-11-30" : ""}`).join("\n") + "\n");
  assert.deepEqual(compareFile(oneValue, empty).errors, []);
  // Nor is a notes column with a few entries (canada-maple-syrup, 26 Dec 2026): a warning.
  const notes = (n, of = 100) => csv("a,b\n" + Array.from({ length: of }, (_, i) => `${i},${i < n ? "not available" : ""}`).join("\n") + "\n");
  const few = compareFile(notes(4), notes(0));
  assert.deepEqual(few.errors, []);
  assert.match(few.warnings.join("\n"), /column "b" is now empty; it only had a few values/);
  assert.match(compareFile(notes(30), notes(0)).errors[0], /entirely empty/);
  // The baseline survives being saved as JSON, as the nightly run does.
  assert.deepEqual(compareFile(JSON.parse(JSON.stringify(notes(4))), notes(0)).errors, []);
  // In a short file half the rows is populated, however few they are.
  assert.match(compareFile(notes(4, 8), notes(0, 8)).errors[0], /entirely empty/);
});

test("two baselines (last night and a month ago) catch a slow leak once", () => {
  const month = csv(rows(100)), last = csv(rows(85)), now = csv(rows(72));
  const r = checkDataHealth({ "data/x.csv": now }, [{ "data/x.csv": last }, { "data/x.csv": month }]);
  assert.deepEqual(r.errors, ["data/x.csv: shrank from 100 to 72 rows (72%; floor 80%)"]);
});

test("file set is the union of resources and data/, URLs skipped, dotfiles skipped", () => {
  const dir = mkdtempSync(join(tmpdir(), "data-health-"));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "data/a.csv"), rows(3));
  writeFileSync(join(dir, "data/.gitkeep"), "");
  writeFileSync(join(dir, "top.csv"), rows(3));
  const pkg = { resources: [{ path: "top.csv" }, { path: "https://example.org/x.csv" }, { path: "./data/a.csv" }] };
  assert.deepEqual(dataFilePaths(dir, pkg), ["data/a.csv", "top.csv"]);
  // A root-level data.csv with no datapackage.json (country-list) is still seen.
  writeFileSync(join(dir, "data.csv"), rows(3));
  writeFileSync(join(dir, "notes.json"), "{}");
  assert.deepEqual(dataFilePaths(dir, null), ["data.csv", "data/a.csv", "top.csv"]);
  assert.match(checkDataHealth({}, null).errors[0], /no data files found/);
});

test("wide headers are kept as a hash and a count; empty lists are dropped from summaries", () => {
  const wide = (names) => csv(names.join(",") + "\n" + names.map((_, i) => i).join(",") + "\n");
  const a = wide(Array.from({ length: 300 }, (_, i) => `c${i}`));
  assert.equal(a.header, undefined);
  assert.equal(a.cols, 300);
  assert.match(a.headerHash, /^[0-9a-f]{8}$/);
  assert.equal(a.problems, undefined);
  assert.deepEqual(compareFile(a, a).errors, []);
  const b = wide(Array.from({ length: 300 }, (_, i) => (i === 7 ? "x" : `c${i}`)));
  assert.match(compareFile(a, b).errors[0], /header changed from 300 columns \(hash [0-9a-f]+\) to 300 columns/);
  assert.equal(csv(rows(3)).emptyCols, undefined);
});

test("CR-only line endings are rows, not one giant header; quoting quirks are not broken data", () => {
  const cr = csv("a,b\r1,2\r3,4\r");
  assert.equal(cr.rows, 2);
  assert.equal(csv("a,b\r1,2\r3,4\n").rows, 2);
  assert.equal(csv("a,b\r\n1,2\r\n3,4\r\n").rows, 2);
  assert.deepEqual(cr.header, ["a", "b"]);
  assert.equal(cr.problems, undefined);
  const quirky = csv('a,b\n1,x"y\n2,"z"w\n');
  assert.equal(quirky.problems, undefined);
  assert.equal(quirky.rows, 2);
});

test("upkeep.gate names the fields: minRows, unique key, latest date not going backwards", () => {
  const pkg = { resources: [{ name: "daily", path: "data/daily.csv" }], upkeep: { gate: { minRows: 100, resources: { daily: { key: "date", dateField: "date" } } } } };
  assert.deepEqual(gateConfig(pkg, "data/daily.csv"), { minRows: 100, key: "date", dateField: "date" });
  assert.deepEqual(gateConfig(pkg, "data/other.csv"), { minRows: 100 });
  const series = (n, last) => "date,price\n" + Array.from({ length: n }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")},${i}`).join("\n") + (last ? `\n${last},9` : "") + "\n";
  const dir = mkdtempSync(join(tmpdir(), "gate-cfg-"));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "datapackage.json"), JSON.stringify(pkg));
  writeFileSync(join(dir, "data/daily.csv"), series(20, "2026-03-01"));
  const prev = summariseDir(dir);
  assert.equal(prev["data/daily.csv"].latest, "2026-03-01");
  assert.match(checkDataHealth(prev, null, { pkg }).errors[0], /21 rows, below the dataset's minimum of 100/);
  const relaxed = structuredClone(pkg); delete relaxed.upkeep.gate.minRows;
  assert.deepEqual(checkDataHealth(prev, prev, { pkg: relaxed }).errors, []);
  // Latest date went backwards: the refresh lost the newest month.
  writeFileSync(join(dir, "data/daily.csv"), series(20, "2026-02-01"));
  const back = summariseDir(dir);
  assert.match(checkDataHealth(back, prev, { pkg: relaxed }).errors.join("\n"), /latest date went backwards from 2026-03-01 to 2026-02-01/);
  // Duplicate keys.
  writeFileSync(join(dir, "data/daily.csv"), series(20, "2026-01-05"));
  assert.match(checkDataHealth(summariseDir(dir), null, { pkg: relaxed }).errors.join("\n"), /1 row\(s\) repeat the key \(date\)/);
  // A configured field that isn't in the header is itself a fault.
  const wrong = { resources: [{ name: "daily", path: "data/daily.csv" }], upkeep: { gate: { key: "id", dateField: "when" } } };
  const e = checkDataHealth(summariseDir(dir, { pkg: wrong }), null, { pkg: wrong }).errors.join("\n");
  assert.match(e, /key field\(s\) id not in the header/);
  assert.match(e, /date field when not in the header/);
  // Without config nothing extra is parsed or reported.
  assert.equal(summariseDir(dir, { pkg: {} })["data/daily.csv"].latest, undefined);
});

test("schema constraints on the newest rows: required, pattern, minimum/maximum, enum, header vs schema, row width; only new violations count", () => {
  const schema = { fields: [
    { name: "date", type: "date", constraints: { required: true, pattern: "\\d{4}-\\d{2}-\\d{2}" } },
    { name: "ppm", type: "number", constraints: { minimum: 250, maximum: 600 } },
    { name: "flag", type: "string", constraints: { enum: ["a", "b"] } },
  ] };
  const mk = (body) => summariseBuffer(Buffer.from("date,ppm,flag\n" + body), "data/x.csv", { schema, dateField: "date", noFutureDates: true, today: "2026-12-06" });
  const good = mk("2026-01-01,400,a\n2026-01-02,401,b\n");
  assert.deepEqual(good.violations, {});
  const bad = mk("2026-01-01,400,a\n,401,b\n2026-1-3,700,c\n2026-01-04,abc,a\n2027-01-01,300,a\n2026-01-05,300\n");
  assert.deepEqual(Object.keys(bad.violations).sort(), ["date:future", "date:pattern", "date:required", "flag:enum", "ppm:maximum", "ppm:number", "rows:width"]);
  assert.match(bad.violationExamples["ppm:maximum"], /line 4: ppm = "700" is above the maximum 600/);
  // No baseline: every violation is an error (gate on a new repo) or a warning (stock watch, first night).
  assert.equal(checkDataHealth({ "data/x.csv": bad }, null).errors.filter((e) => /break /.test(e)).length, 7);
  assert.equal(checkDataHealth({ "data/x.csv": bad }, null, { violationsWithoutBaseline: "warning" }).errors.filter((e) => /break /.test(e)).length, 0);
  // Baseline with the same violations: silent (legacy mess). Baseline without them: errors.
  assert.deepEqual(checkDataHealth({ "data/x.csv": bad }, { "data/x.csv": bad }).errors, []);
  const r = checkDataHealth({ "data/x.csv": bad }, { "data/x.csv": good });
  assert.equal(r.errors.filter((e) => /break /.test(e)).length, 7);
  // Baseline that never checked constraints (last night's report before this rule): one warning, no error.
  const old = { ...good }; delete old.violations;
  const w = checkDataHealth({ "data/x.csv": bad }, { "data/x.csv": old });
  assert.equal(w.errors.filter((e) => /break /.test(e)).length, 0);
  assert.match(w.warnings.join("\n"), /not compared: the previous version has no constraint record/);
  // Header differing from the schema is a violation too.
  const h = summariseBuffer(Buffer.from("dt,ppm,flag\n2026-01-01,400,a\n"), "data/x.csv", { schema });
  assert.ok("header:schema" in h.violations);
});

test("row width is checked even without a schema (on the sample)", () => {
  const f = summariseBuffer(Buffer.from("a,b\n1,2\n3\n4,5,6\n"), "data/x.csv");
  assert.deepEqual(f.violations, { "rows:width": 2 });
  assert.deepEqual(summariseBuffer(Buffer.from("a,b\n1,2\n"), "data/y.csv").violations, {});
});

test("datapackage.yml is read like datapackage.json", () => {
  const dir = mkdtempSync(join(tmpdir(), "yml-"));
  writeFileSync(join(dir, "datapackage.yml"), "name: x\nresources:\n  - name: a\n    path: data.csv\n    schema:\n      fields:\n        - name: a\n          constraints: {required: true}\n        - name: b\n");
  writeFileSync(join(dir, "data.csv"), "a,b\n1,2\n,3\n");
  const pkg = readPkg(dir);
  assert.equal(pkg.resources[0].path, "data.csv");
  const files = summariseDir(dir, { pkg });
  assert.deepEqual(files["data.csv"].violations, { "a:required": 1 });
});

test("countCsvRows: quoted newlines, no trailing newline", () => {
  assert.equal(countCsvRows('a,b\n1,"x\ny"\n2,z\n'), 2);
  assert.equal(countCsvRows('a,b\n1,x"y\n2,"z"w\n3,"q""r"\n'), 3);
  assert.equal(countCsvRows("a,b\n1,2"), 1);
  assert.equal(countCsvRows("a,b\n"), 0);
  assert.equal(countCsvRows(""), 0);
});

test("the gate against git HEAD: bad working tree fails, good passes, no commit warns", () => {
  const dir = mkdtempSync(join(tmpdir(), "data-gate-"));
  const g = (...a) => execFileSync("git", ["-C", dir, ...a], { stdio: "ignore", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });
  g("init", "-q");
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "datapackage.json"), JSON.stringify({ name: "x", resources: [{ path: "data/a.csv" }] }));
  writeFileSync(join(dir, "data/a.csv"), rows(50));
  assert.match(runGate(dir).warnings[0], /no HEAD commit to compare with/);
  g("add", "-A"); g("commit", "-q", "-m", "init");
  assert.deepEqual(runGate(dir).errors, []);
  writeFileSync(join(dir, "data/a.csv"), "a,b\n");
  const r = runGate(dir);
  assert.match(r.errors.join("\n"), /no data rows/);
  assert.match(r.errors.join("\n"), /shrank from 50 to 0 rows/);
  writeFileSync(join(dir, "data/a.csv"), rows(50));
  writeFileSync(join(dir, "data/b.csv"), rows(5));
  assert.deepEqual(runGate(dir).errors, []);
});

test("keys from the previous version that disappear fail (history lost, count kept up by new rows)", () => {
  const pkg = { resources: [{ name: "daily", path: "data/daily.csv" }], upkeep: { gate: { key: "date" } } };
  const rows = (from, n) => "date,price\n" + Array.from({ length: n }, (_, i) => `d${String(from + i).padStart(4, "0")},${i}`).join("\n") + "\n";
  const sum = (body) => ({ "data/daily.csv": summariseBuffer(Buffer.from(body), "data/daily.csv", { key: "date" }) });
  const prev = sum(rows(0, 100));
  // Same count, but the oldest 10 days replaced by 10 new ones: no shrink, history lost.
  assert.match(checkDataHealth(sum(rows(10, 100)), prev, { pkg }).errors.join("\n"), /10 of 100 keys from the previous version are gone \(first: "d0000"/);
  // Appending new days, or losing 5% or less, passes.
  assert.deepEqual(checkDataHealth(sum(rows(0, 120)), prev, { pkg }).errors, []);
  assert.deepEqual(checkDataHealth(sum(rows(5, 100)), prev, { pkg }).errors, []);
  // maxKeyLoss 0: no historical key may go.
  const strict = { ...pkg, upkeep: { gate: { key: "date", maxKeyLoss: 0 } } };
  assert.match(checkDataHealth(sum(rows(1, 100)), prev, { pkg: strict }).errors.join("\n"), /1 of 100 keys/);
  // Not serialised into reports.
  assert.equal(JSON.stringify(prev).includes("keySet"), false);
});

test("constraint review fixes: noFutureDates without a schema, jumps in an old violation, new files, numeric enums", () => {
  const today = "2026-12-06";
  const noSchema = summariseBuffer(Buffer.from("date,v\n2026-12-01,1\n2027-01-01,2\n"), "data/x.csv", { dateField: "date", noFutureDates: true, today });
  assert.ok(noSchema.violations["date:future"]);
  const schema = { fields: [{ name: "price", type: "number", constraints: { minimum: 0 } }] };
  const mk = (neg, pos) => ({ "data/p.csv": summariseBuffer(Buffer.from("price\n" + Array(neg).fill("-1").concat(Array(pos).fill("5")).join("\n") + "\n"), "data/p.csv", { schema }) });
  const pkg = { resources: [{ name: "p", path: "data/p.csv", schema }] };
  assert.deepEqual(checkDataHealth(mk(1, 100), mk(1, 99), { pkg }).errors, []);
  assert.match(checkDataHealth(mk(50, 100), mk(1, 100), { pkg }).errors.join("\n"), /50 row\(s\) break price:minimum, up from 1/);
  // A file the baseline didn't have: violations count even though a baseline exists.
  const base = { "data/old.csv": summariseBuffer(Buffer.from("a\n1\n"), "data/old.csv") };
  assert.match(checkDataHealth({ ...base, ...mk(3, 10) }, base, { pkg }).errors.join("\n"), /3 row\(s\) break price:minimum/);
  const en = summariseBuffer(Buffer.from("n\n1.0\n2\n"), "data/e.csv", { schema: { fields: [{ name: "n", type: "integer", constraints: { enum: [1, 2] } }] } });
  assert.equal(en.violations["n:enum"], undefined);
});

test("a frozen stub with no resources warns instead of failing", () => {
  assert.equal(checkDataHealth({}, null, { pkg: { upkeep: { mode: "frozen", snapshot: "2026-12-06" } } }).errors.length, 0);
  assert.equal(checkDataHealth({}, null, { pkg: {} }).errors.length, 1);
});

test("a declared delimiter is honoured, and a sample that ends inside a quoted cell is not a ragged row (land-matrix, publicbodies)", () => {
  const dir = mkdtempSync(join(tmpdir(), "data-health-"));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "datapackage.json"), JSON.stringify({ name: "x", resources: [{ name: "a", path: "data/a.csv", dialect: { delimiter: ";" }, schema: { fields: [{ name: "Deal" }, { name: "Crop" }] } }] }));
  writeFileSync(join(dir, "data/a.csv"), 'Deal;Crop\n1;"Oil palm, rubber"\n2;Rice\n');
  const s = summariseDir(dir)["data/a.csv"];
  assert.deepEqual(s.header, ["Deal", "Crop"]);
  assert.deepEqual(s.violations, {});
  const cut = summariseBuffer(Buffer.from("a,b\n1,2\n3,\"one\ntwo\nthree\"\n4,5\n"), "data/x.csv", { sampleRows: 2 });
  assert.deepEqual(cut.violations, {});
});
