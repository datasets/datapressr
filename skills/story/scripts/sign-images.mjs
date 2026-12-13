#!/usr/bin/env node
// Add the DataHub signature to the chart SVGs of a story package already built or published,
// without rebuilding them (references/signature.mjs; factory-but.18).
//
//   node skills/story/scripts/sign-images.mjs <package-dir> [--slug <post-slug> | --url datahub.io/...] [--check] [--only-signed]
//
// Signs every top-level *.svg in place: a strip under the chart with the mark, "DataHub" and the
// page's link (datahub.io/blog/<slug>; shorter where it doesn't fit), sized for where it is shown
// (X-mobile.svg on a phone, X.svg with such a sibling on desktop, any other on every screen). An SVG
// that already has a signature drawn inside it (a social card, a compare card) gets it replaced in
// place, found by data-dh-signature, at the same spot and size. Without --slug or --url, each SVG
// keeps the link its signature already records (data-dh-signature), else gets "datahub.io".
// Re-running changes nothing, so it is safe to repeat; it also replaces a stretched (textLength)
// signature. An SVG that already has a strip keeps its text size and strip colour. --only-signed
// leaves SVGs with no signature alone (for re-signing a folder that also holds other images).
// --check writes nothing and exits 1 if any SVG would change. It also exits 1 when a
// changed SVG has a PNG beside it: re-render that PNG. A package rebuilt later with an old
// signature.mjs gets the old signature back; copy the current one beside its make-charts script.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { blogUrl, resignInPlace, signSvg } from "../references/signature.mjs";

const isCard = (svg) => /<svg\b[^>]*\sdata-dp-card=/.test(svg.slice(0, 4000));
// A signature drawn inside the SVG (no strip): cards, and anything built with signature().
const inside = (svg) => /<g\b[^>]*\sdata-dh-signature\s*=/.test(svg) && !/<g\b[^>]*\sdata-dh-strip\s*=/.test(svg);

// An existing strip signature's text size and strip colour, so re-signing changes nothing else.
function kept(svg) {
  const g = svg.match(/<g\b[^>]*\sdata-dh-strip\s*=[^>]*>[\s\S]*?<\/g>/)?.[0];
  if (!g) return {};
  const size = Math.min(...[...g.matchAll(/<text\b[^>]*\sfont-size="([\d.]+)"/g)].map((m) => Number(m[1])));
  const bg = g.match(/<rect\b[^>]*\sfill="([^"]+)"/)?.[1];
  return { ...(Number.isFinite(size) && { size }), ...(bg && { bg }) };
}

/** Sign every SVG in dir. Returns { signed, unchanged, cards, pngs } (file names; cards lists
 * fixed-size cards with no signature to replace, which need a rebuild; pngs are now stale). */
export function signPackage(dir, { url, check = false, onlySigned = false } = {}) {
  const files = readdirSync(dir).filter((f) => f.endsWith(".svg")).sort();
  const set = new Set(files);
  const out = { signed: [], unchanged: [], cards: [], pngs: [] };
  for (const f of files) {
    const svg = readFileSync(join(dir, f), "utf8");
    let signed;
    if (onlySigned && !/\sdata-dh-signature\s*=/.test(svg)) continue;
    if (inside(svg)) signed = resignInPlace(svg, { url });
    else if (isCard(svg)) { out.cards.push(f); continue; }
    else {
      const role = /-mobile\.svg$/.test(f) ? "mobile" : set.has(f.replace(/\.svg$/, "-mobile.svg")) ? "desktop" : "only";
      signed = signSvg(svg.replace(/\n$/, ""), { url, role, ...kept(svg) }) + (svg.endsWith("\n") ? "\n" : "");
    }
    if (signed === svg) { out.unchanged.push(f); continue; }
    if (!check) writeFileSync(join(dir, f), signed);
    out.signed.push(f);
    // story-check passes a PNG through its same-name SVG, so a PNG left over from before is stale.
    if (existsSync(join(dir, f.replace(/\.svg$/, ".png")))) out.pngs.push(f.replace(/\.svg$/, ".png"));
  }
  return out;
}

export function main(args) {
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const dir = args.find((a, i) => !a.startsWith("--") && !["--slug", "--url"].includes(args[i - 1]));
  if (!dir) {
    console.error("usage: node sign-images.mjs <package-dir> [--slug <post-slug> | --url datahub.io/...] [--check] [--only-signed]");
    return 2;
  }
  const url = opt("--url") ?? (opt("--slug") ? blogUrl(opt("--slug")) : undefined);
  const check = args.includes("--check");
  const r = signPackage(resolve(dir), { url, check, onlySigned: args.includes("--only-signed") });
  console.log(`${check ? "would sign" : "signed"} ${r.signed.length}, already signed ${r.unchanged.length}, crediting ${url ?? "the link each signature records"}`);
  for (const f of r.signed) console.log(`  ${check ? "unsigned" : "signed"}  ${f}`);
  for (const f of r.pngs) console.log(`  stale    ${f}: its SVG changed; re-render it from the signed SVG (story-check can't see inside a PNG)`);
  for (const f of r.cards) console.log(`  card     ${f}: fixed size and no signature to replace; rebuild it with card() or compare() to sign it`);
  return (check && r.signed.length) || r.pngs.length ? 1 : 0;
}

const isEntryPoint = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (isEntryPoint) process.exit(main(process.argv.slice(2)));
