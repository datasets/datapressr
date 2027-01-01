import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, cpSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { emailFiles, checkDataset, cronCadence, normaliseLicense, scheduledWorkflows, keepaliveWorkflow, pickBaselines, cappedTimeAxes, linksDue } from "./dataset-check.mjs";

const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "commons-dataset");

const README = `Annual widgets made in Ruritania, 2000–2002. This is a frozen snapshot taken on 2026-11-22.

## What stands out

Output doubled from 10 in 2000 to 20 in 2002.

## Source and licence

Ruritanian Statistics Office, public domain.
`;

const PKG = {
  name: "widgets",
  title: "Widgets",
  description: "Annual widgets made in Ruritania",
  status: "structured",
  licenses: [{ name: "CC0-1.0", path: "https://creativecommons.org/publicdomain/zero/1.0/" }],
  sources: [{ title: "Ruritanian Statistics Office", path: "https://stats.example.org/widgets" }],
  upkeep: { mode: "frozen", snapshot: "2026-11-22" },
  resources: [{
    name: "widgets-annual", path: "data/widgets.csv", format: "csv", mediatype: "text/csv",
    schema: { fields: [{ name: "year", type: "year" }, { name: "widgets", type: "integer" }], primaryKey: ["year"] },
  }],
};

/** A dataset that passes --new; `mutate` edits it before writing. */
function fixture(mutate = () => {}) {
  const root = mkdtempSync(join(tmpdir(), "dataset-check-test-"));
  const dir = join(root, "widgets");
  cpSync(TEMPLATE, dir, { recursive: true });
  rmSync(join(dir, "README.md"));
  // The template ships a refresh workflow for living datasets; this fixture is frozen.
  rmSync(join(dir, ".github", "workflows", "update.yml"), { force: true });
  mkdirSync(join(dir, "data"));
  const files = {
    "datapackage.json": structuredClone(PKG),
    "README.md": README,
    "data/widgets.csv": "year,widgets\n2000,10\n2001,15\n2002,20\n",
  };
  mutate(files, dir);
  for (const [p, v] of Object.entries(files)) {
    if (v === null) continue;
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), typeof v === "string" ? v : JSON.stringify(v, null, 2) + "\n");
  }
  return dir;
}

test("a dataset built to the standard passes --new", () => {
  const r = checkDataset(fixture(), { level: "new" });
  assert.deepEqual(r.errors, []);
  assert.equal(r.upkeep, "frozen");
});

test("--new: the source's own terms pass with a warning when linked in both datapackage.json and the README", () => {
  const terms = { name: "Statistics Canada Open Licence", path: "https://www.statcan.gc.ca/en/terms-conditions/open-licence" };
  const silent = fixture((f) => { f["datapackage.json"].licenses = [terms]; });
  assert.match(checkDataset(silent, { level: "new" }).errors.join("\n"), /not on the open list/);
  const quoted = fixture((f) => { f["datapackage.json"].licenses = [terms]; f["README.md"] += `\nTerms: [licence](${terms.path}).\n`; });
  const r = checkDataset(quoted, { level: "new" });
  assert.ok(!r.errors.some((e) => /licence/.test(e)), r.errors.join("\n"));
  assert.match(r.warnings.join("\n"), /source's own terms/);
});

test("terms that forbid republishing or changes are an error for new, whatever else is listed", () => {
  const path = "https://example.org/terms";
  const readme = `\nTerms: [terms](${path}).\n`;
  for (const l of [{ name: "CC-BY-NC-ND-4.0" }, { name: "All rights reserved" }, { name: "Example terms", title: "No redistribution without consent" }, { name: "Example terms", title: "Data may not be republished" }, { name: "Example terms", title: "Redistribution is prohibited" }]) {
    for (const others of [[], [{ name: "CC-BY-4.0" }]]) {
      const dir = fixture((f) => { f["datapackage.json"].licenses = [...others, { ...l, path }]; f["README.md"] += readme; });
      assert.match(checkDataset(dir, { level: "new" }).errors.join("\n"), /forbids republishing/, JSON.stringify(l));
      assert.match(checkDataset(dir).warnings.join("\n"), /forbids republishing/);
    }
  }
  const free = fixture((f) => { f["datapackage.json"].licenses = [{ name: "Example terms", title: "No restrictions on republishing", path }]; f["README.md"] += readme; });
  assert.ok(!checkDataset(free, { level: "new" }).errors.some((e) => /licence/.test(e)));
  const eurostat = { name: "Eurostat reuse policy", title: "Reuse allowed, commercial or not, with credit; redistribution allowed", path };
  const fine = fixture((f) => { f["datapackage.json"].licenses = [eurostat]; f["README.md"] += readme; });
  assert.ok(!checkDataset(fine, { level: "new" }).errors.some((e) => /licence/.test(e)));
});

test("software licences such as MIT are open licences", () => {
  const dir = fixture((f) => { f["datapackage.json"].licenses = [{ name: "MIT", path: "https://opensource.org/license/mit" }]; });
  const r = checkDataset(dir, { level: "new" });
  assert.ok(![...r.errors, ...r.warnings].some((x) => /open list/.test(x)), [...r.errors, ...r.warnings].join("\n"));
});

test("the source's terms count as recorded only when the licence section links that exact page", () => {
  const own = { name: "Example terms", path: "https://example.org/" };
  const longer = fixture((f) => { f["datapackage.json"].licenses = [own]; f["README.md"] += "\n[file](https://example.org/download/other)\n"; });
  assert.match(checkDataset(longer, { level: "new" }).errors.join("\n"), /not on the open list/);
  assert.match(checkDataset(longer).warnings.join("\n"), /terms are not linked/);
  const elsewhere = fixture((f) => { f["datapackage.json"].licenses = [own]; f["README.md"] = f["README.md"].replace("## Source", "[home](https://example.org/)\n\n## Source"); });
  assert.match(checkDataset(elsewhere, { level: "new" }).errors.join("\n"), /not on the open list/);
});

test("--new: a licence off the allowlist is an error; stock accepts a lenient spelling", () => {
  const dir = fixture((f) => { f["datapackage.json"].licenses = [{ name: "odc-pddl" }]; });
  assert.match(checkDataset(dir, { level: "new" }).errors.join("\n"), /write it as "PDDL-1.0"|not on the open list/);
  assert.doesNotMatch(checkDataset(dir).warnings.join("\n"), /allowlist/);
  const nc = fixture((f) => { f["datapackage.json"].licenses = [{ name: "CC-BY-NC-4.0" }]; });
  assert.match(checkDataset(nc).warnings.join("\n"), /write it as "PDDL-1.0"|not on the open list/);
  const uni = fixture((f) => { f["datapackage.json"].licenses = [{ name: "Unicode-3.0" }]; });
  assert.doesNotMatch(checkDataset(uni, { level: "new" }).errors.join("\n"), /allowlist/);
});

test("missing upkeep is an error for new, a warning for stock", () => {
  const dir = fixture((f) => { delete f["datapackage.json"].upkeep; });
  assert.match(checkDataset(dir, { level: "new" }).errors.join("\n"), /no `upkeep`/);
  const stock = checkDataset(dir);
  assert.deepEqual(stock.errors, []);
  assert.match(stock.warnings.join("\n"), /no `upkeep`/);
  assert.equal(stock.upkeep, "frozen (inferred)");
});

test("a living dataset needs a scheduled workflow and monitored status", () => {
  const dir = fixture((f) => { f["datapackage.json"].upkeep = { mode: "living", refresh: "weekly", workflow: ".github/workflows/update.yml" }; });
  const errs = checkDataset(dir, { level: "new" }).errors.join("\n");
  assert.match(errs, /does not exist/);
  assert.match(errs, /monitored/);
  const ok = fixture((f) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "weekly", workflow: ".github/workflows/update.yml" };
    f["datapackage.json"].status = "monitored";
    f["README.md"] = README.replace("This is a frozen snapshot taken on 2026-11-22.", "Updated weekly by a scheduled job.");
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 * * 3'\n";
  });
  assert.deepEqual(checkDataset(ok, { level: "new" }).errors, []);
});

test("a living dataset gone stale is an error; inferred living only warns", () => {
  const living = fixture((f) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "weekly", workflow: ".github/workflows/update.yml" };
    f["datapackage.json"].status = "monitored";
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 * * 3'\n";
  });
  const facts = { lastDataCommit: "2026-10-01T00:00:00Z", now: new Date("2026-11-22T00:00:00Z") };
  assert.match(checkDataset(living, { facts }).errors.join("\n"), /stale/);
  assert.deepEqual(checkDataset(living, { facts: { ...facts, lastDataCommit: "2026-11-15T00:00:00Z" } }).errors, []);
  const inferred = fixture((f) => {
    delete f["datapackage.json"].upkeep;
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 1 * *'\n";
  });
  const r = checkDataset(inferred, { facts: { lastDataCommit: "2025-01-01T00:00:00Z", now: facts.now } });
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings.join("\n"), /stale: living \(inferred\)/);
});

test("upkeep.maxLagDays sets the staleness limit when the source is slower than the job", () => {
  const living = (maxLagDays) => fixture((f) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "daily", workflow: ".github/workflows/update.yml", maxLagDays };
    f["datapackage.json"].status = "monitored";
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 * * *'\n";
  });
  const now = new Date("2026-12-12T00:00:00Z");
  assert.deepEqual(checkDataset(living(10), { facts: { lastDataCommit: "2026-12-05T00:00:00Z", now } }).errors, []);
  assert.match(checkDataset(living(10), { facts: { lastDataCommit: "2026-11-30T00:00:00Z", now } }).errors.join("\n"), /limit 10 days \(upkeep\.maxLagDays\)/);
  assert.match(checkDataset(living("9"), { level: "new", facts: { lastDataCommit: "2026-12-11T00:00:00Z", now } }).errors.join("\n"), /maxLagDays/);
});

test("a failing refresh job is an error", () => {
  const r = checkDataset(fixture(), { facts: { lastRun: { conclusion: "failure", at: "2026-11-01T06:00:00Z" } } });
  assert.match(r.errors.join("\n"), /refresh job failing/);
});

test("a refresh workflow disabled on GitHub: error if declared living, warning if inferred", () => {
  const facts = { lastRun: { conclusion: null, state: "disabled_inactivity" } };
  const inferred = fixture((f) => {
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 1 * *'\n";
    delete f["datapackage.json"].upkeep;
  });
  const r = checkDataset(inferred, { facts });
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings.join("\n"), /refresh job not running: workflow is disabled_inactivity/);
  const declared = fixture((f) => {
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 1 * *'\n";
    f["datapackage.json"].upkeep = { mode: "living", refresh: "monthly", workflow: ".github/workflows/update.yml" };
  });
  assert.match(checkDataset(declared, { facts }).errors.join("\n"), /refresh job not running/);
});

test("a living dataset needs a keepalive: error if declared, warning if inferred", () => {
  const living = (keep) => fixture((f, dir) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "weekly", workflow: ".github/workflows/update.yml" };
    f["datapackage.json"].status = "monitored";
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 * * 3'\n";
    if (!keep) rmSync(join(dir, ".github", "workflows", "keepalive.yml"));
  });
  assert.match(checkDataset(living(false)).errors.join("\n"), /no keepalive workflow/);
  const ok = living(true);
  assert.deepEqual(checkDataset(ok).errors, []);
  // The template keepalive is recognised, and never mistaken for the refresh job.
  assert.equal(keepaliveWorkflow(ok), ".github/workflows/keepalive.yml");
  assert.deepEqual(scheduledWorkflows(ok).map((w) => w.file), [".github/workflows/update.yml"]);
  const inferred = fixture((f, dir) => {
    delete f["datapackage.json"].upkeep;
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 1 * *'\n";
    rmSync(join(dir, ".github", "workflows", "keepalive.yml"));
  });
  const r = checkDataset(inferred);
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings.join("\n"), /no keepalive workflow/);
  // A frozen dataset with only the keepalive left is not inferred living.
  assert.equal(checkDataset(fixture()).upkeep, "frozen");
});

test("any other workflow disabled on GitHub is reported", () => {
  const facts = { disabledWorkflows: [{ file: ".github/workflows/keepalive.yml", state: "disabled_inactivity" }] };
  const declared = fixture((f) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "weekly", workflow: ".github/workflows/update.yml" };
    f["datapackage.json"].status = "monitored";
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 * * 3'\n";
  });
  assert.match(checkDataset(declared, { facts }).errors.join("\n"), /keepalive\.yml is disabled_inactivity/);
  const frozen = checkDataset(fixture(), { facts });
  assert.deepEqual(frozen.errors, []);
  assert.match(frozen.notes.join("\n"), /disabled_inactivity/);
});

test("README rules: H1, sections, how it is kept", () => {
  const dir = fixture((f) => { f["README.md"] = "# Widgets\n\nSome widgets.\n"; });
  const errs = checkDataset(dir, { level: "new" }).errors.join("\n");
  assert.match(errs, /H1/);
  assert.match(errs, /What stands out/);
  assert.match(errs, /Source and licence/);
  assert.match(errs, /how the data is kept/);
  const none = fixture((f) => { f["README.md"] = null; });
  assert.match(checkDataset(none).errors.join("\n"), /no root README.md/);
});

test("git-sync junk must be in config.json contentExclude", () => {
  const dir = fixture((f) => {
    f["archive/raw.csv"] = "x\n";
    f["config.json"] = { contentExclude: ["scripts"] };
  });
  assert.match(checkDataset(dir, { level: "new" }).errors.join("\n"), /contentExclude` must list archive/);
});

test("stock level skips value validation (cheap nightly); --new still runs it", () => {
  const dir = fixture((f) => { f["data/widgets.csv"] = "year,widgets\n2000,1,000\n"; });
  assert.ok(checkDataset(dir, { level: "new" }).errors.length > 0);
  const stock = checkDataset(dir);
  assert.deepEqual(stock.errors, []);
  assert.match(stock.warnings.join("\n"), /break rows:width/);
});

test("rule 15: header-only or error-page data is an error at stock level; the report carries row counts", () => {
  const good = checkDataset(fixture());
  assert.deepEqual(good.errors, []);
  assert.equal(good.files["data/widgets.csv"].rows, 3);
  const empty = checkDataset(fixture((f) => { f["data/widgets.csv"] = "year,widgets\n"; }));
  assert.match(empty.errors.join("\n"), /widgets\.csv: has a header but no data rows/);
  const page = checkDataset(fixture((f) => { f["data/widgets.csv"] = "year,widgets\nerror code: 1015,\n"; }));
  assert.match(page.errors.join("\n"), /error-page cell/);
});

test("rule 15: shrink and header change against last night's summaries are errors", () => {
  const prev = checkDataset(fixture((f) => { f["data/widgets.csv"] = "year,widgets\n" + Array.from({ length: 20 }, (_, i) => `${2000 + i},${i}`).join("\n") + "\n"; })).files;
  const shrunk = checkDataset(fixture((f) => { f["data/widgets.csv"] = "year,widgets\n2000,1\n2001,2\n"; }), { facts: { prevFiles: [prev] } });
  assert.match(shrunk.errors.join("\n"), /shrank from 20 to 2 rows/);
  const reshaped = checkDataset(fixture((f) => { f["data/widgets.csv"] = "yr,widgets\n" + Array.from({ length: 20 }, (_, i) => `${2000 + i},${i}`).join("\n") + "\n"; }), { facts: { prevFiles: [prev] } });
  assert.match(reshaped.errors.join("\n"), /header changed/);
  assert.deepEqual(checkDataset(fixture((f) => { f["data/widgets.csv"] = "year,widgets\n" + Array.from({ length: 20 }, (_, i) => `${2000 + i},${i}`).join("\n") + "\n"; }), { facts: { prevFiles: [prev] } }).errors, []);
});

test("pickBaselines: latest complete report plus the oldest within 30 days; partial runs never count", () => {
  const dir = mkdtempSync(join(tmpdir(), "reports-"));
  const w = (name, obj) => writeFileSync(join(dir, name), JSON.stringify(obj));
  const row = (rows) => [{ name: "widgets", files: { "data/w.csv": { rows } } }];
  w("2026-10-01.json", row(100));                       // legacy array: complete, too old
  w("2026-11-20.json", { complete: true, results: row(90) });
  w("2026-12-05.json", { complete: false, results: row(1) }); // partial
  w("2026-12-06.json", { complete: true, results: row(80) });
  const b = pickBaselines(dir, { now: new Date("2026-12-07") });
  assert.equal(b.length, 2);
  assert.equal(b[0].widgets["data/w.csv"].rows, 80);
  assert.equal(b[1].widgets["data/w.csv"].rows, 90);
  assert.deepEqual(pickBaselines(join(dir, "nope")), []);
});

test("name must match the repo", () => {
  const r = checkDataset(fixture(), { level: "new", repoName: "gadgets" });
  assert.match(r.errors.join("\n"), /differs from the repo name/);
});

test("views must name an existing resource", () => {
  const dir = fixture((f) => { f["datapackage.json"].views = [{ name: "chart", resources: ["nope"], specType: "simple" }]; });
  assert.match(checkDataset(dir, { level: "new" }).errors.join("\n"), /Resource not found for view/);
});

test("cronCadence and normaliseLicense", () => {
  assert.equal(cronCadence("0 6 * * *"), "daily");
  assert.equal(cronCadence("0 6 * * 3"), "weekly");
  assert.equal(cronCadence("0 6 1 * *"), "monthly");
  assert.equal(cronCadence("0 6 1 1,4,7,10 *"), "quarterly");
  assert.equal(cronCadence("0 6 1 1 *"), "annual");
  assert.equal(normaliseLicense({ name: "odc-pddl" }), "PDDL-1.0");
  assert.equal(normaliseLicense({ id: "CC-BY-4.0" }), "CC-BY-4.0");
  assert.equal(normaliseLicense({ name: "CC-BY-NC-4.0" }), null);
});

test("a living dataset's chart with a capped time axis is warned about; frozen ones are not", () => {
  const view = { name: "trend", resources: ["widgets-annual"], specType: "vega-lite",
    spec: { layer: [{ mark: "line", encoding: { x: { field: "year", type: "quantitative", scale: { domain: [2000, 2002] } }, y: { field: "widgets", type: "quantitative", scale: { domain: [0, 30] } } } }] } };
  const living = fixture((f) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "weekly", workflow: ".github/workflows/update.yml" };
    f["datapackage.json"].views = [view];
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: '0 6 * * 3'\n";
  });
  assert.match(checkDataset(living).warnings.join("\n"), /view trend: the x axis is fixed to end at 2002/);
  const frozen = fixture((f) => { f["datapackage.json"].views = [view]; });
  assert.doesNotMatch(checkDataset(frozen).warnings.join("\n"), /x axis is fixed/);
  assert.deepEqual(cappedTimeAxes({ encoding: { x: { scale: { domainMin: 1970, nice: false } } } }), []);
  assert.deepEqual(cappedTimeAxes({ encoding: { x: { scale: { domain: ["1972-01-01", "2027-01-01"] } } } }), ["2027-01-01"]);
  assert.deepEqual(cappedTimeAxes({ encoding: { x: { scale: { domain: [0, 52] } } } }), []);
});

test("a Plot chart whose x axis is fixed to end at a year is caught too", () => {
  assert.deepEqual(cappedTimeAxes({ x: { domain: [1990, 2025] }, marks: [] }), [2025]);
  assert.deepEqual(cappedTimeAxes({ x: { domain: [0, 100] }, marks: [] }), []);
});

test("the refresh job's commit step: commits new files, survives other changed files, and stops when nothing changed", () => {
  const yml = readFileSync(join(TEMPLATE, ".github", "workflows", "update.yml"), "utf8");
  const script = yml.split("        run: |\n").pop().replace(/^ {10}/gm, "");
  const root = mkdtempSync(join(tmpdir(), "refresh-step-"));
  const [origin, work, bin] = ["origin.git", "work", "bin"].map((d) => join(root, d));
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
  const run = (cmd, args, cwd = work) => execFileSync(cmd, args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  for (const d of [origin, work, bin]) mkdirSync(d);
  writeFileSync(join(bin, "gh"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  run("git", ["init", "-q", "--bare", "-b", "main"], origin);
  run("git", ["init", "-q", "-b", "main"]);
  mkdirSync(join(work, "data")); mkdirSync(join(work, "archive"));
  for (const [f, t] of [["data/a.csv", "1\n"], ["README.md", "x\n"], ["datapackage.json", "{}\n"], [".gitignore", "archive/\n"], ["archive/raw.csv", "1\n"]]) writeFileSync(join(work, f), t);
  run("git", ["add", "-A"]);
  run("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", "commit", "-qm", "start"]);
  run("git", ["remote", "add", "origin", origin]);
  run("git", ["push", "-qu", "origin", "main"]);

  assert.match(run("bash", ["-c", script]), /Data unchanged/);
  writeFileSync(join(work, "data/new.csv"), "2\n");
  writeFileSync(join(work, "README.md"), "changed by the build\n");
  run("bash", ["-c", script]);
  assert.match(run("git", ["ls-tree", "-r", "--name-only", "main"], origin), /data\/new\.csv/);
  rmSync(root, { recursive: true });
});

test("a comment or blank line above the cron line does not hide the schedule", () => {
  const dir = fixture((f) => { f[".github/workflows/update.yml"] = "on:\n  schedule:   # monthly\n    # the source publishes in December\n\n    - cron: \"23 6 20 * *\"\n"; });
  assert.deepEqual(scheduledWorkflows(dir).filter((s) => /update/.test(s.file)).map((s) => s.cadence), ["monthly"]);
});

test("a short list in a living dataset must say how many of its members may change", () => {
  const living = (gate) => fixture((f) => {
    f["datapackage.json"].upkeep = { mode: "living", refresh: "monthly", workflow: ".github/workflows/update.yml", gate: { resources: { "data/widgets.csv": gate } } };
    f[".github/workflows/update.yml"] = "on:\n  schedule:\n    - cron: \"23 6 20 * *\"\n";
  });
  const warned = (gate) => checkDataset(living(gate), { level: "new" }).warnings.some((w) => /maxKeyLoss/.test(w));
  assert.ok(warned({ key: ["widgets"] }));
  assert.ok(!warned({ key: ["widgets"], maxKeyLoss: 1 }));
  assert.ok(!warned({ key: ["year"] }));
});

test("people's email addresses in the data or the archived file are caught, an office's address is not", () => {
  const dir = mkdtempSync(join(tmpdir(), "emails-"));
  for (const d of ["data", "archive"]) mkdirSync(join(dir, d));
  const people = (n) => Array.from({ length: n }, (_, i) => `// Submitted by Person ${i} <p${i}@example.org>`).join("\n");
  writeFileSync(join(dir, "archive/terms.html"), "Contact data@agency.example.org");
  writeFileSync(join(dir, "data/ok.csv"), "domain,handle\nexample.org,@someone\n");
  assert.deepEqual(emailFiles(dir), []);
  writeFileSync(join(dir, "archive/list.dat"), people(6));
  writeFileSync(join(dir, "data/bad.csv"), "name,contact\nA,a@example.org\n");
  assert.deepEqual(emailFiles(dir).map((x) => [x.file, x.count]).sort(), [["archive/list.dat", 6], ["data/bad.csv", 1]]);
});

test("an axis of counts from 0 to 2,200 is not a time axis", () => {
  assert.deepEqual(cappedTimeAxes({ x: { domain: [0, 2200] } }), []);
  assert.deepEqual(cappedTimeAxes({ x: { domain: [1970, 2025] } }), [2025]);
});

test("December faults: one that breaks the page or the data fails a new dataset; the same in an old one warns", () => {
  const dir = fixture();
  const at = (level) => checkDataset(dir, { level, repoName: "widgets" });
  // owid-datasets: a second datapackage file made the live page an article with no table, so it fails at both levels.
  writeFileSync(join(dir, "datapackage-all.json"), "{}");
  assert.match(at("new").errors.join("\n"), /second-datapackage: datapackage-all\.json/);
  assert.match(at("stock").errors.join("\n"), /second-datapackage/);
  rmSync(join(dir, "datapackage-all.json"));
  // nasdaq-listings: an empty line saved as a row.
  writeFileSync(join(dir, "data/widgets.csv"), "year,widgets\n2000,10\n2001,12\n2002,20\n,\n");
  assert.match(at("new").errors.join("\n"), /empty-rows/);
  assert.match(at("stock").warnings.join("\n"), /empty-rows/);
  assert.doesNotMatch(at("stock").errors.join("\n"), /empty-rows/);
});

test("a repo name in capitals matches its lower-case dataset name (ICC-Incoterms)", () => {
  const dir = fixture();
  assert.doesNotMatch(checkDataset(dir, { repoName: "Widgets" }).warnings.join("\n"), /differs from the repo name/);
});

test("the nightly run opens the links of a seventh of the datasets, so each is checked once a week", () => {
  const names = Array.from({ length: 700 }, (_, i) => `dataset-${i}`);
  const week = Array.from({ length: 7 }, (_, d) => names.filter((n) => linksDue(n, new Date(Date.UTC(2027, 0, 1 + d)))));
  assert.deepEqual([...week.flat()].sort(), [...names].sort());
  assert.ok(week.every((w) => w.length > 60 && w.length < 140));
});
