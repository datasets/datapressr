#!/usr/bin/env node
/**
 * fault-checks: checks made from the faults an independent check found in live
 * Core datasets on 26 December 2026 (Factory docs/reports/2026-12-27-what-goes-wrong.md).
 *
 *   node scripts/fault-checks.mjs <dir> [--links] [--json]
 *
 * Each check has an id, reads one dataset folder and returns plain messages.
 * They add to dataset-check.mjs and repeat nothing it already says (no licence,
 * no source link, a file named like the dataset).
 * Tried and dropped, because they fired mostly where the checker found no fault:
 * dates and years typed into charts, exact figures in descriptions, a
 * public-domain label against the README or a publisher's known terms, repeated
 * column descriptions, odd values in a year column.
 * A check is kept only if, on that night's datasets, it caught known faults and
 * raised few false alarms on datasets found clean; the counts are in the report.
 * Everything is offline except `--links`, which opens each link once.
 * Dependency-free.
 */
import { existsSync, readFileSync, readdirSync, openSync, readSync, closeSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const MAX_BYTES = 3_000_000;
export const MAX_ROWS = 30_000;
export const USER_AGENT = "DataHub (datahub.io)";

/** Small CSV reader: quoted cells, doubled quotes, CRLF. A bare \r inside a cell is kept. */
export function parseCsv(text, maxRows = MAX_ROWS) {
  const rows = [];
  let row = [], cell = "", quoted = false, i = 0;
  const n = text.length;
  while (i < n && rows.length < maxRows) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      cell += c; i++; continue;
    }
    if (c === '"' && cell === "") { quoted = true; i++; continue; }
    if (c === ",") { row.push(cell); cell = ""; i++; continue; }
    if (c === "\n" || (c === "\r" && text[i + 1] === "\n")) {
      row.push(cell); rows.push(row); row = []; cell = "";
      i += c === "\n" ? 1 : 2; continue;
    }
    cell += c; i++;
  }
  if (rows.length < maxRows && (cell !== "" || row.length)) { row.push(cell); rows.push(row); }
  return rows;
}

function readHead(path, max = MAX_BYTES) {
  const size = statSync(path).size;
  const fd = openSync(path, "r");
  try {
    const buf = Buffer.alloc(Math.min(size, max));
    readSync(fd, buf, 0, buf.length, 0);
    let text = buf.toString("utf8");
    // A cut file ends mid-row: drop the last, partial line.
    if (size > max) text = text.slice(0, text.lastIndexOf("\n") + 1);
    return { text, cut: size > max };
  } finally { closeSync(fd); }
}

/** Read what the checks need from a dataset folder. */
export function loadDataset(dir) {
  const pkgPath = join(dir, "datapackage.json");
  let pkg = null;
  try { pkg = JSON.parse(readFileSync(pkgPath, "utf8")); } catch { /* yaml or missing: metadata checks are skipped */ }
  const readme = existsSync(join(dir, "README.md")) ? readFileSync(join(dir, "README.md"), "utf8") : "";
  const tables = [];
  for (const r of (Array.isArray(pkg?.resources) ? pkg.resources : []).slice(0, 8)) {
    const p = r?.path;
    if (typeof p !== "string" || /^https?:/.test(p) || !/\.csv$/i.test(p) || !existsSync(join(dir, p))) continue;
    const { text, cut } = readHead(join(dir, p));
    const rows = parseCsv(text);
    if (rows.length) tables.push({ path: p, resource: r, header: rows[0], rows: rows.slice(1), cut: cut || rows.length >= MAX_ROWS });
  }
  const workflows = [];
  const wfDir = join(dir, ".github", "workflows");
  if (existsSync(wfDir)) for (const f of readdirSync(wfDir)) if (/\.ya?ml$/.test(f)) workflows.push({ file: f, text: readFileSync(join(wfDir, f), "utf8") });
  const scheduled = workflows.filter((w) => /^\s*schedule:/m.test(w.text) && /cron:/.test(w.text) && !/keepalive|keep-alive/i.test(w.file + w.text.slice(0, 200)));
  return { dir, pkg, readme, tables, workflows, scheduled, rootFiles: existsSync(dir) ? readdirSync(dir) : [] };
}

const sample = (list, n = 3) => list.slice(0, n).map((s) => JSON.stringify(s.length > 60 ? s.slice(0, 57) + "..." : s)).join(", ");
const isNum = (s) => /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(s);

// ---- values ---------------------------------------------------------------

// UTF-8 read as Latin-1 (GuipÃºzcoa, DÃ¶bling, â€™), the replacement character, HTML codes.
const GARBLED = /Ã[\u0080-\u00bf©±³¡¶¼¤¨«¯´§¢ª]|â€[\u0090-\u00bf™œ“”˜]?|Â[ °£©·»«]|\ufffd|&(?:amp|quot|nbsp|lt|gt|#\d{2,4});/;
// Escapes left by a scraper or a dump: Xi\'AN, \" , \N, \u00e9.
const ESCAPED = /\\(?:['"N]|\\|u[0-9a-fA-F]{4})/;

export function garbledText({ tables }) {
  const out = [];
  for (const t of tables) {
    const bad = [], esc = [], cr = [];
    for (const row of t.rows) for (const c of row) {
      if (c.length < 2 || isNum(c)) continue;
      if (GARBLED.test(c)) bad.push(c);
      else if (ESCAPED.test(c)) esc.push(c);
      if (/[\r\t]$|^\s*\\(?=[A-Z])/.test(c)) cr.push(c);
    }
    if (bad.length) out.push(`${t.path}: ${bad.length} values with broken accents or HTML codes, e.g. ${sample(bad)}`);
    if (esc.length) out.push(`${t.path}: ${esc.length} values with stray backslashes, e.g. ${sample(esc)}`);
    if (cr.length) out.push(`${t.path}: ${cr.length} values with a stray carriage return, tab or leading backslash, e.g. ${sample(cr)}`);
  }
  return out;
}

/** Wikipedia footnote marks kept in names: "Miami-Dade County, Florida[3]". */
export function footnoteMarks({ tables }) {
  const out = [];
  for (const t of tables) {
    const hit = [];
    for (const row of t.rows) for (const c of row) if (/[A-Za-z)]\[(\d{1,2}|[a-z]|note \d+)\]$/.test(c)) hit.push(c);
    if (hit.length) out.push(`${t.path}: ${hit.length} values end in a footnote mark, e.g. ${sample(hit)}`);
  }
  return out;
}

/** Rows with nothing in them, and a last row that is not data (a time stamp, a note). */
export function emptyRows({ tables }) {
  const out = [];
  for (const t of tables) {
    if (t.header.length < 2 || t.rows.length < 3) continue;
    const blank = t.rows.filter((r) => r.every((c) => c.trim() === "")).length;
    if (blank) out.push(`${t.path}: ${blank} rows with every cell empty`);
    if (t.cut) continue;
    const filled = (r) => r.filter((c) => c.trim() !== "").length;
    const last = t.rows[t.rows.length - 1];
    const typical = [...t.rows.slice(0, -1).map(filled)].sort((a, b) => a - b)[Math.floor((t.rows.length - 1) / 2)];
    if (typical >= 3 && filled(last) === 1 && last[0].trim() !== "" && /[A-Za-z].*[ :]/.test(last[0]) && t.rows.slice(0, -1).filter((r) => filled(r) === 1).length <= 1) {
      out.push(`${t.path}: the last row holds one cell, ${sample([last[0]])}, where other rows hold ${typical}: a note or time stamp from the source, not data`);
    }
  }
  return out;
}

/** Whole-number columns where almost no value ends in 0: the final zeros were lost in formatting. */
export function lostZeros({ tables }) {
  const out = [];
  for (const t of tables) {
    if (t.rows.length < 300) continue;
    t.header.forEach((h, i) => {
      if (/(^|_|\b)(id|code|codes|fips|zip|postcode|year|isbn|number|no)(_|\b|$)/i.test(h)) return;
      const w = t.rows.map((r) => r[i] ?? "").filter((x) => /^[1-9]\d{2,}$/.test(x));
      if (w.length < 300 || new Set(w).size < 150) return;
      const share = w.filter((x) => x.endsWith("0")).length / w.length;
      if (share < 0.03) out.push(`${t.path}: column ${h} has ${w.length} whole numbers and ${Math.round(share * 1000) / 10}% end in 0 (about 10% would): were final zeros stripped?`);
    });
  }
  return out;
}

/** A measure where every real value is well away from zero, yet some cells are exactly 0: missing written as 0. */
export function zerosForMissing({ tables }) {
  const out = [];
  for (const t of tables) {
    if (t.rows.length < 30) continue;
    t.header.forEach((h, i) => {
      if (/(^|_|\b)(id|code|flag|rank|year|month|day|lat|lon|count|number|n|change|diff|growth|net|balance)(_|\b|$)/i.test(h)) return;
      const v = t.rows.map((r) => r[i] ?? "").filter(isNum).map(Number);
      if (v.length < 30 || v.length < t.rows.length * 0.5) return;
      const zeros = v.filter((x) => x === 0).length;
      if (!zeros || zeros > v.length * 0.4) return;
      const rest = v.filter((x) => x !== 0);
      if (rest.some((x) => x < 0)) return;
      const min = Math.min(...rest);
      const sorted = [...rest].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      // Real values never come near zero: the smallest is at least 5 and at least a fifth of the median.
      if (min >= 5 && min >= median / 5) out.push(`${t.path}: column ${h} has ${zeros} cells of exactly 0 where every other value is ${min} or more: if these mean "no figure", leave them empty`);
    });
  }
  return out;
}

/** The first line is data, not column names; or the file is not a table. */
export function notATable({ tables }) {
  const out = [];
  for (const t of tables) {
    const named = t.header.filter((h) => h.trim() !== "");
    const numbers = named.filter(isNum);
    if (named.length >= 3 && numbers.length >= named.length * 0.6 && !numbers.every((h) => /^(1[5-9]|20)\d\d$/.test(h))) out.push(`${t.path}: the first line looks like data, not column names: ${sample(t.header.slice(0, 5), 5)}`);
    if (t.header.length > 1000) out.push(`${t.path}: ${t.header.length} columns in the first line: check it reads as a table`);
    const ragged = t.rows.filter((r) => r.length !== t.header.length && !(r.length === 1 && r[0] === "")).length;
    if (t.rows.length >= 5 && ragged > t.rows.length * 0.2) out.push(`${t.path}: ${ragged} of ${t.rows.length} rows have a different number of cells from the first line`);
  }
  return out;
}

// ---- metadata -------------------------------------------------------------

/** A second datapackage file in the root: DataHub may read it and show the page as an article with no table. */
export function secondDatapackage({ rootFiles }) {
  const extra = rootFiles.filter((f) => /^datapackage/i.test(f) && !["datapackage.json", "datapackage.yml", "datapackage.yaml"].includes(f));
  return extra.length ? [`${extra.join(", ")} sits beside datapackage.json: DataHub may read it instead and show the page as an article with no table`] : [];
}

// ---- text against the files and the job -----------------------------------

const toInt = (s) => Number(s.replace(/[,\u202f\u00a0 ]/g, ""));

/** "13,476 rows" in the README when no file has that many rows. */
export function readmeRowCounts({ readme, tables, scheduled }) {
  const counts = new Set();
  for (const t of tables) if (!t.cut) { counts.add(t.rows.length); counts.add(t.rows.length + 1); }
  if (!counts.size || tables.some((t) => t.cut)) return [];
  const out = [];
  for (const m of readme.matchAll(/(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d{3,7})\s+(?:data\s+)?rows\b/g)) {
    const n = toInt(m[1]);
    if (n < 100 || counts.has(n) || n % 100 === 0) continue;
    // A count given with its date ("1,102 rows on 28 November 2026") is true as written.
    const around = readme.slice(Math.max(0, m.index - 90), m.index + m[0].length + 90);
    if (/\b20\d\d\b|first edition|at the time|when (built|published)/i.test(around)) continue;
    // A sum of files, or a count for a subset, is common: only flag a near miss, which is a stale count.
    const near = [...counts].some((c) => Math.abs(c - n) <= Math.max(15, c * 0.01));
    if (near) out.push(`README says "${m[0]}" but the files have ${[...new Set(tables.map((t) => t.rows.length))].join(", ")} rows${scheduled.length ? ": the refresh job changes this, so round it or leave it out" : ""}`);
  }
  return [...new Set(out)];
}

/** The README promises a review step the job does not have. */
export function upkeepText({ readme, workflows }) {
  const promise = readme.match(/[^.\n]*(review branch|waits? for (a )?review|awaits? review|never (commits|pushes|writes) (straight |directly )?to (the )?main|opens? a pull request|for review before)[^.\n]*/i);
  if (!promise) return [];
  const pushes = workflows.filter((w) => /git push/.test(w.text) && !/checkout -b|gh pr create|create-pull-request|git push[^\n]*(HEAD:|origin )(?!main|master|HEAD\b)[\w/-]*review/i.test(w.text));
  return pushes.length ? [`README says ${JSON.stringify(promise[0].trim().slice(0, 140))}, but ${pushes.map((w) => w.file).join(", ")} pushes straight to the main branch: say what the job does`] : [];
}

// ---- links (network) ------------------------------------------------------

/** Links a reader would click: README links outside code, and the source, licence and homepage links. */
export function collectLinks({ pkg, readme }) {
  const links = new Set();
  // Addresses in code are for scripts (an API root often answers "not found"), so leave them out.
  const prose = readme.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ");
  // [text](url), allowing one pair of brackets inside the address.
  for (const m of prose.matchAll(/\]\(\s*<?(https?:\/\/(?:[^\s()<>]|\([^\s()]*\))+)>?/g)) links.add(m[1]);
  for (const m of prose.matchAll(/(?<![(<\w])https?:\/\/(?:[^\s()<>"'\]]|\([^\s()]*\))+/g)) links.add(m[0].replace(/[.,;:*]+$/, ""));
  for (const m of prose.matchAll(/href=["'](https?:\/\/[^"']+)["']/g)) links.add(m[1]);
  const walk = (o) => {
    if (typeof o === "string") { if (/^https?:\/\//.test(o)) links.add(o); }
    else if (o && typeof o === "object") for (const v of Object.values(o)) walk(v);
  };
  walk({ homepage: pkg?.homepage, sources: pkg?.sources, licenses: pkg?.licenses });
  // An API root or a bare download folder is not a page.
  return [...links].filter((u) => !/localhost|example\.(org|com|net)|\{|\$|%7B/.test(u) && !/\/(api|rest|v\d+|submissions|sdmx)(\/[^/]*)?\/?$/i.test(u) && !/\/api\/.*\/$/i.test(u) && !/badge(-icon)?\.svg/i.test(u));
}

/**
 * Open a link. dead: the site says it is gone. unknown: refused, slow or blocked (not counted).
 * A link that redirects to a general page counts as fine, so moved pages are missed.
 */
export async function linkStatus(url, { fetchImpl = fetch, timeout = 20000, retry = true } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    let res = await fetchImpl(url, { method: "GET", redirect: "follow", signal: ctl.signal, headers: { "User-Agent": USER_AGENT, Accept: "*/*" } });
    try { await res.body?.cancel(); } catch { /* ignore */ }
    if (res.status === 404 || res.status === 410) return "dead";
    return res.ok ? "ok" : "unknown";
  } catch (e) {
    const code = e?.cause?.code ?? "";
    // A name that does not resolve is asked twice, so one network blip is not a dead link.
    if (code === "ENOTFOUND" && retry) return linkStatus(url, { fetchImpl, timeout, retry: false });
    return code === "ENOTFOUND" ? "dead" : "unknown";
  } finally { clearTimeout(timer); }
}

export async function deadLinks(ds, opts = {}) {
  const links = collectLinks(ds).slice(0, 40);
  const out = [];
  let i = 0;
  const worker = async () => { while (i < links.length) { const u = links[i++]; if ((await linkStatus(u, opts)) === "dead") out.push(u); } };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out.length ? [`${out.length} dead link${out.length > 1 ? "s" : ""} (page not found): ${out.slice(0, 6).join(" , ")}`] : [];
}

// ---- runner ---------------------------------------------------------------

/** The checks, in the order they print. */
export const CHECKS = {
  "garbled-text": garbledText,
  "footnote-marks": footnoteMarks,
  "empty-rows": emptyRows,
  "lost-zeros": lostZeros,
  "zeros-for-missing": zerosForMissing,
  "not-a-table": notATable,
  "second-datapackage": secondDatapackage,
  "readme-row-counts": readmeRowCounts,
  "upkeep-text": upkeepText,
};

/** Run the offline checks. Returns [{id, message}]. */
export function faultChecks(dir, { only = Object.keys(CHECKS) } = {}) {
  const ds = loadDataset(dir);
  const out = [];
  for (const id of only) {
    let messages = [];
    try { messages = CHECKS[id](ds); } catch (e) { messages = [`check failed to run: ${e.message}`]; }
    for (const message of messages) out.push({ id, message });
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith("--"));
  if (!dir) { console.error("usage: fault-checks.mjs <dir> [--links] [--json]"); process.exit(2); }
  const found = faultChecks(dir);
  if (args.includes("--links")) for (const message of await deadLinks(loadDataset(dir))) found.push({ id: "dead-links", message });
  if (args.includes("--json")) console.log(JSON.stringify(found));
  else if (!found.length) console.log("fault-checks: nothing found");
  else for (const f of found) console.log(`${f.id}: ${f.message}`);
  process.exit(found.length ? 1 : 0);
}
