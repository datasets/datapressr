#!/usr/bin/env node
/**
 * look: pictures of a dataset's charts and page, so you can judge what a reader sees.
 *
 *   node look.mjs preview <dataset dir> [--out <dir>]          before publishing: every view, desktop and phone width
 *   node look.mjs live <core/name | commons/name> [--out <dir>]  after: the live page, then each chart on its own page
 *
 * The preview draws `plot` and `vega-lite` views with the library versions DataHub
 * runs (Plot 0.6.17, Vega 5.25.0, Vega-Lite 5.1.0) and honours only the settings
 * DataHub honours, so a chart that is blank or stacked here is blank or stacked there.
 * Needs network and Chrome (or `npx playwright install chromium`). It prints the
 * paths of the PNGs: open every one and look at it.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const UA = { "user-agent": "DataHub (datahub.io)" };
/** Settings DataHub passes to Plot, per mark. Anything else in a mark is silently dropped. */
const MARK_KEYS = ["x", "y", "x1", "x2", "y1", "y2", "stroke", "fill", "r", "opacity", "strokeOpacity", "fillOpacity", "strokeDasharray"];
const TEXT_KEYS = ["x", "y", "text", "stroke", "fontSize", "textAnchor", "dx", "dy"];
const OTHER_KEYS = ["type", "tip", "sort", "filter", "group", "staticData"];

/** Settings in a `plot` view that DataHub ignores, as "mark 2 (text): fontWeight". */
export function ignoredSettings(spec) {
  const out = [];
  const known = new Set(["marks", "x", "y", "color", "height", "marginLeft", "dateFields", "computed", "filter"]);
  for (const k of Object.keys(spec ?? {})) if (!known.has(k)) out.push(`spec: ${k}`);
  for (const [axis, keys] of [["x", ["label", "tickFormat", "type", "domain"]], ["y", ["label", "tickFormat", "type", "domain", "grid"]]]) {
    for (const k of Object.keys(spec?.[axis] ?? {})) if (!keys.includes(k)) out.push(`${axis} axis: ${k}`);
  }
  for (const [i, m] of (spec?.marks ?? []).entries()) {
    const keys = m.type === "text" ? TEXT_KEYS : MARK_KEYS;
    for (const k of Object.keys(m)) if (![...keys, ...OTHER_KEYS].includes(k)) out.push(`mark ${i + 1} (${m.type}): ${k}`);
  }
  return out;
}

// Runs in the page. Draws one view into `el`; own reading of DataHub's documented view settings.
function drawPlot(el, view, csv, width) {
  const spec = view.spec, ink = "#555555", hue = "#1D6996";
  const isDay = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);
  let rows = Papa.parse(csv, { header: true, dynamicTyping: true, skipEmptyLines: true }).data;
  for (const r of rows) for (const f of spec.dateFields ?? []) if (r[f]) r[f] = new Date(r[f]);
  for (const c of spec.computed ?? []) for (const r of rows) {
    const v = r[c.from];
    if (c.extract === "firstToken") r[c.field] = typeof v === "string" ? v.split(c.separator ?? ",")[0].trim() : v;
    else if (v instanceof Date) r[c.field] = c.extract === "year" ? v.getFullYear() : v.getMonth() + 1;
  }
  const keep = (data, filter) => !filter ? data : data.filter((r) => [].concat(filter).every((f) => {
    const v = r[f.field], as = (x) => (v instanceof Date ? new Date(x) : x);
    if (f.notNull && (v == null || v === "")) return false;
    if (f.eq !== undefined) return String(v).toLowerCase() === String(f.eq).toLowerCase();
    if (f.gte !== undefined) return v >= as(f.gte);
    if (f.lte !== undefined) return v <= as(f.lte);
    return true;
  }));
  rows = keep(rows, spec.filter);
  const marks = (spec.marks ?? []).map((m) => {
    if (m.type === "band") return Plot.rect([{}], { x1: () => new Date(m.x1), x2: () => new Date(m.x2), fill: m.fill ?? "#f0f0f0", fillOpacity: m.fillOpacity ?? 0.35 });
    let data = m.staticData ? m.staticData.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, isDay(v) ? new Date(v) : v]))) : rows;
    if (m.type === "text") {
      // DataHub does not apply `filter` to text marks: every row gets a label.
      return Plot.text(data, { x: m.x, y: m.y, text: m.text ?? "", fill: m.stroke ?? ink, fontSize: m.fontSize ?? 11, textAnchor: m.textAnchor ?? "middle", dx: m.dx, dy: m.dy });
    }
    if (!m.staticData) data = keep(data, m.filter);
    const o = m.staticData ? {} : { clip: true };
    for (const k of MARK_KEYS) if (m[k] !== undefined) o[k] = m[k];
    if (typeof m.sort === "string") {
      const down = m.sort.startsWith("-"), f = m.sort.replace(/^-/, "");
      if (m.type === "barX") o.sort = { y: down ? "x" : "-x" };
      else if (m.type === "barY") o.sort = { x: down ? "y" : "-y" };
      else data = d3.sort(data, (a, b) => (down ? d3.descending : d3.ascending)(a[f], b[f]));
    } else if (m.sort && typeof m.sort === "object") o.sort = m.sort;
    if (!o.stroke && !o.fill) o[m.type === "line" || m.type === "dot" ? "stroke" : "fill"] = hue;
    return Plot[m.type](data, m.group === "count" ? Plot.groupX({ y: "count" }, o) : o);
  });
  const has = (t, k) => (spec.marks ?? []).some((m) => m.type === t && m[k] !== undefined);
  const coloured = (spec.marks ?? []).some((m) => [m.stroke, m.fill].some((c) => typeof c === "string" && !c.startsWith("#")));
  const years = new Set((spec.computed ?? []).filter((c) => c.extract === "year").map((c) => c.field));
  const axis = (k, band) => {
    const s = spec[k] ?? {}, type = s.type ?? (band ? "band" : undefined);
    const tickFormat = s.tickFormat ?? ((spec.marks ?? []).some((m) => years.has(m[k])) ? String : undefined);
    return { label: s.label ?? null, tickFormat, tickSize: 3, ...(type && { type }), ...(s.domain && { domain: s.domain }) };
  };
  const x = axis("x", has("barY", "x")), y = axis("y", has("barX", "y"));
  el.append(Plot.plot({
    width, height: spec.height ?? 320, marginLeft: spec.marginLeft ?? 60, marginBottom: 40,
    style: { fontFamily: "inherit", fontSize: "13px", color: ink, overflow: "visible", background: "transparent" }, x, y,
    ...(coloured && { color: { legend: spec.color?.legend ?? true, range: spec.color?.range ?? ["#1D6996", "#0F8554", "#E17C05", "#CC503E", "#94346E", "#6F4070", "#994E95", "#38A6A5", "#EDAD08", "#73AF48", "#5F4690", "#666666"] } }),
    marks: [...(spec.y?.grid === false ? [] : [Plot.gridY({ stroke: "#e5e5e5" })]), Plot.axisX({ color: ink, tickFormat: x.tickFormat }), Plot.axisY({ color: ink, tickFormat: y.tickFormat }), ...marks],
  }));
}

/** A standalone page drawing every view of a datapackage. */
export function previewHtml(pkg, csvs, width) {
  const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
  const cdn = "https://cdn.jsdelivr.net/npm";
  return `<!doctype html><meta charset="utf-8"><style>body{font:16px "IBM Plex Sans",system-ui,sans-serif;margin:16px;width:${width}px;color:#111827}section{border:1px solid #e5e7eb;padding:16px;margin:0 0 24px}h1{font-size:28px}h3{font-size:18px;font-weight:500;margin:0 0 12px}p{color:#4b5563;font-size:14px}.bad{color:#b91c1c;font-weight:700}.w{width:100%}</style>
<h1></h1><p id="d"></p><main></main>
${[`d3@7`, `@observablehq/plot@0.6.17`, `papaparse@5.5.3/papaparse.min.js`, `vega@5.25.0`, `vega-lite@5.1.0`, `vega-embed@6.22.2`].map((p) => `<script src="${cdn}/${p}"></script>`).join("\n")}
<script>const MARK_KEYS=${json(MARK_KEYS)};${drawPlot.toString()}
const pkg=${json({ title: pkg.title, description: pkg.description, views: pkg.views })}, csvs=${json(csvs)};
document.querySelector("h1").textContent=pkg.title; document.querySelector("#d").textContent=pkg.description;
pkg.views.forEach(async (view,i)=>{const s=document.createElement("section");s.innerHTML="<h3></h3><p></p><div class=w></div>";document.querySelector("main").append(s);
 s.children[0].textContent=view.title;s.children[1].textContent=view.description??"";const el=s.children[2];
 const bad=(m)=>{const b=document.createElement("div");b.className="bad";b.textContent=m;s.append(b)};
 try{ if(csvs[i]==null) return bad("CHART ERROR: no local CSV for this view's resource");
  if(view.specType==="plot") drawPlot(el,view,csvs[i],el.clientWidth);
  else if(view.specType==="vega-lite") await vegaEmbed(el,{...view.spec,data:{name:"table",values:csvs[i],format:{type:"csv"}},width:view.spec.width??"container",height:view.spec.height??300},{actions:false,renderer:"svg"});
  else return bad("Preview draws plot and vega-lite views only; check this "+view.specType+" view on the live page");
  if(!el.querySelector("svg path[d]:not([d='']), svg rect, svg circle")) bad("NOTHING DRAWN");
 }catch(e){bad("CHART ERROR: "+e.message)}});</script>`;
}

const run = promisify(execFile);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let i = 1; ; i++) {
    try { return await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) }); }
    catch (e) { if (i === 3) throw new Error(`could not reach ${url}: ${e.cause?.code ?? e.message}`); await sleep(1500 * i); }
  }
}

async function shoot(url, png, { width, height, full, wait = 4000 }) {
  const base = ["-y", "playwright@1", "screenshot", `--viewport-size=${width},${height}`, `--wait-for-timeout=${wait}`, ...(full ? ["--full-page"] : [])];
  let last;
  for (const extra of [["--channel=chrome"], []]) {
    try { await run("npx", [...base, ...extra, url, png], { timeout: 60000 }); return png; }
    catch (e) { last = e; }
  }
  throw new Error(`screenshot of ${url} failed. Install Chrome, or run: npx playwright install chromium\n${String(last.stderr ?? last.message).slice(0, 400)}`);
}

/** One browser at a time: each needs a few hundred MB of memory. */
async function shootAll(jobs) {
  const done = [];
  for (const job of jobs) done.push(await shoot(...job));
  return done;
}

async function main() {
  const [mode, target, ...rest] = process.argv.slice(2);
  if (!["preview", "live"].includes(mode) || !target) { console.error("usage: look.mjs preview <dataset dir> | live <core/name>  [--out <dir>]"); process.exit(2); }
  const o = rest.indexOf("--out");
  const slug = mode === "live" ? target.replace(/^https?:\/\/datahub\.io\//, "").replace(/\/$/, "") : basename(resolve(target));
  const out = o >= 0 ? resolve(rest[o + 1]) : join(tmpdir(), "look", slug.replaceAll("/", "-"));
  mkdirSync(out, { recursive: true });
  const jobs = [];
  if (mode === "preview") {
    const pkg = JSON.parse(readFileSync(join(target, "datapackage.json"), "utf8"));
    if (!pkg.views?.length && pkg.commons) { console.log("No chart to draw: right for an entry that only links to its source."); process.exit(0); }
    if (!pkg.views?.length) { console.error("No `views` in datapackage.json: the page would have no chart."); process.exit(1); }
    const csvs = pkg.views.map((v) => {
      const name = [].concat(v.resourceName ?? v.resources ?? [])[0];
      const path = pkg.resources.find((r) => r.name === name)?.path;
      return path && existsSync(join(target, path)) ? readFileSync(join(target, path), "utf8") : null;
    });
    for (const v of pkg.views) if (v.specType === "plot") for (const s of ignoredSettings(v.spec)) console.log(`⚠ ${v.name}: DataHub ignores ${s}`);
    for (const [label, width] of [["desktop", 1110], ["phone", 340]]) {
      const html = join(out, `${label}.html`);
      writeFileSync(html, previewHtml(pkg, csvs, width));
      jobs.push([pathToFileURL(html).href, join(out, `preview-${label}.png`), { width: width + 48, height: 600, full: true }]);
    }
  } else {
    const url = `https://datahub.io/${slug}`;
    const res = await get(url);
    if (res.status !== 200) { console.error(`${url} returns HTTP ${res.status}`); process.exit(1); }
    const pkg = await get(`${url}/_r/-/datapackage.json`).then((r) => (r.ok ? r.json() : {}));
    jobs.push([url, join(out, "live-page.png"), { width: 1280, height: 1500, wait: 7000 }]);
    (pkg.views ?? []).forEach((_, i) => {
      jobs.push([`${url}/v/${i}`, join(out, `live-chart-${i + 1}.png`), { width: 1000, height: 800, wait: 7000 }]);
      jobs.push([`${url}/v/${i}`, join(out, `live-chart-${i + 1}-phone.png`), { width: 390, height: 900, wait: 7000 }]);
    });
    jobs.push([url, join(out, "live-whole-page.png"), { width: 1000, height: 1500, wait: 7000, full: true }]);
    if (!pkg.views?.length) console.log("⚠ the live datapackage.json has no views: the page has no chart");
  }
  const shots = await shootAll(jobs);
  console.log(`Open each of these and look at it:\n${shots.join("\n")}`);
  if (mode === "live") {
    const r = await fetch(`https://datahub.io/${slug}/_r/-/README.md`, { headers: { "user-agent": "DataHub (datahub.io)" } }).catch(() => null);
    if (r?.ok) writeFileSync(join(out, "live-README.md"), await r.text());
    console.log(r?.ok ? `Then read ${join(out, "live-README.md")} to the end: it is what the page shows. live-whole-page.png is for the layout only.` : `Then read the README at https://datahub.io/${slug} to the end.`);
  }
}

const isEntryPoint = (() => { try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } })();
if (isEntryPoint) await main().catch((e) => { console.error(e.message); process.exit(1); });
