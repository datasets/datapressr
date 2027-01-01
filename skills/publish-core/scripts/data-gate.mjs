#!/usr/bin/env node
/**
 * data-gate: run before the commit step of a refresh workflow. Compares the
 * data in the working tree with the data at HEAD (what is published) using
 * scripts/data-health.mjs and exits 1 if the new data is missing, empty, an
 * error page, shrunk or reshaped, or has lost dates it had; and when a fault
 * that wrecks values (fault-checks.mjs: a source's footer saved as a row, many
 * broken accents) is new since HEAD. Nothing is committed on a red run.
 *
 *   node scripts/data-gate.mjs [dir] [--base HEAD] [--min-ratio 0.8] [--data-dir data] [--mark-new] [--json]
 *
 * `--mark-new` (the action sets it) tells git about new data files once the gate
 * has passed, so a job that asks `git diff --quiet` before `git add` saves them.
 *
 * Workflows use it through the composite action
 * datasets/datapressr/.github/actions/data-gate (one line per workflow).
 * Dependency-free apart from git.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkDataHealth, dataFilePaths, delimiterFor, formatHealthTable, gateConfig, parsePkgText, PKG_FILES, readPkg, resourceFor, resourcePaths, summariseBuffer, summariseDir } from "./data-health.mjs";
import { faultChecks } from "./fault-checks.mjs";

const git = (dir, args, opts = {}) => execFileSync("git", ["-C", dir, ...args], { encoding: opts.buffer ? "buffer" : "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1024 * 1024 * 1024 });

/** Summaries of the data files at a git ref, keyed by path; null if the ref has no commit. */
export function summariseRef(dir, ref, { dataDirs = ["data"], curPkg = null } = {}) {
  try { git(dir, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]); } catch { return null; }
  let pkg = null;
  for (const f of PKG_FILES) {
    try { pkg = parsePkgText(git(dir, ["show", `${ref}:${f}`]), f); break; } catch {}
  }
  const set = new Set(resourcePaths(pkg));
  for (const d of dataDirs) {
    let list = "";
    try { list = git(dir, ["ls-tree", "-r", "--name-only", ref, "--", d.replace(/\/$/, "")]); } catch {}
    for (const p of list.split("\n").filter(Boolean)) if (!p.split("/").pop().startsWith(".")) set.add(p);
  }
  let root = "";
  try { root = git(dir, ["ls-tree", "--name-only", ref]); } catch {}
  for (const p of root.split("\n").filter(Boolean)) if (/\.(csv|tsv|geojson)$/i.test(p)) set.add(p);
  const files = {};
  for (const p of [...set].sort()) {
    // The current settings and schema apply to the baseline too, so the two
    // summaries are comparable (a constraint added today is checked on both sides).
    const { key, dateField, noFutureDates } = gateConfig(curPkg ?? pkg, p);
    const schema = resourceFor(curPkg ?? pkg, p)?.schema;
    try { files[p] = summariseBuffer(git(dir, ["show", `${ref}:${p}`], { buffer: true }), p, { key, dateField, noFutureDates, schema, dates: true, delimiter: delimiterFor(curPkg ?? pkg, p) }); }
    catch { /* listed in the old datapackage but not in the tree: nothing to compare */ }
  }
  return files;
}

/** Broken values that are new since `base` and bad enough to stop a refresh; the rest are warnings. */
function newFaults(dir, base) {
  const found = faultChecks(dir, { only: ["garbled-text", "empty-rows"] });
  const errors = [], warnings = [];
  if (!found.length) return { errors, warnings };
  // The same checks on the published version, rebuilt from git only when there is something to compare.
  const old = mkdtempSync(join(tmpdir(), "data-gate-base-"));
  let before = [];
  try {
    const pkgText = git(dir, ["show", `${base}:datapackage.json`]);
    writeFileSync(join(old, "datapackage.json"), pkgText);
    for (const p of resourcePaths(parsePkgText(pkgText)).filter((p) => /\.csv$/i.test(p) && !p.split("/").includes(".."))) {
      try { const buf = git(dir, ["show", `${base}:${p}`], { buffer: true }); mkdirSync(dirname(join(old, p)), { recursive: true }); writeFileSync(join(old, p), buf); } catch { /* new file */ }
    }
    before = faultChecks(old, { only: ["garbled-text", "empty-rows"] });
  } catch { /* nothing published to compare with */ }
  finally { rmSync(old, { recursive: true, force: true }); }
  const count = new Map(before.map((f) => [f.key, f.count]));
  for (const f of found) {
    const was = count.get(f.key) ?? 0;
    (f.count >= f.blockAt && was < f.blockAt ? errors : warnings).push(f.message);
  }
  return { errors, warnings };
}

/** Tell git about new, unignored data files (contents stay unstaged), and return them. */
export function markNewFiles(dir, dataDirs = ["data"]) {
  const list = git(dir, ["ls-files", "-z", "--others", "--exclude-standard", "--", ...dataDirs]).split("\0")
    .filter((p) => p && !p.split("/").some((part) => part.startsWith(".")));
  if (list.length) git(dir, ["add", "--intent-to-add", "--", ...list]);
  return list;
}

export function runGate(dir, { base = "HEAD", minRatio, dataDirs = ["data"] } = {}) {
  const pkg = readPkg(dir);
  const cur = summariseDir(dir, { pkg, dataDirs, dates: true });
  const prev = summariseRef(dir, base, { dataDirs, curPkg: pkg });
  const r = checkDataHealth(cur, prev, { pkg, minRatio });
  const f = newFaults(dir, base);
  r.errors.push(...f.errors);
  r.warnings.push(...f.warnings);
  if (prev === null) r.warnings.unshift(`no ${base} commit to compare with: only the intrinsic checks ran`);
  return { ...r, files: cur, prev, paths: dataFilePaths(dir, pkg, { dataDirs }) };
}

const isEntryPoint = (() => {
  try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; }
})();
if (isEntryPoint) {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const values = new Set(["--base", "--min-ratio", "--data-dir"].map(opt).filter(Boolean));
  const dir = args.find((a) => !a.startsWith("--") && !values.has(a)) || ".";
  const minRatio = opt("--min-ratio") ? Number(opt("--min-ratio")) : undefined;
  const dataDirs = (opt("--data-dir") ?? "data").split(",").map((s) => s.trim()).filter(Boolean);
  const r = runGate(dir, { base: opt("--base") ?? "HEAD", minRatio, dataDirs });
  const marked = args.includes("--mark-new") && !r.errors.length ? markNewFiles(dir, dataDirs) : [];
  if (args.includes("--json")) console.log(JSON.stringify({ errors: r.errors, warnings: r.warnings, files: r.files }, null, 2));
  else {
    console.log(`data-gate: ${dir} against ${opt("--base") ?? "HEAD"}`);
    console.log(formatHealthTable(r.files, r.prev));
    console.log("");
    for (const e of r.errors) console.log(`✗ ${e}`);
    for (const w of r.warnings) console.log(`⚠ ${w}`);
    if (marked.length) console.log(`new data files: ${marked.slice(0, 10).join(", ")}${marked.length > 10 ? ` and ${marked.length - 10} more` : ""}`);
    console.log(r.errors.length ? `\n${r.errors.length} error(s): the new data is not committed. Fix the fetch or the build, or, if the change is real, allow it in datapackage.json (upkeep.gate: minRatio, maxDateLoss, maxKeyLoss, allowSchemaChange).` : "\n✓ data gate passed");
  }
  process.exit(r.errors.length ? 1 : 0);
}
