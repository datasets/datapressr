#!/usr/bin/env node
// Is a blog-format story package ready for `dh publish <dir> -p blog`?
//
//   node scripts/story-check.mjs <post-dir> [--build] [--notes <NOTES.md>]     (npm run story-check -- <dir>)
//
// The checker ships inside the story skill (skills/story/scripts/), with copies of the helpers it
// needs in lib/ (kept identical to their DataPressr originals by scripts/sync-skill-bundles.mjs),
// so a copy of the skill runs it with no DataPressr checkout (datapressr-7e4). In DataPressr,
// scripts/story-check.mjs is a thin wrapper around this file.
//
// The package layout (factory releases/*/package): README.md with front matter
// (title, description, date) and no H1, the SVGs beside it, optional <slug>-src/.
// Images and downloads point at https://datahub.io/blog/<slug>/_r/-/<path>, which
// this maps back to <dir>/<path> to check the file is in the package.
//
// Checks (fail unless marked warn):
//   frontmatter  title, description and date present
//   no-h1        no H1 (DataHub renders the title from the publish flags)
//   mdx          README compiles as DataHub MDX (the scan in validate-datapackage.mjs: the real
//                compiler when site/stories/node_modules is installed, otherwise
//                a dependency-free scan; the mode is shown)
//   autolinks    no <https://...> autolinks (datapressr-fyy)
//   images       every image (Markdown, <img src>, <source srcSet>) is in the package
//   downloads    data-file links (.csv .json .zip ...) are absolute https://datahub.io/
//                URLs, and those into this post exist in the package
//   S2, S3, S6   story-skill checks from evals/lib/checkers/story.mjs, as warnings:
//                opening summary, prose numbers on a chart, no date after `date`
//   S7           SVGs free of NaN, Infinity, undefined and leaked function source
//   process-note README has no writer's process notes: a "Draft:" label, "voice pass", "this is a draft"
//                (status and friction notes go in NOTES.md; Factory story-remakes h3: 10/10 stories printed
//                "Draft: the author's voice pass is outstanding" as reader text)
//   density      info only, never fails or warns: figures per sentence in the reader prose and the share
//                of sentences with 3+ figures, with the five densest (definition at proseSentences/
//                countFigures below). Info because cutting density did not win craft (story-remakes h3)
//   scope-review info only, never fails or warns: whether NOTES.md (package folder or the one above, or
//                --notes <path>, e.g. DataPressr docs/reviews/<slug>-notes.md) has
//                the fresh-context "Fidelity and scope review" (references/scope-review.md), with its
//                Reviewer line and must-fix count. A marker, not a gate: it cannot judge the review
//   S8           warn: "first time", "ever", "all-time" or "record high/low" with no scope in
//                the sentence ("since 1985", "1985–2025", "in this series/data/record")
//   chart-*      design checks on every chart SVG (scripts/svg-design.mjs; rules in
//                skills/story/references/charting.md): chart-frame (title, source,
//                accessible name), chart-text-size (>= 11 px rendered), chart-contrast
//                (4.5:1), chart-colour-blind, chart-accents, chart-mobile-height,
//                chart-mobile-key, chart-clipping. FAIL for charts built with the template's frame()
//                (data-dp-frame); warnings for older charts. The last four always warn.
//   chart-mark-contrast  painted marks (lines, bars, dots) >= 3:1 on the background (WCAG 1.4.11).
//                Exempt by role, not colour: axes, gridlines, Plot's frame, the template's own chrome
//                and marks with an ariaLabel containing "faint". FAIL for framed charts, warn for older ones
//   chart-alt    every chart image (SVG, PNG) has alt text that states the finding: empty, a file name,
//                a short label with no value, or "chart of X" without a value fails; no value warns.
//                Photos (jpg, webp, gif) only warn when alt text is missing
//   chart-data-link  a story that shows SVG or PNG charts, local or remote, links at least one data file
//   card-*       social cards (any *.svg with data-dp-card, from the template's card()):
//                card-text-size (>= 32 px at 1080 wide), card-words (<= 40, title <= 10),
//                card-safe-zone (nothing in the outer 48 px), card-hero (one hero number,
//                >= 240 px, the largest text), card-self-contained (source line and datahub.io
//                mark; warn without a year), card-contrast. Cards skip the chart-* checks
//   signature    every SVG and PNG in the package (charts, switcher forms, cards) carries the DataHub
//                signature: the mark and datahub.io/blog/<slug> of this post (or a shorter form where
//                it doesn't fit), right-aligned with no stretched text, bottom right,
//                legible on a phone (references/signature.mjs). A PNG passes through the SVG of the same
//                name; a PNG without one fails. Photos (jpg, webp, gif) are exempt
//   compare-scope  front matter `format: comparatron` only: the two-row table (Unit, Basis,
//                Period, Denominator columns) has matching unit, basis and period and a
//                stated denominator on both rows, on the same "per N" scale; with front matter
//                compare_ratio (an explicit stock-to-flow ratio) only the period must match
//                (references/formats.md)
//   S4           with --build: the *-make-charts.mjs build, run twice offline in a
//                temp copy, reproduces the SVGs byte for byte
// Exits 1 when any fail-severity check fails. Runs from any directory, no install.
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, normalize, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkAsOf, checkNumbers, checkOpening, checkReproducible, checkSvgSanity, parseProse, splitFrontmatter, svgTexts, tokenizeNumbers } from "./lib/story.mjs";
import { blankFrontmatter, checkMdx, mdxHazards, stripCode } from "./lib/validate-datapackage.mjs";
import { checkCards, checkChartDesign, checkSignature } from "./lib/svg-design.mjs";

const here = dirname(fileURLToPath(import.meta.url));

// DataPressr's chart and MDX toolchain (site/stories/) when this runs inside a checkout, found by
// walking up from this file; null in a standalone copy of the skill.
function findUp(rel, from = here) {
  for (let d = from; ; d = dirname(d)) {
    if (existsSync(join(d, rel))) return join(d, rel);
    if (dirname(d) === d) return null;
  }
}
const STORIES_DIR = ((p) => p && dirname(p))(findUp(join("site", "stories", "mdx-check.mjs")));
let mdxCompiler;
const loadMdxCompiler = () => (mdxCompiler ??= STORIES_DIR ? import(pathToFileURL(join(STORIES_DIR, "mdx-check.mjs")).href).then((m) => m.mdxError, () => null) : Promise.resolve(null));
const DATA_EXT = /\.(csv|tsv|json|geojson|zip|xlsx|parquet)$/i;
const POST_URL = /^https:\/\/datahub\.io\/blog\/([^/]+)\/_r\/-\/([^?#]+)/;

const result = (id, pass, message, severity = "fail") => ({ id, pass, severity, message });

// --- Package adapter: README + local files, in the shape the story checks take ---

// A reference -> { ref, local (path in the package, or null for an external URL), slug }.
export function resolveRef(ref) {
  const m = ref.match(POST_URL);
  if (m) return { ref, local: decodeURIComponent(m[2]), slug: m[1] };
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith("//") || ref.startsWith("#")) return { ref, local: null, slug: null };
  return { ref, local: normalize(decodeURIComponent(ref.replace(/[?#].*$/, ""))).replace(/^\.\//, ""), slug: null };
}

// Every image the README shows: Markdown images, <img src>, <source srcset/srcSet>.
export function packageImages(md) {
  const body = stripCode(blankFrontmatter(md));
  const refs = [];
  for (const m of body.matchAll(/!\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) refs.push(m[1]);
  for (const m of body.matchAll(/<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi)) refs.push(m[1]);
  for (const m of body.matchAll(/<source\b[^>]*?\ssrcset\s*=\s*["']([^"']+)["']/gi)) {
    for (const cand of m[1].split(",")) if (cand.trim()) refs.push(cand.trim().split(/\s+/)[0]);
  }
  return [...new Map(refs.map((r) => [r, resolveRef(r)])).values()];
}

// Every link: Markdown [text](url) (not images) and <a href>.
export function packageLinks(md) {
  const body = stripCode(blankFrontmatter(md));
  const refs = [];
  for (const m of body.matchAll(/(?<!!)\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) refs.push({ ref: m[1], index: m.index });
  for (const m of body.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["']/gi)) refs.push({ ref: m[1], index: m.index });
  return refs.map(({ ref, index }) => ({ ...resolveRef(ref), line: body.slice(0, index).split("\n").length }));
}

export function frontmatterFields(md) {
  const fields = {};
  for (const m of splitFrontmatter(md).frontmatter.matchAll(/^([A-Za-z_][\w-]*):[ \t]*(.*)$/gm)) {
    fields[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  return fields;
}

const inPackage = (dir, local) => !!local && !local.startsWith("..") && existsSync(join(dir, local));

// --- Checks ---

function checkFrontmatter(fields) {
  const missing = ["title", "description", "date"].filter((k) => !fields[k]);
  if (missing.length) return result("frontmatter", false, `front matter missing: ${missing.join(", ")}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) return result("frontmatter", false, `date "${fields.date}" is not YYYY-MM-DD`);
  return result("frontmatter", true, "title, description, date");
}

function checkNoH1(md) {
  const lines = stripCode(blankFrontmatter(md)).split("\n");
  const hits = [];
  lines.forEach((l, i) => {
    if (/^ {0,3}#(?:[ \t]|$)/.test(l) || /<h1\b/i.test(l)) hits.push(i + 1);
    else if (/^ {0,3}=+[ \t]*$/.test(l) && i > 0 && lines[i - 1].trim() && !/^ {0,3}[-*_>#]/.test(lines[i - 1])) hits.push(i);
  });
  return hits.length
    ? result("no-h1", false, `H1 at line ${hits.join(", ")}: DataHub shows the title from -t; start the README with the opening`)
    : result("no-h1", true, "no H1");
}

async function checkMdxCompiles(md) {
  const { error, mode } = await checkMdx(md, { compiler: await loadMdxCompiler() });
  return error
    ? result("mdx", false, `README fails DataHub MDX (${mode}) at line ${error.line}:${error.column}: ${error.message}`)
    : result("mdx", true, mode === "compile" ? "compiles (@mdx-js/mdx)" : "no MDX hazards (dependency-free scan; install site/stories for a full compile)");
}

function checkAutolinks(md) {
  const hits = mdxHazards(md).filter((h) => h.message.startsWith("autolink"));
  return hits.length
    ? result("autolinks", false, hits.map((h) => `line ${h.line}: ${h.message}`).join("; "))
    : result("autolinks", true, "no <https://...> autolinks");
}

function checkImages(dir, images) {
  const missing = images.filter((i) => i.local !== null && !inPackage(dir, i.local));
  const external = images.filter((i) => i.local === null);
  if (!images.length) return result("images", false, "README shows no images");
  if (missing.length) return result("images", false, `not in the package: ${missing.map((i) => i.local).join(", ")}`);
  return result("images", true, `${images.length - external.length} image(s) present${external.length ? `; ${external.length} external not checked` : ""}`);
}

// Every file is served at https://datahub.io/blog/<slug>/_r/-/<path>, so names must be URL-safe:
// a space broke the method PDF link and a shell-built manifest (china-co2-peak, 2026-11-08).
function checkFilenames(dir) {
  const bad = [];
  const walk = (rel) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git") continue;
      const path = rel ? `${rel}/${e.name}` : e.name;
      if (!/^[A-Za-z0-9._-]+$/.test(e.name)) bad.push(path);
      if (e.isDirectory()) walk(path);
    }
  };
  walk("");
  return bad.length
    ? result("filenames", false, `not URL-safe (use letters, digits, . _ -): ${bad.join(", ")}`)
    : result("filenames", true, "all file names URL-safe");
}

function checkDownloads(dir, links, images) {
  const data = links.filter((l) => DATA_EXT.test(l.ref.replace(/[?#].*$/, "")));
  const problems = [];
  for (const l of data) {
    if (!/^https:\/\/datahub\.io\//.test(l.ref)) problems.push(`line ${l.line}: ${l.ref} is not an absolute https://datahub.io/ URL (use https://datahub.io/blog/<slug>/_r/-/<path>)`);
    else if (l.slug && !inPackage(dir, l.local)) problems.push(`line ${l.line}: ${l.ref} -> ${l.local} is not in the package`);
  }
  const slugs = [...new Set([...links, ...images].map((r) => r.slug).filter(Boolean))];
  if (slugs.length > 1) problems.push(`links point at more than one post: ${slugs.join(", ")}`);
  return problems.length
    ? result("downloads", false, problems.join("; "))
    : result("downloads", true, `${data.length} data link(s) absolute${slugs.length ? ` (post ${slugs[0]})` : ""}`);
}

// S8: superlatives need their scope in the same sentence ("first time in this 1985–2025
// series", not "first time ever"); production reviews caught unscoped ones twice.
const SUPERLATIVE = /\b(?:first time|ever|all-time|record (?:high|low))\b/i;
const SCOPE = /\bsince \d{4}\b|\b\d{4}\s*[–-]\s*\d{4}\b|\b(?:this|these|the) (?:[\w-]+ )?(?:series|dataset|data|record)\b/i;
export function checkScopedSuperlatives(text) {
  const hits = text
    .split(/(?<=[.!?])\s+/)
    .filter((s) => SUPERLATIVE.test(s) && !SCOPE.test(s))
    .map((s) => s.trim().slice(0, 100));
  return hits.length
    ? result("S8", false, `superlative without a scope in the sentence (say "in this 1985–2025 series"): ${hits.map((h) => `"${h}"`).join("; ")}`, "warn")
    : result("S8", true, "superlatives carry their scope");
}

// Figure density, reported as info. In the h2 held-out test the originals averaged 0.83 figures per
// sentence and 12% of sentences with 3+, ours 1.7 and 30% (Factory story-remakes rounds/h2). In h3 a
// skill that warned above these reference points cut density to the originals' level and still lost
// blind craft 2-15 (rounds/h3), so the numbers are shown for the writer, not enforced.
export const DENSITY_REF_MEAN = 1.2;
export const DENSITY_REF_SHARE3 = 0.15;
// A methods-type heading is one of these labels in full ("Data centres are growing" is a claim, kept).
const METHOD_HEADING = /^(?:how (?:this|we|it) (?:was made|made (?:this|it)|did (?:this|it))\b.*|(?:methods?|methodology|about (?:the|this|our) data|(?:the )?data(?: and (?:code|methods?|sources?))?|sources?(?: and (?:methods?|notes?|data))?|notes?|footnotes|references|acknowledge?ments|downloads?|friction notes)\s*[.:]?)$/i;
const CAPTION = /^(?:[*_]+)?(?:sources?|notes?|chart|data|credits?|photo)\s*:/i;
const ABBREVIATION = /(?:^|[\s(])(?:[A-Z]|U\.S|U\.K|e\.g|i\.e|vs|approx|Mr|Mrs|Ms|Dr|St|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/;

// Reader-prose sentences of a README: front matter, headings, methods/sources/notes sections (to
// the next heading of the same or higher level), tables, code, HTML, images, link text, footnote
// definitions and captions ("Source: ..." or "Note: ...", or a paragraph wholly in italics right
// after an image) are dropped; link text becomes the word "link", so a sentence never vanishes by
// being linked. Each paragraph or list item is split at . ! ? before a capital, digit, quote or
// bracket, except after a known abbreviation (U.S., e.g., a single initial). A sentence has at
// least two words and ends in . ! ? or has at least four words; shorter fragments are map labels.
export function proseSentences(md) {
  const lines = splitFrontmatter(md).body.replace(/<!--[\s\S]*?-->/g, " ").split("\n");
  const kept = [];
  let skipLevel = 0;
  let fence = false;
  for (const line of lines) {
    if (/^\s{0,3}(```|~~~)/.test(line)) { fence = !fence; kept.push(""); continue; }
    if (fence) continue;
    const h = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
    if (h) {
      if (skipLevel && h[1].length > skipLevel) continue;
      skipLevel = METHOD_HEADING.test(h[2].replace(/[*_`]/g, "").trim()) ? h[1].length : 0;
      kept.push("");
      continue;
    }
    if (skipLevel || /^\s*\|/.test(line) || /^\s*\[\^?[^\]]+\]:/.test(line)) { kept.push(""); continue; }
    kept.push(/^\s*(?:[-*+]|\d+\.)\s/.test(line) ? `\n${line}` : line);
  }
  const blocks = kept.join("\n").split(/\n\s*\n|\n(?=\s*(?:[-*+]|\d+\.)\s)/);
  const sentences = [];
  let afterImage = false;
  for (const block of blocks) {
    const isImage = /!\[|<(?:picture|img)\b/i.test(block);
    const prevImage = afterImage;
    if (block.trim()) afterImage = isImage;
    let text = block
      .replace(/!\[(?:[^\]\\]|\\.)*\]\([^)]*\)/g, " ")
      .replace(/\[(?:[^\]\\]|\\.)*\]\([^)]*\)/g, "link")
      .replace(/\[\^[^\]]*\]/g, "")
      .replace(/<[^>]*>/g, " ")
      .replace(/`[^`]*`/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "")
      .replace(/^\s*>\s?/gm, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text || CAPTION.test(text) || (prevImage && /^([*_])[^*_][\s\S]*[^*_\s]\1$/.test(text))) continue;
    text = text.replace(/[*_]+/g, "").replace(/ +([.,;:!?])/g, " $1");
    const parts = text.split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9$€£−-])/);
    const merged = [];
    for (const part of parts) {
      if (merged.length && ABBREVIATION.test(merged[merged.length - 1])) merged[merged.length - 1] += ` ${part}`;
      else merged.push(part);
    }
    const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    sentences.push(...merged.map((t) => t.trim()).filter((t) => words(t) >= 4 || (words(t) >= 2 && /[.!?]["”’)]?$/.test(t))));
  }
  return sentences;
}

// Figures in one sentence: data numbers, percentages, money, bare years and date expressions, as
// story-check's S3 tokenizer reads them: "21 August 2026" is one figure, each end of a range is one
// ("2015–16", "10 to 20": two). Not figures: ordinals ("118th Congress"), rounding statements ("to
// the nearest 5"), digits inside names (G7, CO2, PM2.5, COVID-19), and numbers in words ("a fifth",
// "three times"), which writing.md rule 2 still counts. A numeric-token proxy for number load.
const UNIT_GLUED = /(?<![\p{L}\p{N}_.,#-])\d[\d,]*(?:\.\d+)?(?:°?[CF]|km|kg|mm|cm|GW|MW|TWh|GWh|kWh|Mt|Gt|ft|mph|ppm)(?![\p{L}\p{N}])/gu;
export function countFigures(sentence) {
  const glued = [...sentence.matchAll(UNIT_GLUED)].map((m) => ({ raw: m[0], kind: "number", index: m.index })); // "2.6C", "40GW"
  return [...tokenizeNumbers(sentence), ...glued].filter((t) => ["number", "year", "date"].includes(t.kind) && !/\p{L}[-‐]?$/u.test(sentence.slice(0, t.index))).length;
}

export function densityStats(md) {
  const scored = proseSentences(md).map((s) => ({ s, n: countFigures(s) }));
  const total = scored.length;
  const mean = total ? scored.reduce((a, x) => a + x.n, 0) / total : 0;
  const share3 = total ? scored.filter((x) => x.n >= 3).length / total : 0;
  const worst = [...scored].filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 5);
  return { sentences: total, mean, share3, worst };
}

export function checkDensity(md) {
  const { sentences, mean, share3, worst } = densityStats(md);
  const pct = (x) => `${Math.round(x * 100)}%`;
  if (!sentences) return result("density", true, "no reader prose found to measure", "info");
  const list = worst.map((x) => `(${x.n}) "${x.s.length > 140 ? `${x.s.slice(0, 137)}...` : x.s}"`).join("; ");
  return result("density", true, `${mean.toFixed(2)} figures per sentence; ${pct(share3)} of ${sentences} sentences carry 3+ figures (for reference, h2 originals 0.83 and 12%)${list ? `. Densest: ${list}` : ""}`, "info");
}

// Process notes in the reader text. The writer's draft status and voice-pass status (and friction
// notes) belong in NOTES.md (SKILL.md step 4). In story-remakes h3 every round-4 story printed "Draft: the
// author's voice pass is outstanding" because the skill said to state it; judges cited it 15 times.
// Front matter (datahub.status: draft, an approved: comment), code, HTML comments and link or image
// URLs are not scanned (blanked in place, so line numbers hold); a phrase may wrap across lines.
// "Draft:" counts as a label at the start of a line or sentence, after any heading, list, quote or
// emphasis markup ("## Draft:", "- Draft:", "**Draft**:"), so "the 2024 NFL draft: ..." passes.
// Known miss: reported speech ("'This is a draft,' the minister said") fails; reword or paraphrase.
const PROCESS_NOTE = /(?:^|[.!?]["”’)]?[ \t]+)[ \t>#*_+-]*draft[*_]*[ \t]*:|(?<![A-Za-z0-9])voice[- \t\n]+pass\b|(?<![A-Za-z0-9])this\s+(?:(?:story|post|piece)\s+)?is\s+(?:still\s+)?a\s+draft\b/gim; // not \b: "_This" has no word boundary
export function checkProcessNotes(md) {
  const blank = (m) => m.replace(/[^\n]/g, " ");
  const body = stripCode(blankFrontmatter(md))
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(\]\()([^)]*)(\))/g, (_, a, url, b) => a + blank(url) + b)
    .replace(/(\s(?:href|src|srcset)\s*=\s*["'])([^"']*)(["'])/gi, (_, a, url, b) => a + blank(url) + b);
  const hits = [...body.matchAll(PROCESS_NOTE)].map((m) => {
    const line = body.slice(0, m.index).split("\n").length;
    return `line ${line}: "${body.slice(Math.max(0, m.index - 20), m.index + m[0].length + 50).replace(/\s+/g, " ").trim()}"`;
  });
  return hits.length
    ? result("process-note", false, `writer's process note in the reader text (draft or voice-pass status goes in NOTES.md, never the README): ${hits.join("; ")}`)
    : result("process-note", true, "no draft or voice-pass status in the README");
}

// Alt text of every image: Markdown inline ![alt](src), reference ![alt][ref], ![alt][] and
// ![alt] with a [ref]: url definition, and <img alt> in either attribute order.
export function imageAlts(md) {
  const body = stripCode(blankFrontmatter(md));
  const defs = new Map([...body.matchAll(/^ {0,3}\[([^\]]+)\]:\s*<?([^\s>]+)>?.*$/gm)].map((m) => [m[1].trim().toLowerCase(), m[2]]));
  const out = [];
  for (const m of body.matchAll(/!\[((?:[^\]\\]|\\.)*)\](?:\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|\[([^\]]*)\])?|<img\b([^>]*)>/gi)) {
    if (m[4] !== undefined) {
      const attr = (k) => m[4].match(new RegExp(`\\s${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
      const src = attr("src");
      if (src) out.push({ src: src[1] ?? src[2], alt: ((a) => (a ? a[1] ?? a[2] : ""))(attr("alt")).trim() });
      continue;
    }
    const alt = m[1].trim();
    const src = m[2] ?? defs.get((m[3] || m[1]).trim().toLowerCase());
    if (src) out.push({ src, alt });
  }
  return out;
}

const PHOTO = /\.(jpe?g|webp|gif|avif)$/i;
const CHART_IMAGE = /\.(svg|png)$/i;
const fileOf = (src) => src.replace(/[?#].*$/, "").split("/").pop();

// Alt text states the finding with its values (library accessibility E1; WCAG 1.1.1). A screen
// reader hears only this, so "Chart of UK electricity" is a missing chart. Photos need alt text
// but not a finding.
const GENERIC_ALT = /^(?:an?\s+|the\s+)?(?:[\w-]+\s+)?(?:chart|graph|plot|image|figure|map|diagram|picture|visuali[sz]ation)\s+(?:of|showing|shows|about|for|on)\b/i;
export function checkAlt(md) {
  const fails = [], warns = [];
  for (const { src, alt } of imageAlts(md)) {
    const name = fileOf(src);
    const words = alt.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const hasValue = /\d/.test(alt);
    if (PHOTO.test(name)) { if (!alt) warns.push(`${name}: no alt text`); continue; }
    if (!alt) fails.push(`${name}: no alt text`);
    else if (/\.(svg|png|jpe?g|gif|webp)$/i.test(alt) || (words < 5 && !hasValue)) fails.push(`${name}: "${alt}" is a label, not the finding`);
    else if (GENERIC_ALT.test(alt) && !hasValue) fails.push(`${name}: "${alt.slice(0, 50)}" describes the chart, not its finding`);
    else if (!hasValue) warns.push(`${name}: no values in "${alt.slice(0, 50)}"`);
  }
  if (fails.length) return result("chart-alt", false, `alt text must state the finding with its key values (chart type, finding, start/end or high/low): ${[...fails, ...warns].join("; ")}`);
  if (warns.length) return result("chart-alt", false, `alt text to add or strengthen (give the start/end or high/low numbers): ${warns.join("; ")}`, "warn");
  return result("chart-alt", true, "every chart's alt text states a finding with values");
}

// Every chart's data is a link away (library accessibility E2): at least one data file linked.
// Charts are the SVG and PNG images the README shows, local or remote, less phone variants and cards.
function checkDataLink(md, links, cards) {
  const charts = new Set(imageAlts(md).map((i) => i.src).filter((src) => CHART_IMAGE.test(fileOf(src)) && !/-mobile\.svg$/i.test(fileOf(src)) && !cards.includes(resolveRef(src).local)));
  if (!charts.size) return result("chart-data-link", true, "no charts");
  const data = links.filter((l) => DATA_EXT.test(l.ref.replace(/[?#].*$/, "")));
  return data.length
    ? result("chart-data-link", true, `${data.length} data link(s) for ${charts.size} chart(s)`)
    : result("chart-data-link", false, `${charts.size} chart(s) but no link to a data file (.csv, .json ...): link the frozen data under each chart or in "How this was made"`);
}

// compare-scope (references/formats.md, comparatron fairness rule 1): a comparatron's two-row
// table holds unit, basis and period equal and states each denominator, on the same scale where
// both are rates ("per 100,000"). Front matter `compare_ratio: "<what the ratio means>"` declares
// an explicit ratio (a stock against a flow, "debt equals 1.2 years of output"): unit and basis
// may then differ, the period may not. Returns null for other formats.
const SCALE_WORD = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, bn: 1e9, billion: 1e9 };
const denominatorScale = (v) => {
  const m = String(v ?? "").match(/\bper\s+(\d[\d,.]*)\s*(thousand|million|billion|bn|k|m)?\b/i);
  return m ? Number(m[1].replace(/,/g, "")) * (SCALE_WORD[(m[2] ?? "").toLowerCase()] ?? 1) : null;
};
export function checkCompareScope(md) {
  const fields = frontmatterFields(md);
  if (!/^comparatron$/i.test(fields.format ?? "")) return null;
  const lines = stripCode(blankFrontmatter(md)).split("\n");
  const isRow = (l) => /^\s*\|.*\|\s*$/.test(l ?? "");
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const need = ["unit", "basis", "period", "denominator"];
  const headAt = lines.findIndex((l) => isRow(l) && ((h) => need.every((k) => h.some((c) => c.startsWith(k))))(cells(l).map((c) => c.toLowerCase())));
  if (headAt < 0) return result("compare-scope", false, `no comparison table with ${need.join(", ")} columns: add the two-row table from formats.md`);
  const head = cells(lines[headAt]).map((c) => c.toLowerCase());
  const body = [];
  for (let i = headAt + 1; isRow(lines[i]); i++) if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) body.push(cells(lines[i]));
  if (body.length !== 2) return result("compare-scope", false, `the comparison table has ${body.length} row(s); a comparatron compares exactly two figures`);
  const col = (k) => head.findIndex((c) => c.startsWith(k));
  const norm = (v) => (v ?? "").toLowerCase().replace(/[‐-―]/g, "-").replace(/\s+/g, " ").trim();
  const ratio = (fields.compare_ratio ?? "").trim();
  const problems = [];
  for (const k of ratio ? ["period"] : ["unit", "basis", "period"]) {
    const [a, b] = body.map((r) => r[col(k)]);
    if (!norm(a) || norm(a) !== norm(b)) problems.push(`${k} differs ("${a ?? ""}" vs "${b ?? ""}")`);
  }
  const dens = body.map((r) => r[col("denominator")]);
  if (dens.some((d) => !norm(d))) problems.push("denominator not stated on both rows");
  const [sa, sb] = dens.map(denominatorScale);
  if (sa && sb && sa !== sb) problems.push(`denominator scale differs ("${dens[0]}" vs "${dens[1]}")`);
  return problems.length
    ? result("compare-scope", false, `the two figures are not like for like: ${problems.join("; ")}. Fix the pairing, or for a stock against a flow declare compare_ratio: "<what the ratio means>" in the front matter`)
    : result("compare-scope", true, ratio ? `explicit ratio ("${ratio}"): same period, denominators stated` : "both figures share unit, basis and period; denominators stated");
}

// The fidelity-and-scope review (round 6, SKILL.md step 4): a marker that the fresh-context review
// ran and how many must-fix items it returned. Info only: the round-4/5 fidelity warning pushed writers
// to paste long source wording everywhere (story-remakes h3b), so nothing here asks for more text.
export function checkScopeReview(dir, notes = null) {
  const path = notes ? (existsSync(notes) ? notes : null) : [join(dir, "NOTES.md"), join(dir, "..", "NOTES.md")].find(existsSync);
  if (!path) return result("scope-review", true, `no ${notes ?? "NOTES.md in the package or the folder above"}, so no fidelity-and-scope review found (SKILL.md step 4)`, "info");
  const section = readFileSync(path, "utf8").split(/^#{1,6}[ \t]+fidelity and scope review\b.*$/im)[1]?.split(/^#{1,6}[ \t]/m)[0];
  if (section === undefined) return result("scope-review", true, `no "Fidelity and scope review" section in ${path} (SKILL.md step 4)`, "info");
  const reviewer = section.match(/^\s*\**Reviewer:?\**:?\s*(\S.*)$/im)?.[1]?.trim();
  const mustFix = section.split(/^\s*\**must fix\b/im)[1];
  const none = mustFix !== undefined && /^[*:\s]*none[.*\s]*$/i.test(mustFix.split("\n")[0]); // only "Must fix: none", not an item that starts with "None"
  const items = mustFix === undefined || none ? 0 : mustFix.split("\n").filter((l) => /^\s*(?:[-*]|\d+[.)])\s+\S/.test(l)).length;
  return result("scope-review", true, `review in ${path}${reviewer ? `, Reviewer: ${reviewer}` : ", no Reviewer line"}; ${mustFix === undefined ? "no Must fix list" : `${items} must-fix item(s)`}`, "info");
}

// Which device each chart is shown on: X-mobile.svg is the phone variant, X.svg with
// such a sibling is desktop-only, anything else is shown on every screen.
export function chartRoles(localSvgs) {
  const set = new Set(localSvgs);
  return localSvgs.map((path) => ({
    path,
    role: /-mobile\.svg$/.test(path) ? "mobile" : set.has(path.replace(/\.svg$/, "-mobile.svg")) ? "desktop" : "only",
  }));
}

// The signature gate: every SVG in the package, and every PNG through its same-name SVG, credits
// this post. The post's slug comes from the README's datahub.io/blog/<slug>/_r/-/ image URLs.
export function checkPackageSignature(dir, { charts, cards, images }) {
  const slug = images.find((i) => i.slug)?.slug ?? null;
  const read = (p) => readFileSync(join(dir, p), "utf8");
  const svgs = [...charts.map(({ path, role }) => ({ path, role })), ...cards.map((path) => ({ path, role: "card" }))];
  const pngs = [...new Set([...images.filter((i) => i.local?.endsWith(".png") && inPackage(dir, i.local)).map((i) => i.local), ...readdirSync(dir).filter((f) => f.endsWith(".png"))])];
  const orphans = pngs.filter((p) => !svgs.some((s) => s.path === p.replace(/\.png$/, ".svg")));
  if (!svgs.length && !orphans.length) return null;
  let r = checkSignature(svgs.map((s) => ({ ...s, svg: read(s.path) })), { url: slug && `datahub.io/blog/${slug}` });
  // No datahub.io/blog/<slug>/_r/-/ URL in the README to name the post: at least every image must credit one page.
  const urls = new Set(svgs.map((s) => read(s.path).match(/\sdata-dh-signature="([^"]*)"/)?.[1]).filter(Boolean));
  if (!slug && urls.size > 1) r = result("signature", false, `the images credit ${urls.size} different pages (${[...urls].join(", ")}); one post, one URL`);
  else if (!slug && r.pass) r = { ...r, message: `${r.message} (${[...urls][0] ?? "no page"}; the README has no datahub.io/blog/<slug>/_r/-/ image URL to confirm the post)` };
  if (!orphans.length) return pngs.length && r.pass ? { ...r, message: `${r.message}, and ${pngs.length} PNG(s) through their SVGs` } : r;
  const msg = `${orphans.join(", ")}: PNG with no SVG of the same name, so its signature can't be checked; render it from a signed SVG`;
  return result("signature", false, r.pass ? msg : `${r.message}; ${msg}`);
}

const asWarning = (r) => (r.pass ? r : { ...r, severity: "warn" });

// S4 in a throwaway copy, so the package itself is never written to.
function checkBuild(dir) {
  const script = readdirSync(dir).find((f) => f.endsWith("-make-charts.mjs"));
  if (!script) return result("S4", false, "no *-make-charts.mjs to rebuild", "warn");
  const ws = mkdtempSync(join(tmpdir(), "story-check-build-"));
  try {
    cpSync(dir, ws, { recursive: true, filter: (p) => !p.includes(`${join(dir, "node_modules")}`) });
    const modules = [join(dir, "node_modules"), STORIES_DIR && join(STORIES_DIR, "node_modules")].filter(Boolean).find(existsSync);
    if (modules) symlinkSync(modules, join(ws, "node_modules"), "dir");
    return checkReproducible({ workspace: ws, storiesDir: ".", slug: script.slice(0, -"-make-charts.mjs".length) });
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
}

export async function checkStoryPackage(packageDir, { build = false, notes = null } = {}) {
  const dir = resolve(packageDir); // a relative path broke --build: the node_modules symlink pointed nowhere
  const readmePath = join(dir, "README.md");
  if (!existsSync(readmePath)) return [result("readme", false, `no README.md in ${dir}`)];
  const md = readFileSync(readmePath, "utf8");
  const fields = frontmatterFields(md);
  const images = packageImages(md);
  const links = packageLinks(md);
  const localSvgs = [...new Set(images.filter((i) => i.local?.endsWith(".svg") && inPackage(dir, i.local)).map((i) => i.local))];
  const allSvgs = [...new Set([...localSvgs, ...readdirSync(dir).filter((f) => f.endsWith(".svg"))])];
  const isCard = (p) => /<svg\b[^>]*\bdata-dp-card=/.test(readFileSync(join(dir, p), "utf8").slice(0, 2000));
  const cards = allSvgs.filter(isCard);
  const charts = localSvgs.filter((p) => !cards.includes(p));
  const prose = parseProse(md);
  const svgs = localSvgs.map((p) => ({ path: p, text: svgTexts(readFileSync(join(dir, p), "utf8")) }));
  const results = [
    checkFrontmatter(fields),
    checkNoH1(md),
    await checkMdxCompiles(md),
    checkAutolinks(md),
    checkImages(dir, images),
    checkDownloads(dir, links, images),
    checkFilenames(dir),
    asWarning(checkOpening({ prose })),
    asWarning(checkNumbers({ prose, svgs })),
    asWarning(/^\d{4}-\d{2}-\d{2}$/.test(fields.date ?? "") ? checkAsOf({ workspace: dir, storiesDir: ".", slug: "README", asOf: fields.date }) : result("S6", true, "not applicable: no front matter date")),
    checkSvgSanity({ storiesAbs: dir, images: allSvgs }),
    checkScopedSuperlatives(prose.mainText),
    checkProcessNotes(md),
    checkDensity(md),
    checkAlt(md),
    checkDataLink(md, links, cards),
    ...checkChartDesign(chartRoles(charts).map(({ path, role }) => ({ path, role, svg: readFileSync(join(dir, path), "utf8") }))),
    ...(cards.length ? checkCards(cards.map((path) => ({ path, svg: readFileSync(join(dir, path), "utf8") }))) : []),
    checkPackageSignature(dir, { charts: chartRoles(allSvgs.filter((p) => !cards.includes(p))), cards, images }),
    checkCompareScope(md),
    checkScopeReview(dir, notes && resolve(notes)),
  ].filter(Boolean);
  if (build) results.push(checkBuild(dir));
  return results;
}

export function formatTable(dir, results) {
  const label = (r) => (r.severity === "info" ? "INFO" : r.pass ? "PASS" : r.severity === "fail" ? "FAIL" : "WARN");
  const w = Math.max(...results.map((r) => r.id.length));
  const fails = results.filter((r) => !r.pass && r.severity === "fail").length;
  const warns = results.filter((r) => !r.pass && r.severity !== "fail").length;
  return [
    `story-check ${dir}`,
    ...results.map((r) => `${label(r)}  ${r.id.padEnd(w)}  ${r.message}`),
    `RESULT: ${fails ? "FAIL" : "PASS"} (${fails} failing, ${warns} warning(s), ${results.length} checks)`,
  ].join("\n");
}

export async function main(args) {
  const at = args.indexOf("--notes");
  const notes = at >= 0 ? args[at + 1] : null;
  const dir = args.find((a, i) => !a.startsWith("--") && (at < 0 || i !== at + 1));
  if (!dir || (at >= 0 && !notes)) {
    console.error("usage: node scripts/story-check.mjs <post-dir> [--build] [--notes <NOTES.md>]");
    return 2;
  }
  const results = await checkStoryPackage(dir, { build: args.includes("--build"), notes });
  console.log(formatTable(dir, results));
  return results.some((r) => !r.pass && r.severity === "fail") ? 1 : 0;
}

const isEntryPoint = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (isEntryPoint) process.exit(await main(process.argv.slice(2)));
