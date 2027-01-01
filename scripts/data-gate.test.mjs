// Tests for the refresh gate, each built from a fault that reached readers of a live Core dataset.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { markNewFiles, runGate } from "./data-gate.mjs";

const FIX = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "data-health");
const ENV = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };

/** A repo whose HEAD is `before`; the working tree is then changed by the test. Files: {path: text}. */
function repo(t, before) {
  const dir = mkdtempSync(join(tmpdir(), "data-gate-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...a) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8", env: ENV, stdio: ["ignore", "pipe", "ignore"] });
  const write = (files) => { for (const [p, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), text); } };
  git("init", "-q");
  write(before);
  git("add", "-A"); git("commit", "-q", "--allow-empty", "-m", "published");
  return { dir, git, write };
}
const pkg = (gate, fields = [{ name: "date", type: "date" }, { name: "price", type: "number" }]) => JSON.stringify({ name: "x", resources: [{ name: "daily", path: "data/daily.csv", schema: { fields } }], upkeep: { mode: "living", ...(gate ? { gate } : {}) } });
const day = (i) => new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10);
const daily = (from, n, skip = []) => "date,price\n" + Array.from({ length: n }, (_, i) => from + i).filter((i) => !skip.includes(i)).map((i) => `${day(i)},${i}`).join("\n") + "\n";

test("oil-prices, 17 September 2026: a refresh that drops old dates is stopped, though under 20% of rows went", (t) => {
  const r = repo(t, {});
  cpSync(join(FIX, "oil-prices-before"), r.dir, { recursive: true });
  r.git("add", "-A"); r.git("commit", "-q", "-m", "16 September");
  cpSync(join(FIX, "oil-prices-after"), r.dir, { recursive: true });
  const { errors } = runGate(r.dir);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /brent-daily\.csv: \d+ dates? in Date .*gone.*1987-12-21/);
});

test("new dates, a restated last date and an unchanged file pass", (t) => {
  const r = repo(t, { "datapackage.json": pkg(), "data/daily.csv": daily(0, 50) });
  assert.deepEqual(runGate(r.dir).errors, []);
  r.write({ "data/daily.csv": daily(0, 60) });
  assert.deepEqual(runGate(r.dir).errors, []);
  // A part-finished period dated by its latest day: the 50th row moves on a week.
  r.write({ "data/daily.csv": daily(0, 57, [49, 50, 51, 52, 53, 54, 55]) });
  assert.deepEqual(runGate(r.dir).errors, []);
});

test("upkeep.gate.maxDateLoss lets a dataset that drops old dates on purpose say so", (t) => {
  const r = repo(t, { "datapackage.json": pkg({ maxDateLoss: 1 }), "data/daily.csv": daily(0, 50) });
  r.write({ "data/daily.csv": daily(5, 50) });
  assert.deepEqual(runGate(r.dir).errors, []);
});

const LISTINGS = JSON.stringify({ name: "nasdaq-listings", resources: [{ name: "listed", path: "data/nasdaq-listed.csv" }] });
const listing = (...extra) => ["Symbol,Company Name,Market", ...Array.from({ length: 30 }, (_, i) => `SYM${i},Company ${i},Q`), ...extra].join("\n") + "\n";

test("nasdaq-listings: the source's time stamp and an empty line saved as rows are stopped", (t) => {
  const r = repo(t, { "datapackage.json": LISTINGS, "data/nasdaq-listed.csv": listing() });
  r.write({ "data/nasdaq-listed.csv": listing("File Creation Time: 1211202618:01,,") });
  assert.match(runGate(r.dir).errors.join("\n"), /last row holds one cell/);
  r.write({ "data/nasdaq-listed.csv": listing(",,") });
  assert.match(runGate(r.dir).errors.join("\n"), /every cell empty/);
});

test("a fault the published version already had warns, so an old mess does not stop fresh data", (t) => {
  const r = repo(t, { "datapackage.json": LISTINGS, "data/nasdaq-listed.csv": listing("File Creation Time: 1211202618:01,,") });
  r.write({ "data/nasdaq-listed.csv": listing("SYM99,Company 99,Q", "File Creation Time: 1212202618:01,,") });
  const g = runGate(r.dir);
  assert.deepEqual(g.errors, []);
  assert.match(g.warnings.join("\n"), /last row holds one cell/);
});

test("many newly broken accents stop a refresh; one odd name from the source only warns", (t) => {
  const r = repo(t, { "datapackage.json": LISTINGS, "data/nasdaq-listed.csv": listing() });
  r.write({ "data/nasdaq-listed.csv": listing(...Array.from({ length: 12 }, (_, i) => `G${i},GuipÃºzcoa ${i},Q`)) });
  assert.match(runGate(r.dir).errors.join("\n"), /12 values with broken accents/);
  r.write({ "data/nasdaq-listed.csv": listing("G1,GuipÃºzcoa,Q") });
  const g = runGate(r.dir);
  assert.deepEqual(g.errors, []);
  assert.match(g.warnings.join("\n"), /1 values with broken accents/);
});

test("football-datasets: a new season's file counts as a change for a job that asks `git diff --quiet`", (t) => {
  const r = repo(t, { "datapackage.json": "{}", "data/season-2526.csv": "a,b\n1,2\n" });
  const unchanged = () => { try { r.git("diff", "--quiet"); return true; } catch { return false; } };
  r.write({ "data/season-2627.csv": "a,b\n3,4\n", "data/.cache": "x", "notes.txt": "x" });
  assert.equal(unchanged(), true, "this is the fault: git diff does not see a new file");
  assert.deepEqual(markNewFiles(r.dir, ["data"]), ["data/season-2627.csv"]);
  assert.equal(unchanged(), false);
  // The job's own add and commit still save the whole file.
  r.git("add", "data/"); r.git("commit", "-q", "-m", "Update data");
  assert.equal(r.git("show", "HEAD:data/season-2627.csv"), "a,b\n3,4\n");
});

test("the shared action marks new files only after the gate has passed", () => {
  const action = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../.github/actions/data-gate/action.yml"), "utf8");
  assert.match(action, /--mark-new/);
});

test("earthquakes: an event whose time the source revised is not a lost date; nor is '2024 estimate' becoming '2024'", (t) => {
  const quakes = (sec) => "time,place\n" + Array.from({ length: 40 }, (_, i) => `${day(i * 3)}T13:15:0${i === 20 ? sec : 7}.475Z,Place ${i}`).join("\n") + "\n";
  const r = repo(t, { "datapackage.json": JSON.stringify({ name: "q", resources: [{ name: "q", path: "data/q.csv" }, { name: "b", path: "data/b.csv" }] }), "data/q.csv": quakes(7), "data/b.csv": "Year,Value\n" + Array.from({ length: 30 }, (_, i) => `${1995 + i}${i === 29 ? " estimate" : ""},${i}`).join("\n") + "\n" });
  r.write({ "data/q.csv": quakes(9), "data/b.csv": "Year,Value\n" + Array.from({ length: 30 }, (_, i) => `${1995 + i},${i}`).join("\n") + "\n" });
  assert.deepEqual(runGate(r.dir).errors, []);
});

test("a list of events may lose one withdrawn event; a regular series may not lose one month (commodity-prices)", (t) => {
  const gaps = [0, 1, 2, 9, 40, 41, 75, 76, 77, 130, 131, 160, 220, 221, 222, 290, 291, 300, 390, 391];
  const events = (skip) => "date,place\n" + gaps.filter((g) => g !== skip).map((g) => `${day(g)},x`).join("\n") + "\n";
  const month = (i) => `${2000 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`;
  const months = (skip) => "date,price\n" + Array.from({ length: 300 }, (_, i) => i).filter((i) => i !== skip).map((i) => `${month(i)},${i}`).join("\n") + "\n";
  const r = repo(t, { "datapackage.json": JSON.stringify({ name: "q", resources: [{ name: "e", path: "data/e.csv" }, { name: "m", path: "data/m.csv" }] }), "data/e.csv": events(), "data/m.csv": months() });
  r.write({ "data/e.csv": events(130) });
  assert.deepEqual(runGate(r.dir).errors, []);
  r.write({ "data/m.csv": months(200) });
  assert.match(runGate(r.dir).errors.join("\n"), /m\.csv: 1 date in date .* is gone \(2016-09-01\)/);
});
