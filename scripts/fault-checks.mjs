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
 * column descriptions, odd values in a year column. Also dropped after running
 * over every Core repo: exact zeros in a measure that never comes near zero
 * (ten repos flagged; six held real zeros, such as a tax rate of 0).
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
export function parseCsv(text, maxRows = MAX_ROWS, delimiter = ",") {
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
    if (c === delimiter) { row.push(cell); cell = ""; i++; continue; }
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
    // A declared delimiter, or a first line that has semicolons and no comma.
    const first = text.slice(0, text.search(/[\r\n]|$/));
    const d = r.dialect?.delimiter ?? r.dialect?.csv?.delimiter ?? (!first.includes(",") && first.split(";").length > 2 ? ";" : ",");
    // Old Mac files end a line with \r alone, sometimes with one \n at the very end.
    const lines = /\n[^]/.test(text) ? text : text.replace(/\r\n?/g, "\n");
    const rows = parseCsv(lines, MAX_ROWS, typeof d === "string" && d.length === 1 ? d : ",");
    if (rows.length) rows[0] = rows[0].map((h) => h.replace(/^\ufeff/, ""));
    if (rows.length) tables.push({ path: p, resource: r, header: rows[0], rows: rows.slice(1), cut: cut || rows.length >= MAX_ROWS });
  }
  const workflows = [];
  const wfDir = join(dir, ".github", "workflows");
  if (existsSync(wfDir)) for (const f of readdirSync(wfDir)) if (/\.ya?ml$/.test(f)) workflows.push({ file: f, text: readFileSync(join(wfDir, f), "utf8") });
  // The scripts a job runs (not data, archives or copies of our own checkers).
  const scripts = [];
  const look = (rel, depth) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (depth < 3 && !/^(\.|node_modules$|data$|archive$|tests?$|checker$)/.test(e.name)) look(p, depth + 1); }
      else if (e.isFile() && /\.(py|m?js|ts|sh|R|rb)$/.test(e.name) && !/^(dataset-check|data-health|data-gate|fault-checks|validate-datapackage)\.mjs$|(^|[._-])test[._-]/.test(e.name) && statSync(join(dir, p)).size < 400_000) scripts.push({ file: p, text: readFileSync(join(dir, p), "utf8") });
    }
  };
  if (existsSync(dir)) look("", 0);
  const scheduled = workflows.filter((w) => /^\s*schedule:/m.test(w.text) && /cron:/.test(w.text) && !/keepalive|keep-alive/i.test(w.file + w.text.slice(0, 200)));
  return { dir, pkg, readme, tables, workflows, scheduled, scripts, living: pkg?.upkeep?.mode === "living" || (!pkg?.upkeep && scheduled.length > 0), rootFiles: existsSync(dir) ? readdirSync(dir) : [] };
}

const sample = (list, n = 3) => list.slice(0, n).map((s) => JSON.stringify(s.length > 60 ? s.slice(0, 57) + "..." : s)).join(", ");
const isNum = (s) => /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(s);

// ---- values ---------------------------------------------------------------

// UTF-8 read as Latin-1 (GuipÃºzcoa, DÃ¶bling, â€™), the replacement character, HTML codes.
const GARBLED = /Ã[\u0080-\u00bf©±³¡¶¼¤¨«¯´§¢ª]|â€[\u0090-\u00bf™œ“”˜]?|Â[ °£©·»«]|\ufffd|&(?:amp|quot|nbsp|lt|gt|#\d{2,4});/;
// Escapes left by a scraper or a dump: Xi\'AN, \" , \N, \u00e9.
// A backslash before a state code in a company name (\NY, \NC\) is how the US companies register writes it.
const ESCAPED = /\\(?:['"]|N(?![A-Za-z])|\\|u[0-9a-fA-F]{4})/;

// The page says the source's own file has them, so a reader has been told.
const OWNED_UP = /garbled|replacement character|stray (character|backslash)|backslash|question mark|broken accent|HTML code/i;

export function garbledText({ tables, readme }) {
  if (OWNED_UP.test(readme)) return [];
  const out = [];
  for (const t of tables) {
    const bad = [], esc = [], cr = [];
    for (const row of t.rows) for (const c of row) {
      if (c.length < 2 || isNum(c)) continue;
      if (GARBLED.test(c)) bad.push(c);
      else if (ESCAPED.test(c)) esc.push(c);
      if (/[\r\t]$|^\s*\\(?=[A-Z])/.test(c)) cr.push(c);
    }
    if (bad.length) out.push({ key: `garbled ${t.path}`, count: bad.length, blockAt: 10, message: `${t.path}: ${bad.length} values with broken accents or HTML codes, e.g. ${sample(bad)}` });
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
    if (blank) out.push({ key: `blank ${t.path}`, count: blank, blockAt: 1, message: `${t.path}: ${blank} row${blank > 1 ? "s" : ""} with every cell empty` });
    if (t.cut) continue;
    const filled = (r) => r.filter((c) => c.trim() !== "").length;
    const last = t.rows[t.rows.length - 1];
    const typical = [...t.rows.slice(0, -1).map(filled)].sort((a, b) => a - b)[Math.floor((t.rows.length - 1) / 2)];
    if (typical >= 3 && filled(last) === 1 && last[0].trim() !== "" && /[A-Za-z].*[ :]/.test(last[0]) && t.rows.slice(0, -1).filter((r) => filled(r) === 1).length <= 1) {
      out.push({ key: `footer ${t.path}`, count: 1, blockAt: 1, message: `${t.path}: the last row holds one cell, ${sample([last[0]])}, where other rows hold ${typical}: a note or time stamp from the source, not data` });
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

/** The first line is data, not column names; or the file is not a table. */
export function notATable({ tables }) {
  const out = [];
  for (const t of tables) {
    const named = t.header.filter((h) => h.trim() !== "");
    const numbers = named.filter(isNum);
    if (named.length >= 3 && numbers.length >= named.length * 0.6 && !numbers.every((h) => /^(1[5-9]|20)\d\d$/.test(h))) out.push(`${t.path}: the first line looks like data, not column names: ${sample(t.header.slice(0, 5), 5)}`);
    if (t.header.length > 1000 && !t.rows.some((r) => r.length === t.header.length)) out.push(`${t.path}: ${t.header.length} columns in the first line: check it reads as a table`);
    const ragged = t.rows.filter((r) => r.length !== t.header.length && !(r.length === 1 && r[0] === "")).length;
    if (t.rows.length >= 5 && ragged > t.rows.length * 0.2) out.push(`${t.path}: ${ragged} of ${t.rows.length} rows have a different number of cells from the first line`);
  }
  return out;
}

// ---- added January 2027 (datapressr-uve) ------------------------------------

const column = (t, i) => t.rows.map((r) => r[i] ?? "").filter((v) => v !== "");
const fieldOf = (t, h) => (Array.isArray(t.resource?.schema?.fields) ? t.resource.schema.fields : []).find((f) => f?.name === h) ?? {};
const YEARISH = /(^|_|\b)(year|date|season|month|quarter)(_|\b|$)/i;
// Codes whose length is fixed by the standard they come from.
const FIXED_CODE = /(^|[_\s])(fips|geoid|zip|zipcode|postcode|sic|naics|isic|nace|cusip|ean|gtin|hs\d?|cip|soc)([_\s]?(code|id))?([_\s]|\d|$)/i;

/** Codes that lost a leading zero (1110 for 01110), or were written as decimals (1.0). */
export function lostLeadingZeros({ tables }) {
  const out = [];
  for (const t of tables) t.header.forEach((h, i) => {
    if (!/code|fips|geoid|zip|sic|naics|isic|nace|cusip/i.test(h)) return;
    const v = column(t, i);
    if (v.length >= 10 && v.every((x) => /^\d+\.0$/.test(x))) { out.push(`${t.path}: column ${h}: every code is written as a decimal, e.g. ${sample(v, 2)}`); return; }
    if (!FIXED_CODE.test(h) || !v.every((x) => /^\d+$/.test(x)) || v.some((x) => x.startsWith("0"))) return;
    const codes = [...new Set(v)], long = Math.max(...codes.map((c) => c.length));
    if (codes.length < 20 || long < 4 || codes.some((c) => c.length < long - 1)) return;
    const short = codes.filter((c) => c.length === long - 1);
    // In a nested list the shorter code is the parent of longer ones (111 above 1111).
    const parents = new Set(codes.filter((c) => c.length === long).map((c) => c.slice(0, -1)));
    if (!short.length || short.filter((c) => parents.has(c)).length > short.length / 2) return;
    out.push(`${t.path}: column ${h}: ${short.length} of ${codes.length} codes have ${long - 1} digits where the rest have ${long}, e.g. ${sample(short)}: a leading zero was lost, so they match nothing`);
  });
  return out;
}

/** Company names cut down to a letter: "T-Rex" split at the hyphen became "T". */
export function cutNames({ tables }) {
  const out = [];
  for (const t of tables) t.header.forEach((h, i) => {
    if (!/(company|firm|issuer|security|fund|organi[sz]ation)[_ ]?name/i.test(h) || t.rows.length < 50) return;
    const one = column(t, i).filter((v) => v.trim().length === 1);
    if (one.length >= 3) out.push(`${t.path}: column ${h}: ${one.length} names of one letter (${sample(one)}): were names cut at a hyphen or space?`);
  });
  return out;
}

/** A search and replace that hit the inside of words: "no" to "false" made "normal" into "falsermal". */
export function halfReplacedWords({ tables }) {
  const out = [];
  for (const t of tables) {
    if (!t.rows.some((r) => r.some((c) => c === "true" || c === "false"))) continue;
    const hit = new Set();
    for (const row of [t.header, ...t.rows]) for (const c of row) if (c.length < 60 && /[a-z]false|false[a-z]/.test(c) && !/false(hood|ly|tto|if|d\b|r\b)/.test(c) && !/^https?:|[a-z]\.[a-z]/.test(c)) hit.add(c);
    if (hit.size) out.push(`${t.path}: ${hit.size} words with "false" inside them, e.g. ${sample([...hit])}: a text replacement hit parts of words`);
  }
  return out;
}

/** Letters lost to question marks: "B?timent". Silent when the README says so. */
export function lostLetters({ tables, readme }) {
  if (OWNED_UP.test(readme)) return [];
  const out = [];
  for (const t of tables) {
    const hit = [];
    for (const row of t.rows) for (const c of row) if (c.length < 200 && /\p{L}\?\p{Ll}/u.test(c) && !/:\/\/|www\.|=/.test(c)) hit.push(c);
    if (hit.length >= 3) out.push(`${t.path}: ${hit.length} values with a question mark inside a word, e.g. ${sample(hit)}: letters were lost in an encoding step`);
  }
  return out;
}

/** One row per date, nearly all in order, and a few that are not. */
export function datesOutOfOrder({ tables }) {
  const out = [];
  for (const t of tables) {
    const i = t.header.findIndex((h) => /^(date|month|year|week|quarter|day|period)$/i.test(h.trim()));
    if (i < 0 || t.rows.length < 20) continue;
    const d = t.rows.map((r) => r[i] ?? "");
    if (!d.every((x) => /^\d{4}(-\d\d){0,2}$/.test(x)) || new Set(d).size !== d.length) continue;
    const down = d[0] > d.at(-1);
    const wrong = d.slice(1).map((x, k) => [d[k], x]).filter(([a, b]) => (down ? b > a : b < a));
    if (wrong.length && wrong.length <= Math.max(3, d.length * 0.1)) out.push(`${t.path}: ${t.header[i]} is out of order in ${wrong.length} place${wrong.length > 1 ? "s" : ""}: ${wrong[0][1]} comes after ${wrong[0][0]}, so a line chart doubles back`);
  }
  return out;
}

/** A year column that repeats another column's number: the wrong column was read. */
export function yearIsAnotherColumn({ tables }) {
  const out = [];
  for (const t of tables) {
    const y = t.header.findIndex((h) => /^year$/i.test(h.trim()));
    if (y < 0) continue;
    t.header.forEach((h, j) => {
      if (j === y || YEARISH.test(h)) return;
      const other = column(t, j).filter(isNum);
      // The other column must be a measure in its own right, with most values nothing like a year.
      if (other.length < 20 || other.filter((v) => +v < 1500 || +v > 2100).length < other.length * 0.5) return;
      const both = t.rows.filter((r) => isNum(r[y] ?? "") && isNum(r[j] ?? ""));
      if (both.length >= 10 && both.every((r) => Number(r[y]) === Number(r[j]))) out.push(`${t.path}: ${t.header[y]} equals ${h} in all ${both.length} rows that have a year: the wrong column was read`);
    });
  }
  return out;
}

/** The declared primary key repeats, or is empty. */
export function repeatedKey({ tables }) {
  const out = [];
  for (const t of tables) {
    const key = [].concat(t.resource?.schema?.primaryKey ?? []), at = key.map((k) => t.header.indexOf(k));
    if (!key.length || at.includes(-1)) continue;
    const seen = new Set(); let twice = 0, empty = 0;
    const missing = new Set(Array.isArray(t.resource.schema.missingValues) ? t.resource.schema.missingValues : [""]);
    for (const r of t.rows) {
      const cells = at.map((i) => r[i] ?? "");
      if (cells.some((c) => missing.has(c))) { empty++; continue; }
      const k = cells.join("\u0000");
      if (seen.has(k)) twice++; else seen.add(k);
    }
    if (twice) out.push(`${t.path}: ${twice} row${twice > 1 ? "s repeat" : " repeats"} the key ${key.join(", ")}`);
    if (empty) out.push(`${t.path}: ${empty} row${empty > 1 ? "s have" : " has"} no value in ${empty > 1 ? "their" : "its"} key (${key.join(", ")})`);
  }
  return out;
}

/** Budget balances beyond 250% of GDP. One or two can be real (Equatorial Guinea, -558% in 1992); five mean the column is not a share. */
export function impossibleShare({ tables }) {
  const out = [];
  for (const t of tables) t.header.forEach((h, i) => {
    const about = `${h} ${fieldOf(t, h).title ?? ""} ${fieldOf(t, h).description ?? ""}`.replace(/_/g, " ");
    if (!/(%|per ?cent|pct|share) of gdp/i.test(about) || !/surplus|deficit|balance/i.test(about)) return;
    const bad = column(t, i).filter((v) => isNum(v) && Math.abs(+v) > 250);
    if (bad.length >= 5) out.push(`${t.path}: column ${h} is a balance as a share of GDP, but ${bad.length} values are beyond 250%, e.g. ${sample(bad)}`);
  });
  return out;
}

/** An anomaly series should average about zero over the period it is measured against. */
export function baselineNotZero({ tables }) {
  const out = [];
  for (const t of tables) {
    const y = t.header.findIndex((h) => /^(year|date|month)$/i.test(h.trim()));
    if (y < 0) continue;
    t.header.forEach((h, i) => {
      const about = `${h} ${fieldOf(t, h).description ?? ""}`;
      if (!/anomal/i.test(about)) return;
      const m = about.replace(/_/g, " ").match(/\b(1[89]\d\d|20\d\d)\s*(?:-|–|to|and| )\s*((?:1[89]|20)\d\d)\b(?=\s*(?:\)|average|mean|baseline|normal|base|$|[.,;]))/i);
      if (!m || +m[2] - +m[1] < 15) return;
      const all = t.rows.filter((r) => isNum(r[i] ?? "") && /^\d{4}/.test(r[y] ?? ""));
      const base = all.filter((r) => r[y].slice(0, 4) >= m[1] && r[y].slice(0, 4) <= m[2]);
      if (new Set(base.map((r) => r[y].slice(0, 4))).size < (+m[2] - +m[1] + 1) * 0.9) return;
      const mean = base.reduce((a, r) => a + +r[i], 0) / base.length;
      const spread = Math.max(...all.map((r) => +r[i])) - Math.min(...all.map((r) => +r[i]));
      if (Math.abs(mean) > spread * 0.1) out.push(`${t.path}: ${h} averages ${Math.round(mean * 100) / 100} over ${m[1]}-${m[2]}, the period it is measured against, where it should be about 0: are the years or the baseline wrong?`);
    });
  }
  return out;
}

// ---- metadata -------------------------------------------------------------

/** Licence and source entries the page cannot read, so it shows none. */
export function licenceEntry({ pkg }) {
  if (!pkg) return [];
  const out = [];
  const wrong = ["licences", "license", "licence"].filter((k) => k in pkg);
  if (wrong.length) out.push(`datapackage.json has \`${wrong.join("`, `")}\`; the page reads only \`licenses\`, a list`);
  for (const l of Array.isArray(pkg.licenses) ? pkg.licenses : []) if (!l?.name) out.push(`a licence entry has no \`name\` (${JSON.stringify(l).slice(0, 80)}): write name, title and path`);
  for (const x of Array.isArray(pkg.sources) ? pkg.sources : []) if (!x?.path) out.push(`source ${JSON.stringify(x?.title ?? x?.name ?? "")} has no \`path\`, so the page has no link to it`);
  return out;
}

export function noChart({ pkg, tables }) {
  return pkg && tables.length && !(Array.isArray(pkg.views) && pkg.views.length) ? ["no chart: `views` is missing or empty, so the page is a table only"] : [];
}

/**
 * A chart in a dataset that updates itself, with this year or next (or last) typed in
 * as its end: new figures never show. Fine when the title names the year.
 */
export function chartStops({ pkg, living }, { now = new Date() } = {}) {
  if (!living) return [];
  const out = [], recent = now.getUTCFullYear() - 1;
  for (const v of Array.isArray(pkg?.views) ? pkg.views : []) {
    const title = `${v?.title ?? ""} ${typeof v?.spec?.title === "string" ? v.spec.title : JSON.stringify(v?.spec?.title ?? "")}`;
    const dated = (title.match(/\b20\d\d\b/g) ?? []).some((y) => +y >= recent);
    const found = new Set();
    const note = (year, text) => { if (!dated && +year >= recent && +year <= recent + 2) found.add(text); };
    const visit = (o, k) => {
      if (Array.isArray(o)) return o.forEach((x, i) => {
        // A filter that feeds an average over a period the caption states is a dated figure, not a line cut short.
        const then = k === "transform" && typeof x?.filter === "string" ? o.slice(i + 1).flatMap((y) => y?.joinaggregate ?? y?.aggregate ?? []) : [];
        const years = then.some((y) => /^(mean|average|sum|median)$/.test(y?.op)) ? x.filter.match(/\b20\d\d\b/g) ?? [] : [];
        if (!(years.length && years.every((y) => +y < recent || String(v?.description ?? "").includes(y)))) visit(x, k);
      });
      if (o && typeof o === "object") return Object.entries(o).forEach(([a, b]) => visit(b, a));
      if (k === "domainMax") { const m = String(o).match(/^(20\d\d)/); if (m) note(m[1], `domainMax ${o}`); }
      if ((k === "filter" || k === "calculate" || k === "test") && typeof o === "string") {
        for (const m of o.matchAll(/[\w.()[\]]+\s*<=?\s*'?(20\d\d)(?:-\d\d){0,2}'?(?![\d.])/g)) note(m[1], m[0]);
      }
      if ((k === "lte" || k === "lt") && /^20\d\d/.test(String(o))) note(String(o).slice(0, 4), `${k} ${o}`);
    };
    visit(v?.spec, "");
    if (found.size) out.push(`chart ${JSON.stringify(v.title ?? v.name ?? "")} stops at a typed-in date (${[...found].slice(0, 2).join("; ")}): figures after it will not show. Work out the latest date in the chart, or name the year in its title`);
  }
  return out;
}

// ---- the refresh job ------------------------------------------------------

/** Faults in the scripts a scheduled job runs that leave it green with wrong or old data. */
export function jobScript({ scripts, scheduled }) {
  const out = [];
  for (const { file, text } of scripts) {
    // Most of these matter only where a job runs unwatched; a lost first page matters in any build.
    if (/^\s*(let |var )?page\s*=\s*1\b/m.test(text) && /page\s*\+=\s*1|page\+\+/.test(text) && !/total(?!ly)|count(?!r)|last_?page|num_?pages|has_?(more|next)|next_?(page|url|link)/i.test(text)) out.push(`${file} starts at page 1 and never compares what it got with a total: a source that counts pages from 0 loses its first page`);
    if (!scheduled.length) continue;
    const lines = text.split("\n");
    lines.forEach((l, i) => {
      if (!/keeping (the )?(existing|previous|old|last|current) |using existing (data|file|dataset)/i.test(l) || /raise|throw|exit|^\s*(#|\/\/|\*)/i.test(l)) return;
      // Only when the job then gives up as if all were well.
      if (/^\s*(return|sys\.exit\(0?\)|process\.exit\(0?\)|exit 0)\s*;?\s*$/m.test(lines.slice(i + 1, i + 4).join("\n"))) out.push(`${file}: "${l.trim().replace(/^["']|["'],?$/g, "").slice(0, 120)}" and then ends green: finding nothing must fail the job, or the data goes stale unseen`);
    });
    if (/Mozilla\/5\.0(?! \(compatible)/.test(text)) out.push(`${file} poses as a web browser: send our own name ("${USER_AGENT}"), and if the source refuses it, say so rather than hide`);
    if (/verify\s*=\s*False|TLS_REJECT_UNAUTHORIZED|_create_unverified_context|CERT_NONE|rejectUnauthorized:\s*false|curl[^\n]* (-k|--insecure)\b/.test(text)) out.push(`${file} turns certificate checks off, so it would accept data from anyone posing as the source`);
  }
  return [...new Set(out)];
}

const SAVES = /git push|create-pull-request|add-and-commit|auto-commit|commit-push|push-action/i;

/** A job that saves new data without the shared data gate in front of it. */
export function jobGate({ scheduled, tables, pkg }) {
  if (!tables.length && !(pkg?.resources ?? []).length) return [];
  const out = [];
  for (const w of scheduled) {
    const text = w.text.replace(/(^|\s)#.*$/gm, "$1");
    const save = text.search(SAVES), gate = text.search(/actions\/data-gate@|data-gate\.mjs/);
    if (save < 0) continue;
    if (gate < 0) out.push(`${w.file} saves new data without the data gate, so an empty or broken download would be published: add "- uses: datasets/datapressr/.github/actions/data-gate@main" before the step that commits`);
    else if (gate > save) out.push(`${w.file} runs the data gate after it has saved the data: move it before the step that commits`);
  }
  return out;
}

/** A job that misses new files, or never saves at all. */
export function jobSave({ scheduled }) {
  const out = [];
  for (const w of scheduled) {
    const text = w.text.replace(/(^|\s)#.*$/gm, "$1");
    if (!/git push|gh pr create|create-pull-request|add-and-commit|auto-commit|commit-push|push-action|gh api[^\n]*contents|dh publish|git-auto/i.test(text)) { out.push(`${w.file} runs on a schedule and never saves what it fetched: no commit or push step`); continue; }
    const ask = text.search(/git diff (?:--(?!cached|staged)\S+ )*--quiet(?! --(cached|staged))/), add = text.search(/git add /);
    if (ask < 0 || (add >= 0 && add < ask) || /status --porcelain|ls-files --others/.test(text)) continue;
    // The shared gate, run first, tells git about new files in the folders it is given.
    const gate = text.search(/actions\/data-gate@/);
    const covered = gate >= 0 && gate < ask ? (text.slice(gate).match(/^[^\n]*\n\s*with:\s*\n(?:\s+[\w-]+:[^\n]*\n)*?\s*data-dir:\s*["']?([^"'\n]+)/)?.[1] ?? "data").split(",").map((d) => d.trim().replace(/\/$/, "")) : [];
    const added = [...text.slice(ask).matchAll(/git add ([^\n&|;]+)/g)].flatMap((m) => m[1].trim().split(/\s+/)).filter((p) => /\/$/.test(p) && !/^(archive|charts|images)\b/.test(p)).map((p) => p.replace(/\/$/, ""));
    const missed = covered.length ? added.filter((p) => !covered.some((c) => p === c || p.startsWith(`${c}/`))) : added;
    if (missed.length) out.push(`${w.file} asks \`git diff --quiet\` before \`git add ${missed[0]}/\`: git diff does not see a new file, so a new season or year is never saved. Add first and ask \`git diff --cached --quiet\`${gate >= 0 ? ", or give the data gate that folder (data-dir)" : ""}`);
  }
  return out;
}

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

/** The README describes columns that no file has. */
export function readmeColumns({ readme, tables, pkg }) {
  const local = (pkg?.resources ?? []).filter((r) => typeof r?.path === "string" && /\.(csv|tsv)$/i.test(r.path));
  if (!tables.length || tables.length < local.length) return [];
  const clean = (x) => x.toLowerCase().replace(/[`*:]/g, "").replace(/[\s_-]+/g, " ").trim();
  const have = new Set(tables.flatMap((t) => [...t.header, ...(t.resource.schema?.fields ?? []).map((f) => f?.title ?? "")]).map(clean));
  const listed = [];
  for (const part of readme.split(/^#{1,4}\s+/m).slice(1)) {
    const head = part.slice(0, part.indexOf("\n"));
    const body = part.slice(head.length);
    if (/\b(fields?|columns?|data dictionary)\b/i.test(head)) {
      for (const m of body.matchAll(/^(?:\s*[-*]|\|)\s*(?:`([^`\n]{1,60})`|\*\*([^*\n]{1,60})\*\*)/gm)) listed.push(m[1] ?? m[2]);
    } else if (/^data$/i.test(head.trim())) {
      // "* Loans in Arrears - the value of ...": a column list in an older README, when nearly every bullet is one.
      const bullets = [...body.matchAll(/^\s*[-*]\s+(.+)$/gm)].map((m) => m[1]);
      const named = bullets.map((b) => b.match(/^((?:[A-Z][\w/%]*|in|of|the|and)(?: (?:[A-Z][\w/%]*|in|of|the|and)){1,6}) - \S/)?.[1]).filter(Boolean);
      if (named.length >= 4 && named.length >= bullets.length * 0.7) listed.push(...named);
    }
  }
  const names = [...new Set(listed.map((x) => x.trim()))].filter((x) => !/\.(csv|json)$|[/=(]/.test(x));
  const missing = names.filter((x) => !have.has(clean(x)));
  return missing.length >= 2 && missing.length >= names.length / 2 ? [`README describes ${missing.length} of ${names.length} columns that no file has, e.g. ${sample(missing)}`] : [];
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
  for (const m of prose.matchAll(/(?<![(<\w/])https?:\/\/(?:[^\s()<>"'\]]|\([^\s()]*\))+/g)) links.add(m[0].replace(/[.,;:*]+$/, ""));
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

// Archived copies, and sites that answer a script "not found" for pages that open for people
// (4 and 5 of the 23 links called dead on 26 December 2026).
const NOT_ASKED = /^https?:\/\/([\w-]+\.)*(archive\.org|archive\.(today|ph)|cdc\.gov|fws\.gov|eia\.gov|un\.org)(\/|$)/i;

export async function deadLinks(ds, { pause = 3000, ...opts } = {}) {
  const links = collectLinks(ds).filter((u) => !NOT_ASKED.test(u)).slice(0, 40);
  const out = [];
  let i = 0;
  const worker = async () => { while (i < links.length) { const u = links[i++]; if ((await linkStatus(u, opts)) !== "dead") continue;
    await new Promise((ok) => setTimeout(ok, pause));
    if ((await linkStatus(u, opts)) === "dead") out.push(u); } };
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
  "not-a-table": notATable,
  "lost-leading-zeros": lostLeadingZeros,
  "cut-names": cutNames,
  "half-replaced-words": halfReplacedWords,
  "lost-letters": lostLetters,
  "dates-out-of-order": datesOutOfOrder,
  "year-is-another-column": yearIsAnotherColumn,
  "repeated-key": repeatedKey,
  "impossible-share": impossibleShare,
  "baseline-not-zero": baselineNotZero,
  "second-datapackage": secondDatapackage,
  "licence-entry": licenceEntry,
  "no-chart": noChart,
  "chart-stops": chartStops,
  "job-script": jobScript,
  "job-gate": jobGate,
  "job-save": jobSave,
  "readme-columns": readmeColumns,
  "readme-row-counts": readmeRowCounts,
  "upkeep-text": upkeepText,
};

/** Checks that stop a new dataset (dataset-check --new): each means wrong values or a page that shows the wrong thing. */
export const BLOCKS_NEW = new Set(["empty-rows", "lost-leading-zeros", "cut-names", "half-replaced-words", "year-is-another-column", "repeated-key", "impossible-share", "second-datapackage", "licence-entry"]);

/**
 * Run the offline checks. Returns [{id, message}]; a check the refresh gate
 * also uses adds {key, count, blockAt}: it stops a refresh when the count
 * reaches `blockAt` and the published version was below it.
 */
export function faultChecks(dir, { only = Object.keys(CHECKS) } = {}) {
  const ds = loadDataset(dir);
  const out = [];
  for (const id of only) {
    let messages = [];
    try { messages = CHECKS[id](ds); } catch (e) { messages = [`check failed to run: ${e.message}`]; }
    for (const m of messages) out.push(typeof m === "string" ? { id, message: m } : { id, ...m });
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
