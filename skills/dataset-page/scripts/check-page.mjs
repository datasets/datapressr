#!/usr/bin/env node
/**
 * check-page: the parts of the dataset-page rules a machine can check.
 *
 *   node check-page.mjs <dataset dir> [--links] [--json]
 *
 * Reads datapackage.json and README.md. A package with a `commons` block is held
 * to the Commons entry rules, anything else to the Core page rules. `--links`
 * also opens every source, licence and README link. Exit 1 on any error; a
 * warning is a likely fault: fix it, or be able to say why it is right.
 * It cannot see the chart: look.mjs draws it. Dependency-free.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ignoredSettings } from "./look.mjs";

const NUMBER = /\d|\b(one (in|of every|out of)|two|three|four|five|six|seven|eight|nine|ten|half|halved|third|quarter|twice|double[ds]?|tripled?|most|least|highest|lowest|largest|smallest|none|never)\b/i;
const HOUSE = new Set(["#111827", "#8b929d", "#6b7280", "#b6bcc6", "#4b5563", "#e5e7eb", "#e5e5e5", "#374151", "#d1d5db", "#ffffff", "#fff", "#555", "#555555"]);
const SCOPE = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten) (countries|states|provinces|regions|cities|companies|topics|years)\b/gi;   // "held by nine countries" is scope, not a finding
const NAMED_COLOUR = /^(steelblue|blue|red|green|orange|purple|teal|crimson|tomato|navy|gold|pink|brown|yellow|darkorange|firebrick|royalblue|seagreen)$/i;
const words = (s) => String(s ?? "").trim().split(/\s+/).filter(Boolean).length;

/** Every object in a nested spec, depth first. */
function* objects(o) {
  if (!o || typeof o !== "object") return;
  yield o;
  for (const v of Object.values(o)) yield* objects(v);
}
const isHue = (c) => {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m || HOUSE.has(c.toLowerCase())) return false;
  const rgb = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  return Math.max(...rgb) - Math.min(...rgb) > 40;
};

/** Values of a CSV column as text, or null when the file can't be read simply. */
function columnValues(dir, resources, v, field) {
  const name = [].concat(v.resourceName ?? v.resources ?? [])[0];
  const path = resources.find((r) => r.name === name)?.path;
  if (!path || /^https?:/.test(path) || !existsSync(join(dir, path))) return null;
  const rows = readFileSync(join(dir, path), "utf8").trim().split(/\r?\n/);
  if (rows.some((r) => r.includes('"'))) return null;
  const at = rows[0].split(",").indexOf(field);
  return at < 0 ? null : rows.slice(1).map((r) => r.split(",")[at] ?? "").filter((x) => x !== "");
}

/** Smallest and largest value of a numeric CSV column, or null. Good enough for columns without quoted commas. */
function columnRange(...column) {
  const values = (columnValues(...column) ?? []).filter((x) => Number.isFinite(Number(x))).map(Number);
  return !values.length ? null : { min: values.reduce((m, x) => Math.min(m, x)), max: values.reduce((m, x) => Math.max(m, x)) };
}

function checkView(v, i, error, warn, rangeOf, valuesOf) {
  const at = `chart ${i + 1} (${v.name ?? "unnamed"})`, spec = v.spec ?? {};
  if (!v.title) error(`${at}: no title`);
  else {
    if (!NUMBER.test(v.title)) warn(`${at}: the title has no number, so it may be a topic, not a claim: "${v.title}"`);
    if (v.title.length > 120) warn(`${at}: the title is ${v.title.length} characters; aim for 100 or fewer`);
  }
  if (!v.description) error(`${at}: no description`);
  else if (v.description.length > 450) warn(`${at}: the description is ${v.description.length} characters; aim for 150 to 350`);
  else if (/^source:/i.test(v.description)) error(`${at}: "Source: ..." is not a description; say what the reader is looking at`);

  const hues = new Set();
  for (const o of objects(spec)) for (const x of Object.values(o)) for (const c of [].concat(x)) if (typeof c === "string" && (isHue(c) || NAMED_COLOUR.test(c))) hues.add(c.toLowerCase());

  if (v.specType === "simple") return warn(`${at}: a "simple" view has raw field names and no labels; use "plot"`);
  if (v.specType === "plot") {
    const marks = spec.marks ?? [];
    for (const s of ignoredSettings(spec)) error(`${at}: DataHub ignores ${s}`);
    const categorical = marks.find((m) => /^bar[XY]$/.test(m.type));
    const plain = marks.find((m) => /^(line|dot)$/.test(m.type) && !m.staticData && typeof m.x === "string" && typeof m.y === "string");
    const sideways = categorical ? categorical.type === "barX" : Boolean(plain && !rangeOf(v, plain.y) && rangeOf(v, plain.x));   // names down the side
    const measure = sideways ? "x" : "y";
    if (!spec[measure]?.label) error(`${at}: the ${measure} axis has no label with its unit`);
    const bars = marks.filter((m) => /^bar[XY]$/.test(m.type) && !m.filter && !m.staticData && typeof m[measure] === "string");
    if (new Set(bars.map((m) => m[measure])).size > 1) error(`${at}: two sets of bars on top of each other read as stacked, so then and now look like a sum; draw bars for now and dots for then`);
    const lead = marks.find((m) => /^(line|dot|bar[XY]|area[XY]?)$/.test(m.type) && typeof m[measure] === "string");
    const dom = spec[measure]?.domain;
    const fixed = Array.isArray(dom) && dom.length === 2 && dom.every((x) => typeof x === "number");
    const values = lead && !lead.staticData ? rangeOf(v, lead[measure]) : null;
    const range = fixed ? dom[1] - dom[0] : values ? values.max - values.min : null;
    if (fixed && values && !lead.filter && !spec.filter && values.max > dom[1]) error(`${at}: the ${measure} axis ends at ${dom[1]} but the data reaches ${values.max}, so the top is cut off`);
    if (/^,?d$/.test(spec[measure]?.tickFormat ?? "") && range !== null && range < 5) warn(`${at}: the ${measure} axis covers less than 5 but shows whole numbers, so they may repeat (3, 3, 4, 4); use "tickFormat": ".1f"`);
    for (const k of ["x", "y"]) if (/_/.test(spec[k]?.label ?? "")) error(`${at}: the ${k} axis label is a raw field name`);
    for (const k of ["x", "y"]) if ((spec[k]?.label ?? "").length > 45) warn(`${at}: the ${k} axis label is ${spec[k].label.length} characters and is cut off on a phone; 45 at most`);
    if (categorical) {
      const names = valuesOf(v, categorical[measure === "x" ? "y" : "x"]) ?? [], numeric = names.filter((x) => Number.isFinite(Number(x))).length;
      if (numeric && numeric < names.length) (spec.filter || lead.filter ? warn : error)(`${at}: some bar names are numbers and some are words, so DataHub drops bars${spec.filter || lead.filter ? ", unless the filter leaves the numbers out" : ""}; write them all as words ("4 characters")`);
    }
    if (categorical && !categorical.sort && !spec[measure === "x" ? "y" : "x"]?.domain) warn(`${at}: bars have no \`sort\` and no \`domain\`, so categories come out in alphabetical order (fine for years)`);
    for (const f of [spec, ...marks].flatMap((o) => [].concat(o.filter ?? []))) {
      if (typeof f !== "object" || !f.field || !["eq", "gte", "lte", "notNull"].some((k) => k in f)) error(`${at}: DataHub ignores the filter ${JSON.stringify(f)} and draws every row; write {"field": "sex", "eq": "male"} (or gte, lte, notNull)`);
    }
    for (const m of marks) {
      if (m.type === "text" && m.filter) error(`${at}: DataHub ignores \`filter\` on text, so every row gets a label; use staticData`);
      if (m.type === "dot" && !m.staticData && !m.filter && marks.some((l) => l.type === "line" && l.x === m.x && l.y === m.y)) error(`${at}: a dot on every point of the line; keep only a labelled point (staticData)`);
      if (/^(line|dot)$/.test(m.type) && !m.stroke && !m.fill) warn(`${at}: a ${m.type} has no colour, so it comes out in DataHub's default blue; use #111827`);
      if (/^(bar|area|rect)/.test(m.type) && !m.fill) warn(`${at}: ${m.type} has no fill, so it comes out in DataHub's default blue; use #111827`);
    }
    if (hues.size && !marks.some((m) => m.stroke && !String(m.stroke).startsWith("#") && !NAMED_COLOUR.test(m.stroke))) warn(`${at}: colours outside the black and grey house style: ${[...hues].join(", ")}`);
  } else if (v.specType === "vega-lite") {
    for (const o of objects(spec)) {
      if ("xOffset" in o || "yOffset" in o) error(`${at}: DataHub's Vega-Lite (5.1) ignores xOffset/yOffset and stacks the bars instead`);
      for (const [ch, e] of Object.entries(o)) {
        if (!["x", "y", "color"].includes(ch) || !e?.field) continue;
        const title = "title" in e ? e.title : e.axis && "title" in e.axis ? e.axis.title : e.legend && "title" in e.legend ? e.legend.title : e.legend === null || e.axis === null ? null : undefined;
        if ((title === undefined && /_/.test(e.field)) || /_/.test(title ?? "")) warn(`${at}: ${ch} may show the raw field name "${title ?? e.field}"; set its title`);
      }
      if (o.type === "line" && o.point) error(`${at}: a dot on every point of the line`);
    }
    if (hues.size > 2) warn(`${at}: ${hues.size} colours outside the black and grey house style`);
  }
}

export function checkPage(dir) {
  const errors = [], warnings = [];
  const error = (m) => errors.push(m), warn = (m) => warnings.push(m);
  const pkg = JSON.parse(readFileSync(join(dir, "datapackage.json"), "utf8"));
  const commons = pkg.commons;
  const { title = "", description = "", views = [], keywords = [], resources = [] } = pkg;

  // Title
  if (!title) error("title: missing");
  if (!commons) {
    if (words(title) > 8) error(`title: ${words(title)} words; 3 to 8, the words someone would type into a search box`);
    if (/\b(1[5-9]|20)\d\d\b/.test(title) && pkg.upkeep?.mode !== "frozen") warn("title: carries a year; put years in the description and chart titles unless people search for the span");
    if (/\(.+\)/.test(title)) warn("title: brackets usually hold a source or a method; drop them");
  } else if (title.length > 90) warn(`title: ${title.length} characters; the dataset's own name, then what it is`);

  // Description
  const first = description.split(/(?<=[.?!])\s+(?=[A-Z"“'‘£$€\d])/)[0];
  if (!description) error("description: missing");
  else {
    if (description.length > 300) error(`description: ${description.length} characters; 300 at most`);
    if (description.length < 80) warn(`description: only ${description.length} characters; two sentences, the finding then what the data holds`);
    if (!commons && !NUMBER.test(first.replace(/\b(1[5-9]|20)\d\d\b/g, "").replace(SCOPE, ""))) error(`description: the first sentence has no finding: "${first}"`);
    if (!commons && /^(the )?(number|share|percentage|percent|rate|every|each|all|annual|monthly|weekly|daily|yearly|how many|data on|estimates?|figures|records?|a list|list) /i.test(first)) warn(`description: opens with what the file covers; put the finding first: "${first}"`);
    const year = pkg.upkeep?.mode === "frozen" && /^\d{4}/.exec(pkg.upkeep.snapshot ?? "")?.[0];
    if (year && !/\b(1[5-9]|20)\d\d\b/.test(first)) warn(`description: the data is a frozen snapshot, but the first sentence has no year, so it reads as true today: "${first}"`);
    const method = description.match(/frozen snapshot|\brows?\b|retrieved|\bvintage\b|\bTable \d|\blicen[cs]ed?\b|CC[- ]BY|\bcaveat/i);
    if (method) error(`description: holds method, licence or upkeep detail ("${method[0]}"); move it to the README`);
  }
  if (keywords.length < 5) error(`keywords: ${keywords.length}; give 5 or more phrases people search for`);
  for (const l of [].concat(pkg.licenses ?? [])) if (String(l.name).length > 30) warn(`licence name "${l.name}" is long and wraps badly on the page; use a short name with the link`);

  // Charts
  const hosted = resources.some((r) => typeof r.path === "string" && !/^https?:/.test(r.path));
  const measured = resources.some((r) => !r.schema?.fields?.length || r.schema.fields.some((f) => /^(number|integer)$/.test(f.type) && !/(^|_)(id|code|year|number|no)$/i.test(f.name)));
  if (!views.length && (!commons || hosted)) (measured ? error : warn)(`views: no chart; a page with data opens with one${measured ? "" : " (a plain lookup list may do without)"}`);
  if (views.length > 3) warn(`views: ${views.length} charts; one to three`);
  views.forEach((v, i) => checkView(v, i, error, warn, (view, field) => columnRange(dir, resources, view, field), (view, field) => columnValues(dir, resources, view, field)));

  // README
  const readme = existsSync(join(dir, "README.md")) ? readFileSync(join(dir, "README.md"), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "").trim() : "";
  const opening = readme.split(/\n\s*\n/)[0] ?? "";
  if (/frozen snapshot|\bretrieved\b|\bvintage\b|\bTable \d|\b\d[\d,]* rows\b/i.test(opening)) warn("README.md: the opening paragraph holds method detail; lead with the finding and move it down");
  if (!readme) error("README.md: missing");
  else {
    const opening = readme.split(/\n\s*\n/)[0];
    if (/^#/.test(opening)) error("README.md: opens with a heading; open with a sentence that has a number and a date");
    else if (!/\d/.test(opening)) warn("README.md: the opening paragraph has no number");
    if (/^# /m.test(readme.replace(/```[\s\S]*?```/g, ""))) error("README.md: has a `# ` title; the page already shows one");
    if (!commons && /!\[[^\]]*\]\((?!http)[^)]+\)/.test(readme)) warn("README.md: holds an image; the page's charts are the `views`");
    if (!commons) for (const h of ["What stands out", "Data", "Caveats", "Source and licen[cs]e", "Upkeep"]) if (!new RegExp(`^##\\s+${h}\\b`, "im").test(readme)) error(`README.md: no "## ${h.replace("[cs]", "c")}" section`);
  }

  // Commons entry
  if (commons) {
    if (/^\s*[*_>]*\s*(this is a )?(datahub )?commons entry/im.test(readme) || /we don.t (own|claim)/i.test(readme.slice(0, 600))) error("README.md: opens with a disclaimer; who maintains the data goes in `sources` and `homepage`");
    for (const h of ["What it's good for", "Getting the data", "Caveats"]) if (!new RegExp(`^##\\s+${h.replace("'", "['’]")}`, "im").test(readme)) error(`README.md: no "## ${h}" section`);
    if (!existsSync(join(dir, "screenshot.png"))) error("screenshot.png: missing; every entry has our own picture of the page where the data lives");
    if (pkg.image !== "screenshot.png") error('`image` must be "screenshot.png"');
    if (!/!\[[^\]]+\]\(screenshot\.png\)/.test(readme)) error("README.md: does not show screenshot.png");
    if (!pkg.homepage) error("`homepage`: missing; link the source's own page");
    for (const k of ["type", "access", "status", "checked", "screenshot"]) if (!commons[k]) error(`commons.${k}: missing`);
    if (hosted) {
      const c = commons.cached;
      if (!c?.date || !c?.source || !c?.path) error("commons.cached: hosted data needs {date, source, path}");
      // The publisher's own written permission counts too, if the README links to it.
      const own = (l) => l.path && readme.includes(l.path) && !/^terms\b|no licen[cs]e|not stated|unknown|unclear|non-?commercial|\b(NC|ND)\b/i.test(l.name);
      if (![].concat(pkg.licenses ?? []).some((l) => own(l) || /^(CC0|CC-BY(-SA)?-\d|PDDL|ODC-BY|ODbL|OGL|US-PD|other-pd|MIT|Apache|BSD|Unicode)/i.test(l.name))) error("licenses: hosted data needs an open licence (SPDX name) or the publisher's own written permission, linked in the README; otherwise host nothing and link");
      if (!/snapshot/i.test(readme)) error('README.md: say under Caveats that our copy is a snapshot with its date');
    }
  }
  return { errors, warnings };
}

/** Web links in Markdown, including ones with a pair of brackets in them. */
export const markdownLinks = (md) => [...md.matchAll(/\]\((https?:(?:[^()\s]|\([^()\s]*\))+)/g)].map((m) => m[1]);

/** Links that do not open: [{url, status}]. */
export async function deadLinks(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, "datapackage.json"), "utf8"));
  const readme = existsSync(join(dir, "README.md")) ? readFileSync(join(dir, "README.md"), "utf8") : "";
  const urls = [...new Set([
    ...[pkg.licenses, pkg.sourceLicenses, pkg.sources].flatMap((l) => [].concat(l ?? []).map((x) => x.path)), pkg.homepage,
    ...markdownLinks(readme),
  ])].filter((u) => /^https?:/.test(u ?? ""));
  const probe = async (url) => {
    try {
      const r = await fetch(url, { headers: { "user-agent": "DataHub (datahub.io)" }, signal: AbortSignal.timeout(20000) });
      await r.body?.cancel();
      return { url, status: r.status };
    } catch (e) { return { url, status: e.cause?.code ?? e.name }; }
  };
  return (await Promise.all(urls.map(probe))).filter((r) => !(r.status >= 200 && r.status < 300));
}

const isEntryPoint = (() => { try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } })();
if (isEntryPoint) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith("--")) ?? ".";
  const r = checkPage(dir);
  if (args.includes("--links")) for (const { url, status } of await deadLinks(dir)) {
    if (status === 404 || status === 410 || status === "ENOTFOUND") r.errors.push(`dead link (${status}): ${url}`);
    else r.warnings.push(`link not confirmed (${status}): ${url}; open it in a browser`);
  }
  if (args.includes("--json")) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`check-page: ${dir}`);
    for (const e of r.errors) console.log(`✗ ${e}`);
    for (const w of r.warnings) console.log(`⚠ ${w}`);
    console.log(`${r.errors.length} error(s), ${r.warnings.length} warning(s)`);
  }
  process.exit(r.errors.length ? 1 : 0);
}
