#!/usr/bin/env node
// Motion chart: any CSV with two measures and time -> MP4, GIF, stills and a page with a slider.
//   node build.mjs <spec.json> --out <dir> [--only mp4,gif,stills,html] [--stills 1950,1990,2023]
// Needs ffmpeg on the PATH and `npm install` in this folder (one package, @resvg/resvg-js).
// The spec's fields are described in ../../references/motion-chart.md.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { motionChart, card } from "./core.mjs";
import { signature } from "../../references/signature.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
if (!args[0] || args[0].startsWith("--")) { console.error("usage: node build.mjs <spec.json> --out <dir> [--only mp4,gif,stills,html] [--stills 1950,1990,2023]"); process.exit(2); }
const specPath = resolve(args[0]), spec = JSON.parse(readFileSync(specPath, "utf8")), out = resolve(opt("out", "."));
const only = new Set(opt("only", "mp4,gif,stills,html").split(","));
mkdirSync(out, { recursive: true });

/** Minimal CSV reader: quoted fields, commas and newlines inside quotes. */
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

function load(from, to) {
  const c = spec.columns, rows = parseCsv(readFileSync(resolve(dirname(specPath), spec.csv), "utf8"));
  for (const k of ["name", "group", "time", "x", "y", "size"]) if (!(c[k] in rows[0])) throw new Error(`columns.${k}: no column "${c[k]}" in ${spec.csv}`);
  const inside = rows.filter((r) => +r[c.time] >= from && +r[c.time] <= to);
  const times = [...new Set(inside.map((r) => +r[c.time]))].sort((a, b) => a - b), ix = new Map(times.map((t, i) => [t, i])), items = new Map();
  const num = (v) => (v === "" || v == null || !Number.isFinite(+v) ? null : +v);
  let projectionFrom = null;
  for (const r of inside) {
    const id = r[c.id ?? c.name];
    if (!items.has(id)) items.set(id, { id, name: spec.names?.[r[c.name]] ?? r[c.name], group: r[c.group], x: times.map(() => null), y: times.map(() => null), size: times.map(() => null) });
    const it = items.get(id), i = ix.get(+r[c.time]);
    if (it.x[i] != null) throw new Error(`two rows for ${id} in ${r[c.time]}`);
    it.x[i] = num(r[c.x]); it.y[i] = num(r[c.y]); it.size[i] = num(r[c.size]);
    if (c.status && r[c.status] === (spec.projectionValue ?? "projection")) projectionFrom = Math.min(projectionFrom ?? Infinity, +r[c.time]);
  }
  return { times, projectionFrom, items: [...items.values()] };
}

const FONTS = [spec.font, "/System/Library/Fonts/Helvetica.ttc", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"].filter((f) => f && existsSync(f));
const { from, to, sliderTo = to } = spec.time, v = { secondsPerStep: 0.25, holdStart: 1.2, holdEnd: 3.5, ...spec.video };
const made = [];

if (["mp4", "gif", "stills"].some((k) => only.has(k))) {
  const { Resvg } = await import("@resvg/resvg-js");
  if (!FONTS.length) throw new Error("no font found: set spec.font to a Helvetica, Arial or Liberation Sans file");
  const data = load(from, to), chart = motionChart(data, spec), step = data.times[1] - data.times[0];
  const sign = signature({ right: 1036, cy: 1320, size: 26, url: spec.url, maxWidth: 980 });
  const draw = (t) => new Resvg(card(chart, spec, t, { signature: sign }), { font: { loadSystemFonts: false, fontFiles: FONTS, defaultFontFamily: "Helvetica" } }).render();
  const run = (a) => { const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...a], { stdio: ["pipe", "inherit", "inherit"] }); return p; };
  const done = async (p) => { const [code] = await once(p, "exit"); if (code) throw new Error(`ffmpeg exited with ${code}`); };
  if (only.has("stills")) for (const y of opt("stills", `${from},${Math.round((from + to) / 2)},${to}`).split(",")) {
    const f = join(out, `${spec.slug}-${y}.png`); writeFileSync(f, draw(+y).asPng()); made.push(f);
  }
  const fps = v.fps ?? 30, moving = Math.round(((to - from) / step) * v.secondsPerStep * fps), mp4 = join(out, `${spec.slug}.mp4`);
  if (only.has("mp4")) {
    const p = run(["-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1080x1350", "-r", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
    const total = Math.round(v.holdStart * fps) + moving + Math.round(v.holdEnd * fps);
    let frozen = null, frozenAt = null;
    for (let n = 0; n < total; n++) {
      const k = Math.min(1, Math.max(0, (n - Math.round(v.holdStart * fps)) / moving)), t = from + k * (to - from);
      if (frozenAt !== t) { frozen = draw(t).pixels; frozenAt = t; }
      if (!p.stdin.write(frozen)) await once(p.stdin, "drain");
    }
    p.stdin.end(); await done(p); made.push(mp4);
  }
  if (only.has("gif")) {
    if (!existsSync(mp4)) throw new Error("the GIF is made from the MP4: build that first");
    const g = join(out, `${spec.slug}.gif`), p = run(["-i", mp4, "-vf", `fps=${v.gifFps ?? 10},scale=${v.gifWidth ?? 600}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, "-loop", "0", g]);
    p.stdin.end(); await done(p); made.push(g);
  }
}

if (only.has("html")) {
  const data = load(from, sliderTo), dp = { x: spec.x.decimals ?? 1, y: spec.y.decimals ?? 2 };
  const cut = (a, d) => a.map((n) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d));
  // zones are counted on full-precision values, before the page's rounding
  const full = motionChart(data, spec);
  const tallies = data.times.map((t) => full.tally(t).map((n) => Math.round(n * 100) / 100));
  const small = { ...data, items: data.items.map((it) => ({ ...it, x: cut(it.x, dp.x), y: cut(it.y, dp.y), size: it.size.map((n) => (n == null ? null : Number(n.toPrecision(4)))) })), tallies };
  const { csv, columns, video, font, names, ...pageSpec } = spec;
  const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
  const core = readFileSync(join(here, "core.mjs"), "utf8").replace(/^export /gm, "");
  const html = readFileSync(join(here, "slider.html"), "utf8")
    .replace("/*CORE*/", () => core).replace("/*SPEC*/null", () => json(pageSpec)).replace("/*DATA*/null", () => json(small))
    .replaceAll("%TITLE%", () => spec.title.replace(/&/g, "&amp;").replace(/</g, "&lt;")).replace("%SIGNATURE%", () => signature({ right: 300, cy: 11, size: 12, url: spec.url, maxWidth: 296 }));
  const f = join(out, `${spec.slug}-slider.html`); writeFileSync(f, html); made.push(f);
}
for (const f of made) console.log(`${(statSync(f).size / 1e6).toFixed(2)} MB  ${f}`);
