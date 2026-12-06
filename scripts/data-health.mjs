#!/usr/bin/env node
/**
 * data-health: is the data actually there, and the same shape as before?
 *
 * The rules a refresh must pass before it commits (scripts/data-gate.mjs) and
 * the nightly watch applies to every Commons repo (scripts/dataset-check.mjs).
 * One module, so the two can't drift. Origin: datasets/language-codes#18
 * (30 Nov 2026: a Cloudflare page committed as data, workflow green);
 * design in datasets/factory projects/data-tests/README.md.
 *
 * Five failure classes, and nothing else on purpose (cheap and fast; a header
 * check and a row count, per-cell work on a sample):
 *   1. present and parses   2. has rows   3. not an error page
 *   4. hasn't shrunk (below minRatio of before; tables under 10 rows exempt)
 *   5. same shape (header; a populated column gone empty)
 * Plus, where datapackage.json `upkeep.gate` names them: minRows, unique key,
 * latest dateField not going backwards (datasets/datapressr#18).
 * Dependency-free apart from the CSV parser in validate-datapackage.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "./validate-datapackage.mjs";

export const DEFAULT_MIN_RATIO = 0.8;
export const SMALL_TABLE_ROWS = 10;
/** Per-cell checks (error-page cell, empty column) read at most this many rows. */
export const SAMPLE_ROWS = 5000;
const ERROR_PAGE_RE = /cloudflare|rate limit|too many requests|access denied|just a moment|attention required|service unavailable|request blocked|forbidden|error code:\s*\d+/i;
const ERROR_CELL_RE = /^error code:\s*\d+$/i;
const HTML_RE = /^\s*(<!doctype\s+html|<html|<head|<body|<\?xml[^>]*>\s*<html)/i;
const TINY_ROWS = 3;
const MAX_HEADER_COLS = 200;
const MAX_EMPTY_COLS = 50;

/** Short FNV-1a hash of a list of strings, for comparing headers without storing them. */
export function hashList(list) {
  let h = 0x811c9dc5;
  for (const ch of list.join("\u0000")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/** Drop empty lists and nulls from a summary so the nightly report stays small. */
function compact(s) {
  for (const k of Object.keys(s)) if (s[k] == null || (Array.isArray(s[k]) && s[k].length === 0)) delete s[k];
  return s;
}

const kindOf = (path) => {
  const ext = path.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  if (ext === "csv" || ext === "tsv") return "csv";
  if (ext === "json" || ext === "geojson" || ext === "topojson") return "json";
  return "other";
};

/** Position just after the n-th newline, or text.length. */
function afterNthNewline(text, n) {
  let i = -1;
  for (let k = 0; k < n; k++) {
    i = text.indexOf("\n", i + 1);
    if (i < 0) return text.length;
  }
  return i + 1;
}

/** Data rows in a CSV: newlines outside quotes, minus the header, minus a trailing newline. */
export function countCsvRows(text) {
  let n = 0, inQuotes = false, fieldStart = true;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') i++; else inQuotes = false; }
      continue;
    }
    // A quote opens a quoted field only at the start of a field; a stray quote
    // inside a field (legacy files) is just text, as in parseCsv.
    if (c === '"' && fieldStart) { inQuotes = true; fieldStart = false; continue; }
    if (c === ",") { fieldStart = true; continue; }
    if (c === "\n") { n++; fieldStart = true; continue; }
    fieldStart = false;
  }
  if (text.length && !text.endsWith("\n")) n++;
  return Math.max(0, n - 1);
}

/**
 * Describe one data file: what it is, how big, how many rows, which header,
 * and whatever is wrong with it on its own (`problems`). `buf` is the file's
 * bytes; `relPath` only names it. Returns a plain object fit for JSON.
 */
/**
 * Per-file gate settings from datapackage.json `upkeep.gate`: top-level
 * defaults, overridden by `upkeep.gate.resources[<path or resource name>]`.
 * Keys: minRatio, allowSchemaChange, minRows, key (field or [fields]), dateField.
 */
export function gateConfig(pkg, path) {
  const g = pkg?.upkeep?.gate ?? {};
  const name = (Array.isArray(pkg?.resources) ? pkg.resources : []).find((r) => typeof r?.path === "string" && r.path.replace(/^\.\//, "") === path)?.name;
  const per = g.resources?.[path] ?? (name ? g.resources?.[name] : undefined) ?? {};
  const { resources, ...defaults } = g;
  return { ...defaults, ...per };
}

export function summariseBuffer(buf, relPath, { sampleRows = SAMPLE_ROWS, key, dateField } = {}) {
  const s = { path: relPath, kind: kindOf(relPath), bytes: buf.length, rows: null, header: null, emptyCols: null, problems: [] };
  if (buf.length === 0) { s.problems.push("file is empty (0 bytes)"); return s; }
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf.subarray(0, Math.min(buf.length, 4 * 1024 * 1024))); }
  catch {
    if (s.kind !== "other") s.problems.push("not valid UTF-8");
    return s;
  }
  const head = text.slice(0, 4096);
  if (HTML_RE.test(head)) { s.problems.push("looks like an HTML page, not data"); return s; }

  if (s.kind === "csv") {
    let full = buf.length > text.length * 1.2 ? new TextDecoder("utf-8").decode(buf) : text;
    // Old Mac CR-only line endings (sometimes with one trailing LF): one giant
    // "header" otherwise (five-thirty-eight-datasets). A lone CR is a line break.
    if (full.includes("\r")) full = full.replace(/\r(?!\n)/g, "\n");
    s.rows = countCsvRows(full);
    const sample = full.slice(0, afterNthNewline(full, sampleRows + 1));
    // Quoting quirks (a stray quote, text after a closing quote) are legacy format
    // issues validate-datapackage reports for a new dataset; they don't make the
    // data broken, and the sample cut can fake an "unterminated quote". Not a problem here.
    const { rows } = parseCsv(sample);
    if (rows.length === 0 || rows[0].every((h) => h === "")) { s.problems.push("no header row"); return s; }
    s.cols = rows[0].length;
    s.headerHash = hashList(rows[0]);
    // Headers of hundreds of columns (wide tables) are kept as a hash and a count,
    // so a nightly report over 230 repos stays small enough to commit.
    if (rows[0].length <= MAX_HEADER_COLS) s.header = rows[0];
    const data = rows.slice(1);
    if (s.rows === 0) s.problems.push("has a header but no data rows");
    const errCell = data.find((r) => r.some((v) => ERROR_CELL_RE.test(v)));
    if (errCell) s.problems.push(`contains an error-page cell: ${JSON.stringify(errCell.find((v) => ERROR_CELL_RE.test(v)))}`);
    else if (s.rows <= TINY_ROWS && ERROR_PAGE_RE.test(head)) s.problems.push(`tiny file carrying an error-page phrase: ${JSON.stringify(head.match(ERROR_PAGE_RE)[0])}`);
    // Where the dataset names them (upkeep.gate.key, upkeep.gate.dateField): unique
    // keys and the latest date, over the whole file. Only then is the whole file parsed.
    if (s.header && (key || dateField)) {
      const all = sample.length === full.length ? rows : parseCsv(full).rows;
      const keys = [].concat(key ?? []).filter((k) => s.header.includes(k));
      if (key && !keys.length) s.problems.push(`key field(s) ${[].concat(key).join(", ")} not in the header`);
      if (keys.length) {
        const idx = keys.map((k) => s.header.indexOf(k));
        const seen = new Set(); let dups = 0;
        for (let i = 1; i < all.length; i++) { const k = idx.map((c) => all[i][c] ?? "").join("\u0000"); if (seen.has(k)) dups++; else seen.add(k); }
        if (dups) s.problems.push(`${dups} row(s) repeat the key (${keys.join(", ")})`);
      }
      if (dateField) {
        const c = s.header.indexOf(dateField);
        if (c < 0) s.problems.push(`date field ${dateField} not in the header`);
        else {
          let latest = "";
          for (let i = 1; i < all.length; i++) { const v = (all[i][c] ?? "").trim(); if (/^\d{4}/.test(v) && v > latest) latest = v; }
          if (latest) s.latest = latest;
        }
      }
    }
    if (data.length && s.header) {
      // "Empty" means almost no values (at most 1% of the sampled rows, or 2 rows):
      // a column with one dated entry that lapses is not a populated column going
      // empty (smdg-master-terminal-facilities-list, 6 Dec 2026).
      const few = Math.max(2, Math.floor(data.length * 0.01));
      s.emptyCols = s.header.filter((_, ci) => data.reduce((n, r) => n + ((r[ci] ?? "") === "" ? 0 : 1), 0) <= few).slice(0, MAX_EMPTY_COLS);
    }
    return compact(s);
  }
  if (s.kind === "json") {
    const full = buf.length > text.length * 1.2 ? new TextDecoder("utf-8").decode(buf) : text;
    let v;
    try { v = JSON.parse(full); } catch (e) { s.problems.push(`not valid JSON: ${e.message.slice(0, 80)}`); return s; }
    if (Array.isArray(v)) s.rows = v.length;
    else if (v && Array.isArray(v.features)) s.rows = v.features.length;
    else if (v && typeof v === "object") {
      const keys = Object.keys(v);
      s.rows = keys.length;
      if (keys.length <= 3 && keys.some((k) => /^(error|errors|message|status)$/i.test(k))) s.problems.push(`looks like an API error object: keys ${keys.join(", ")}`);
    } else s.rows = 1;
    if (s.rows === 0) s.problems.push("no elements");
    return compact(s);
  }
  if (s.bytes < 64 && ERROR_PAGE_RE.test(head)) s.problems.push(`tiny file carrying an error-page phrase: ${JSON.stringify(head.match(ERROR_PAGE_RE)[0])}`);
  return compact(s);
}

export function summariseFile(dir, relPath, opts = {}) {
  const p = join(dir, relPath);
  if (!existsSync(p) || !statSync(p).isFile()) {
    return { path: relPath, kind: kindOf(relPath), bytes: 0, rows: null, header: null, emptyCols: null, problems: ["file is missing"], missing: true };
  }
  return summariseBuffer(readFileSync(p), relPath, opts);
}

/** Local resource paths of a datapackage (URLs and non-strings skipped). */
export function resourcePaths(pkg) {
  const out = [];
  for (const r of Array.isArray(pkg?.resources) ? pkg.resources : []) {
    for (const p of [].concat(r?.path ?? [])) {
      if (typeof p === "string" && p && !/^[a-z]+:\/\//i.test(p)) out.push(p.replace(/^\.\//, ""));
    }
  }
  return out;
}

function walk(dir, rel, out) {
  if (!existsSync(join(dir, rel))) return out;
  for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const p = `${rel}/${e.name}`;
    if (e.isDirectory()) walk(dir, p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

const ROOT_DATA_RE = /\.(csv|tsv|geojson)$/i;

/**
 * The data files of a dataset directory: every local resource path, everything
 * under the data dirs, and root-level CSV/TSV/GeoJSON files (older repos keep a
 * `data.csv` at the root, some with a datapackage.yml the gate can't read).
 */
export function dataFilePaths(dir, pkg, { dataDirs = ["data"] } = {}) {
  const set = new Set(resourcePaths(pkg));
  for (const d of dataDirs) for (const p of walk(dir, d.replace(/\/$/, ""), [])) set.add(p);
  if (existsSync(dir)) for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isFile() && ROOT_DATA_RE.test(e.name)) set.add(e.name);
  return [...set].sort();
}

export function readPkg(dir) {
  const p = join(dir, "datapackage.json");
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, "utf8")); } catch { return { __invalid: true }; }
}

/** Summaries for every data file in a directory, keyed by path. */
export function summariseDir(dir, { pkg = readPkg(dir), dataDirs, sampleRows } = {}) {
  const files = {};
  for (const p of dataFilePaths(dir, pkg, { dataDirs })) {
    const { key, dateField } = gateConfig(pkg, p);
    files[p] = summariseFile(dir, p, { sampleRows, key, dateField });
  }
  return files;
}

const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Compare one file with its previous version. `schemaFields` is the current
 * datapackage.json schema for this path (field names), if any: a header change
 * the schema agrees with is the auditable way to change shape.
 */
export function compareFile(prev, cur, { minRatio = DEFAULT_MIN_RATIO, schemaFields = null, allowSchemaChange = false } = {}) {
  const errors = [], warnings = [];
  if (!prev) return { errors, warnings };
  if (cur.missing) { errors.push(`${cur.path}: was in the previous version, now missing`); return { errors, warnings }; }
  if (prev.problems?.length && !prev.missing) {
    // The previous version was itself broken: nothing to compare against, say so.
    warnings.push(`${cur.path}: previous version was already broken (${prev.problems[0]}); no comparison`);
    return { errors, warnings };
  }
  const label = cur.kind === "json" ? "elements" : "rows";
  if (typeof prev.rows === "number" && typeof cur.rows === "number") {
    if (prev.rows >= SMALL_TABLE_ROWS && cur.rows < minRatio * prev.rows) {
      errors.push(`${cur.path}: shrank from ${prev.rows} to ${cur.rows} ${label} (${Math.round((cur.rows / prev.rows) * 100)}%; floor ${Math.round(minRatio * 100)}%)`);
    }
  } else if (cur.kind === "other" && prev.bytes >= 1024 && cur.bytes < minRatio * prev.bytes) {
    errors.push(`${cur.path}: shrank from ${prev.bytes} to ${cur.bytes} bytes (${Math.round((cur.bytes / prev.bytes) * 100)}%; floor ${Math.round(minRatio * 100)}%)`);
  }
  const headerChanged = prev.header && cur.header ? !sameList(prev.header, cur.header)
    : prev.headerHash && cur.headerHash ? prev.headerHash !== cur.headerHash : false;
  if (prev.latest && cur.latest && cur.latest < prev.latest) {
    errors.push(`${cur.path}: latest date went backwards from ${prev.latest} to ${cur.latest}`);
  }
  if (headerChanged) {
    const show = (x) => (x.header ? `[${x.header.join(", ")}]` : `${x.cols} columns (hash ${x.headerHash})`);
    const msg = `${cur.path}: header changed from ${show(prev)} to ${show(cur)}`;
    if (schemaFields && sameList(schemaFields, cur.header)) warnings.push(`${msg} (datapackage.json schema changed with it)`);
    else if (allowSchemaChange) warnings.push(`${msg} (allowed by upkeep.gate.allowSchemaChange)`);
    else errors.push(`${msg} (change the datapackage.json schema with the data, or set upkeep.gate.allowSchemaChange)`);
  }
  if (cur.emptyCols && prev.header && cur.header && prev.rows > 0) {
    const prevEmpty = new Set(prev.emptyCols ?? []);
    for (const c of cur.emptyCols) {
      if (prev.header.includes(c) && !prevEmpty.has(c)) errors.push(`${cur.path}: column "${c}" is now entirely empty (it had values before)`);
    }
  }
  return { errors, warnings };
}

/** Schema field names per resource path, from a datapackage. */
export function schemaFieldsByPath(pkg) {
  const out = {};
  for (const r of Array.isArray(pkg?.resources) ? pkg.resources : []) {
    const fields = r?.schema?.fields;
    if (typeof r?.path === "string" && Array.isArray(fields)) out[r.path.replace(/^\.\//, "")] = fields.map((f) => f.name);
  }
  return out;
}

/**
 * The health check: `cur` is this version's summaries (summariseDir), `prev`
 * the previous version's (or null when there is none: a brand-new dataset).
 * `prev` may be an array of baselines (last night and a month ago).
 * @returns {{errors: string[], warnings: string[]}}
 */
export function checkDataHealth(cur, prev, { pkg = null, minRatio } = {}) {
  const errors = [], warnings = [];
  const schemaByPath = schemaFieldsByPath(pkg);
  if (pkg?.__invalid) errors.push("datapackage.json is not valid JSON");
  const paths = Object.keys(cur);
  if (paths.length === 0) errors.push("no data files found (no datapackage.json resources and nothing under data/)");
  for (const p of paths) {
    for (const prob of cur[p].problems ?? []) if (!cur[p].missing || !prev) errors.push(`${p}: ${prob}`);
    const { minRows } = gateConfig(pkg, p);
    if (typeof minRows === "number" && typeof cur[p].rows === "number" && cur[p].rows < minRows) errors.push(`${p}: ${cur[p].rows} rows, below the dataset's minimum of ${minRows} (upkeep.gate.minRows)`);
  }
  const cfg = (p) => { const g = gateConfig(pkg, p); return { minRatio: minRatio ?? (typeof g.minRatio === "number" ? g.minRatio : DEFAULT_MIN_RATIO), allowSchemaChange: g.allowSchemaChange === true }; };
  const baselines = prev == null ? [] : [].concat(prev);
  const seen = new Set();
  for (const base of baselines) {
    const all = new Set([...Object.keys(base), ...paths]);
    for (const p of all) {
      const c = cur[p] ?? { path: p, kind: kindOf(p), bytes: 0, rows: null, header: null, emptyCols: null, problems: ["file is missing"], missing: true };
      const r = compareFile(base[p], c, { ...cfg(p), schemaFields: schemaByPath[p] ?? null });
      for (const e of r.errors) if (!seen.has(e)) { seen.add(e); errors.push(e); }
      for (const w of r.warnings) if (!seen.has(w)) { seen.add(w); warnings.push(w); }
    }
  }
  return { errors, warnings };
}

/** One line per file for a human or a job log. */
export function formatHealthTable(cur, prev = null) {
  const lines = ["file | before | after | verdict", "---|---|---|---"];
  for (const p of Object.keys(cur).sort()) {
    const c = cur[p], b = prev?.[p];
    const n = (s) => (s == null ? "-" : s.missing ? "missing" : s.rows != null ? `${s.rows} ${s.kind === "json" ? "el" : "rows"}` : `${s.bytes} B`);
    lines.push(`${p} | ${n(b)} | ${n(c)} | ${c.problems?.length ? "✗ " + c.problems[0] : "ok"}`);
  }
  return lines.join("\n");
}
