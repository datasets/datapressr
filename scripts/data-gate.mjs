#!/usr/bin/env node
/**
 * data-gate: run before the commit step of a refresh workflow. Compares the
 * data in the working tree with the data at HEAD (what is published) using
 * scripts/data-health.mjs and exits 1 if the new data is missing, empty, an
 * error page, shrunk or reshaped. Nothing is committed on a red run.
 *
 *   node scripts/data-gate.mjs [dir] [--base HEAD] [--min-ratio 0.8] [--data-dir data] [--json]
 *
 * Workflows use it through the composite action
 * datasets/datapressr/.github/actions/data-gate (one line per workflow).
 * Dependency-free apart from git.
 */
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { checkDataHealth, dataFilePaths, formatHealthTable, gateConfig, parsePkgText, PKG_FILES, readPkg, resourceFor, resourcePaths, summariseBuffer, summariseDir } from "./data-health.mjs";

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
    try { files[p] = summariseBuffer(git(dir, ["show", `${ref}:${p}`], { buffer: true }), p, { key, dateField, noFutureDates, schema }); }
    catch { /* listed in the old datapackage but not in the tree: nothing to compare */ }
  }
  return files;
}

export function runGate(dir, { base = "HEAD", minRatio, dataDirs = ["data"] } = {}) {
  const pkg = readPkg(dir);
  const cur = summariseDir(dir, { pkg, dataDirs });
  const prev = summariseRef(dir, base, { dataDirs, curPkg: pkg });
  const r = checkDataHealth(cur, prev, { pkg, minRatio });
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
  if (args.includes("--json")) console.log(JSON.stringify({ errors: r.errors, warnings: r.warnings, files: r.files }, null, 2));
  else {
    console.log(`data-gate: ${dir} against ${opt("--base") ?? "HEAD"}`);
    console.log(formatHealthTable(r.files, r.prev));
    console.log("");
    for (const e of r.errors) console.log(`✗ ${e}`);
    for (const w of r.warnings) console.log(`⚠ ${w}`);
    console.log(r.errors.length ? `\n${r.errors.length} error(s): the new data is not committed. Fix the fetch or the build, or raise upkeep.gate.minRatio in datapackage.json if the shrink is real.` : "\n✓ data gate passed");
  }
  process.exit(r.errors.length ? 1 : 0);
}
