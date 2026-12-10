#!/usr/bin/env node
// Add the DataHub signature to the chart SVGs of a story package already built or published,
// without rebuilding them (references/signature.mjs; factory-but.18).
//
//   node skills/story/scripts/sign-images.mjs <package-dir> --slug <post-slug> [--url datahub.io/...] [--check]
//
// Signs every top-level *.svg in place: a strip under the chart with the mark, "DataHub" and
// datahub.io/blog/<slug>, sized for where it is shown (X-mobile.svg on a phone, X.svg with such a
// sibling on desktop, any other on every screen). Re-running replaces the strip, so it is safe to
// repeat. Social cards (data-dp-card) have fixed sizes: they are listed, not changed, and need a
// rebuild with the template's card() or compare(). --check writes nothing and exits 1 if any SVG
// would change. A package rebuilt later with an old *-make-charts.mjs loses the signature; story-check
// then fails it, so update that script's template (frame() signs) before rebuilding.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { blogUrl, signSvg } from "../references/signature.mjs";

const isCard = (svg) => /<svg\b[^>]*\sdata-dp-card=/.test(svg.slice(0, 4000));

/** Sign every chart SVG in dir. Returns { signed, unchanged, cards } (file names). */
export function signPackage(dir, { url, check = false }) {
  const files = readdirSync(dir).filter((f) => f.endsWith(".svg")).sort();
  const set = new Set(files);
  const out = { signed: [], unchanged: [], cards: [] };
  for (const f of files) {
    const svg = readFileSync(join(dir, f), "utf8");
    if (isCard(svg)) { out.cards.push(f); continue; }
    const role = /-mobile\.svg$/.test(f) ? "mobile" : set.has(f.replace(/\.svg$/, "-mobile.svg")) ? "desktop" : "only";
    const signed = signSvg(svg.replace(/\n$/, ""), { url, role }) + (svg.endsWith("\n") ? "\n" : "");
    if (signed === svg) { out.unchanged.push(f); continue; }
    if (!check) writeFileSync(join(dir, f), signed);
    out.signed.push(f);
  }
  return out;
}

export function main(args) {
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const dir = args.find((a, i) => !a.startsWith("--") && !["--slug", "--url"].includes(args[i - 1]));
  const url = opt("--url") ?? (opt("--slug") && blogUrl(opt("--slug")));
  if (!dir || !url) {
    console.error("usage: node sign-images.mjs <package-dir> --slug <post-slug> [--url datahub.io/...] [--check]");
    return 2;
  }
  const check = args.includes("--check");
  const r = signPackage(resolve(dir), { url, check });
  console.log(`${check ? "would sign" : "signed"} ${r.signed.length}, already signed ${r.unchanged.length}, crediting ${url}`);
  for (const f of r.signed) console.log(`  ${check ? "unsigned" : "signed"}  ${f}`);
  for (const f of r.cards) console.log(`  card     ${f}: fixed size, rebuild it with card() or compare() to sign it`);
  return check && r.signed.length ? 1 : 0;
}

const isEntryPoint = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (isEntryPoint) process.exit(main(process.argv.slice(2)));
