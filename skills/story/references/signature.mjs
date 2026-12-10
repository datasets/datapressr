// The DataHub signature: burned into every static chart and card we publish, so a copy, crop or
// screenshot still credits DataHub. One line, bottom right, quiet grey: the DataHub mark, "DataHub",
// a dot, then the page URL (datahub.io/blog/<slug>). The same look as the interactive charts on
// datahub.io (datahub-next lib/chart-credit.ts, PR #1025): 12 px text, a 15 px mark, 6 px gaps.
//
//   import { signSvg, signature, blogUrl } from "./signature.mjs";
//   signSvg(svg, { url: blogUrl(slug), role: "desktop" })  // adds a strip under any standalone SVG
//   signature({ right, cy, size, url })                     // the <g> alone, for fixed-size cards
//
// Copy this file next to <slug>-make-charts.mjs (the template and compare-template import it).
// Dependency-free. No text measuring in Node, so each text carries textLength with
// lengthAdjust="spacingAndGlyphs": the browser fits it to the width computed here, squeezing a wider
// fallback font rather than overlapping its letters, so the layout holds in any font. story-check fails a chart or card
// without the signature (svg-design.mjs, check "signature"). Re-sign published SVGs with
// scripts/sign-images.mjs.

export const SIGNATURE_ATTR = "data-dh-signature";
export const SIGNATURE = {
  name: "#374151", // "DataHub"
  url: "#6b7280", // the page URL (4.8:1 on white)
  dot: "#c4c7cc", // the separator
  mark: 1.25, // mark size, in units of the text size (15 / 12)
  gap: 0.5, // 6 / 12
  family: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
};
// The DataHub small-size mark (datahub-next public/assets/datahub-mark.svg): a black square with
// DATA / HUB in white, outlined, on a 100 x 100 grid.
export const MARK_PATH = "M6.55 21.97H15.23Q17.51 21.97 19.39 22.69Q21.27 23.42 22.59 24.85Q23.91 26.29 24.63 28.45Q25.36 30.61 25.36 33.48Q25.36 36.35 24.63 38.52Q23.91 40.68 22.59 42.11Q21.27 43.55 19.39 44.27Q17.51 45 15.23 45H6.55ZM15.23 40.55Q17.47 40.55 18.76 39.29Q20.05 38.04 20.05 35.27V31.7Q20.05 28.93 18.76 27.67Q17.47 26.42 15.23 26.42H11.57V40.55Z M45.24 45 43.59 39.52H35.9L34.25 45H29.17L36.76 21.97H42.96L50.45 45ZM39.8 26.52H39.63L37.09 35.27H42.37Z M64.76 26.42V45H59.74V26.42H53.51V21.97H71V26.42Z M90.12 45 88.47 39.52H80.78L79.13 45H74.05L81.64 21.97H87.84L95.33 45ZM84.67 26.52H84.51L81.97 35.27H87.25Z M30.43 73.56H21.65V83H16.64V59.97H21.65V69.14H30.43V59.97H35.45V83H30.43Z M46.78 59.97V74.09Q46.78 76.53 47.74 77.74Q48.7 78.94 50.94 78.94Q53.18 78.94 54.14 77.74Q55.1 76.53 55.1 74.09V59.97H59.98V73.56Q59.98 76.1 59.5 77.97Q59.03 79.83 57.94 81.04Q56.85 82.24 55.13 82.82Q53.42 83.4 50.94 83.4Q48.47 83.4 46.75 82.82Q45.03 82.24 43.94 81.04Q42.86 79.83 42.38 77.97Q41.9 76.1 41.9 73.56V59.97Z M66.43 59.97H77.62Q80.49 59.97 82.09 61.58Q83.69 63.2 83.69 65.87Q83.69 67.19 83.34 68.12Q83 69.04 82.42 69.63Q81.84 70.23 81.07 70.51Q80.29 70.79 79.4 70.82V71.02Q80.23 71.02 81.13 71.32Q82.04 71.61 82.8 72.26Q83.56 72.9 84.07 73.93Q84.58 74.95 84.58 76.43Q84.58 77.79 84.14 78.99Q83.69 80.19 82.9 81.09Q82.11 81.98 81.02 82.49Q79.93 83 78.64 83H66.43ZM71.45 78.78H77.22Q78.21 78.78 78.79 78.23Q79.37 77.69 79.37 76.7V75.58Q79.37 74.58 78.79 74.04Q78.21 73.5 77.22 73.5H71.45ZM71.45 69.4H76.43Q77.42 69.4 77.98 68.84Q78.54 68.28 78.54 67.29V66.3Q78.54 65.31 77.98 64.75Q77.42 64.19 76.43 64.19H71.45Z";

/** The page a story's images credit. Always the canonical domain, never a preview or staging host. */
export const blogUrl = (slug) => `datahub.io/blog/${slug}`;
export const datasetUrl = (publication, name) => `datahub.io/${publication}/${name}`;

// Advance widths in 1/1000 em (Helvetica metrics, close to system sans). Only used to lay the
// line out: textLength makes the browser hit these widths whatever the font.
const W400 = { " ": 278, "!": 278, "-": 333, ".": 278, "/": 278, ":": 278, _: 556, "·": 278, I: 278, J: 500, M: 833, W: 944, f: 278, i: 222, j: 222, l: 222, m: 833, r: 333, t: 278, w: 722, c: 500, k: 500, s: 500, v: 500, x: 500, y: 500, z: 500 };
const UPPER = { A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, K: 667, L: 556, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, X: 667, Y: 667, Z: 611 };
/** Estimated width of `text` at `size` px; weight 500 is set a little wider. */
export function textWidth(text, size, weight = 400) {
  let w = 0;
  for (const ch of String(text)) w += W400[ch] ?? UPPER[ch] ?? 556;
  return (w / 1000) * size * (weight >= 500 ? 1.04 : 1);
}

/** Width of the whole signature line (mark to the end of the URL) at text size `size`. */
export function signatureWidth(url, size) {
  const g = SIGNATURE.gap * size;
  return SIGNATURE.mark * size + g + textWidth("DataHub", size, 500) + g + textWidth("·", size) + g + textWidth(url, size);
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v) => String(Math.round(v * 10) / 10);

// Squeeze the text at most this much (textLength, spacingAndGlyphs) to fit a long URL in `maxWidth`.
const MAX_SQUEEZE = 0.85;

/**
 * The signature as an SVG <g>, its URL ending at x = `right`, centred on y = `cy`. With `maxWidth`,
 * a line wider than that is squeezed to fit (to 85%; it throws beyond that). `stacked` sets it on
 * two right-aligned lines, the mark and "DataHub" over the URL, for a long URL on a narrow chart.
 * `strip` ({ x, y, w, h, fill }) paints a background band under it (signSvg uses this).
 */
export function signature({ right, cy, size = 12, url, family = SIGNATURE.family, strip, maxWidth = Infinity, stacked = false }) {
  if (!/^datahub\.io\/\S+/.test(url ?? "")) throw new Error(`signature: url must be a datahub.io page, e.g. "datahub.io/blog/<slug>" (got ${url})`);
  const g = SIGNATURE.gap * size;
  const m = SIGNATURE.mark * size;
  const parts = [
    { s: url, fill: SIGNATURE.url, weight: 400 },
    { s: "·", fill: SIGNATURE.dot, weight: 400 },
    { s: "DataHub", fill: SIGNATURE.name, weight: 500 },
  ];
  const base = cy + size * 0.35; // the x-height sits on the mark's centre line
  const text = (p, x, y, w) => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${p.weight}" fill="${p.fill}" textLength="${n(w)}" lengthAdjust="spacingAndGlyphs">${esc(p.s)}</text>`;
  const texts = [];
  let x = right;
  if (stacked) {
    // Line 1: mark and "DataHub", line 2: the URL, both ending at `right`; cy is line 1's centre.
    const wu = textWidth(url, size) * Math.min(1, maxWidth / textWidth(url, size));
    if (wu / textWidth(url, size) < MAX_SQUEEZE) throw new Error(`signature: ${url} is too long for ${Math.round(maxWidth)} px at ${size} px, even on its own line`);
    texts.push(text(parts[0], right - wu, base + size * 1.4, wu));
    const wn = textWidth("DataHub", size, 500);
    x -= wn;
    texts.unshift(text(parts[2], x, base, wn));
    x -= g;
  } else {
    const natural = parts.reduce((t, p) => t + textWidth(p.s, size, p.weight), 0);
    const squeeze = Math.min(1, (maxWidth - m - 3 * g) / natural);
    if (squeeze < MAX_SQUEEZE) throw new Error(`signature: ${url} is too long for ${Math.round(maxWidth)} px at ${size} px`);
    for (const p of parts) {
      const w = textWidth(p.s, size, p.weight) * squeeze;
      x -= w;
      texts.unshift(text(p, x, base, w));
      x -= g;
    }
  }
  const mark = `<svg x="${n(x - m)}" y="${n(cy - m / 2)}" width="${n(m)}" height="${n(m)}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#000000"/><path fill="#ffffff" d="${MARK_PATH}"/></svg>`;
  const band = strip ? `<rect x="${n(strip.x)}" y="${n(strip.y)}" width="${n(strip.w)}" height="${n(strip.h)}" fill="${strip.fill ?? "#ffffff"}"/>` : "";
  const stripAttr = strip ? ` data-dh-strip="${n(strip.h)}"` : "";
  // Reset what a chart's root can pass down (Plot sets text-anchor="middle" on its <svg>).
  const reset = `text-anchor="start" letter-spacing="0" word-spacing="0" font-style="normal" dominant-baseline="auto"`;
  return `<g class="dh-signature" ${SIGNATURE_ATTR}="${esc(url)}"${stripAttr} font-family="${esc(family)}" ${reset} aria-hidden="true">${band}${mark}${texts.join("")}</g>`;
}

// Device widths the story checks assume (svg-design.mjs): a desktop column of 720 px and a phone
// column of ~326 px. A chart wider than its column is scaled down, and the signature with it.
const DESKTOP_PX = 720;
const PHONE_PX = 326;
const MIN_PX = 11.5; // rendered; story-check's floor is 11

/**
 * Text size for a signature on a chart `width` units wide, shown as `role`: "desktop" (has a
 * -mobile sibling), "mobile", or "only" (one SVG on every screen, so sized for the phone).
 * 12 at desktop size (the datahub.io charts), larger when the chart is scaled down.
 */
export function signatureSize(width, role = "only") {
  const shown = Math.min(width, role === "desktop" ? DESKTOP_PX : PHONE_PX);
  return Math.max(12, Math.ceil(((MIN_PX * width) / shown) * 2) / 2);
}

const ROOT = /<svg\b[^>]*>/;
const attr = (tag, k) => tag.match(new RegExp(`\\s${k}\\s*=\\s*["']([^"']*)["']`))?.[1];
const setAttr = (tag, k, v) => (attr(tag, k) != null ? tag.replace(new RegExp(`(\\s${k}\\s*=\\s*["'])[^"']*(["'])`), `$1${v}$2`) : tag.replace(/^<svg\b/, `<svg ${k}="${v}"`));
// A signature group, in any attribute order or quoting (it holds no nested <g>).
const GROUP = /<g\b[^>]*\sdata-dh-signature\s*=[^>]*>[\s\S]*?<\/g>/;
const STRIP = /\sdata-dh-strip\s*=\s*["']([\d.]+)["']/;
const UNITS = /^\s*[\d.]+\s*(px)?\s*$/; // unitless or px: anything else (cm, em, %) is not grown

/** The root's viewBox [x, y, w, h], from viewBox or numeric width/height. */
function viewBoxOf(tag) {
  const vb = (attr(tag, "viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) return vb;
  const w = parseFloat(attr(tag, "width")), h = parseFloat(attr(tag, "height"));
  if (w > 0 && h > 0 && UNITS.test(attr(tag, "width")) && UNITS.test(attr(tag, "height"))) return [0, 0, w, h];
  throw new Error("signSvg: the root <svg> needs a viewBox or numeric width and height");
}

/** Grow (or with a negative dh, shrink) the root canvas by dh units at the bottom. */
function growRoot(svg, dh) {
  let tag = svg.match(ROOT)[0];
  const [x, y, w, h] = viewBoxOf(tag);
  const hAttr = attr(tag, "height");
  if (hAttr != null && !UNITS.test(hAttr) && !/%/.test(hAttr)) throw new Error(`signSvg: can't grow a root height in "${hAttr}"; use px or a viewBox`);
  if (hAttr != null && UNITS.test(hAttr)) tag = setAttr(tag, "height", n(parseFloat(hAttr) + dh * (parseFloat(hAttr) / h)));
  tag = setAttr(tag, "viewBox", `${n(x)} ${n(y)} ${n(w)} ${n(h + dh)}`);
  return svg.replace(ROOT, tag);
}

/** Remove a strip signature added by signSvg (and the strip). Leaves other SVGs, and signatures
 * drawn inside a card (no strip), unchanged. */
export function unsignSvg(svg) {
  const g = svg.match(GROUP);
  const strip = Number(g?.[0].match(STRIP)?.[1] ?? 0);
  if (!strip) return svg;
  return growRoot(svg.replace(GROUP, ""), -strip);
}

/**
 * Sign a standalone chart SVG: add a band at the bottom with the signature, right-aligned. Idempotent
 * (an earlier strip signature is replaced). Keeps the root's attributes, title and desc, so the
 * chart's own checks still apply. Not for fixed-size cards: build those with the signature inside.
 * opts: url (required), role ("desktop" | "mobile" | "only", for the size), size (override), bg.
 */
export function signSvg(svg, { url, role = "only", size, bg = "#ffffff" } = {}) {
  const tag = svg.match(ROOT)?.[0];
  if (!tag) throw new Error("signSvg: no <svg> root");
  if (/\sdata-dp-card=/.test(tag)) throw new Error("signSvg: this is a social card (fixed size); rebuild it with card() or compare(), which draw the signature inside");
  const own = svg.match(GROUP)?.[0];
  if (own && !STRIP.test(own)) throw new Error("signSvg: the SVG already carries a signature drawn inside it");
  const clean = unsignSvg(svg);
  const [x, y, w, h] = viewBoxOf(clean.match(ROOT)[0]); // after unsigning: the chart alone
  const s = size ?? signatureSize(w, role);
  const pad = Math.max(8, s * 0.75);
  // One line; on two (mark and name over the URL) when the URL is too long for the chart's width.
  const sign = (stacked) => {
    const stripH = Math.round(s * (stacked ? 3.8 : 2.4));
    return { stripH, g: signature({ right: x + w - pad, cy: y + h + s * 1.1, size: s, url, maxWidth: w - 2 * pad, stacked, strip: { x, y: y + h, w, h: stripH, fill: bg } }) };
  };
  let line;
  try { line = sign(false); } catch { line = sign(true); }
  const { stripH, g } = line;
  const end = clean.lastIndexOf("</svg>");
  return growRoot(clean.slice(0, end) + g + clean.slice(end), stripH);
}
