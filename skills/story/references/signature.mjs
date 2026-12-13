// The DataHub signature: burned into every static chart and card we publish, so a copy, crop or
// screenshot still credits DataHub. One line, bottom right: the DataHub mark, "DataHub", a dot, then
// the page's link (datahub.io/blog/<slug>), the same line as the interactive charts on datahub.io
// (datahub-next lib/chart-credit.ts): 12 px text, a 15 px mark, 6 px gaps.
//
//   import { signSvg, signature, blogUrl } from "./signature.mjs";
//   signSvg(svg, { url: blogUrl(slug), role: "desktop" })  // adds a strip under any standalone SVG
//   signature({ right, cy, size, url, maxWidth })           // the <g> alone, for fixed-size cards
//
// Copy this file next to <slug>-make-charts.mjs (the template and compare-template import it).
// Dependency-free. Nothing is stretched: each text is right-aligned (text-anchor="end") at an edge
// computed from Helvetica metrics, the signature's font, so the link always ends exactly at `right`.
// When the whole line is wider than maxWidth, "DataHub ·" goes first, then the link shortens to
// "datahub.io"; data-dh-signature always records the full link. story-check fails a chart or card
// without the signature (svg-design.mjs, check "signature"). Re-sign built or published SVGs and
// cards with scripts/sign-images.mjs.
//
// Until 13 Dec 2026 the texts carried textLength with lengthAdjust="spacingAndGlyphs", which
// stretched or squeezed the letters in any font but the one we measured for (factory-izg).

export const SIGNATURE_ATTR = "data-dh-signature";
export const SIGNATURE_TEXT = "datahub.io"; // the shortest form, when the link doesn't fit
export const SIGNATURE = {
  name: "#374151", // "DataHub"
  text: "#6b7280", // the link (4.8:1 on white)
  dot: "#c4c7cc", // the separator
  mark: 1.25, // mark size, in units of the text size (15 / 12)
  gap: 0.5, // 6 / 12
  // Helvetica, or Arial and Liberation Sans, which share its widths: "datahub.io" is 4.67 em at every
  // size in Chrome, WebKit, resvg and sharp (measured 13 Dec 2026), so the gaps are exact. The system
  // font is not: SF Pro narrows from 5.0 em at 12 px to 4.5 em at 34 px, and resvg's is 4.35.
  family: "Helvetica, Arial, 'Liberation Sans', sans-serif",
};
// The DataHub small-size mark (datahub-next public/assets/datahub-mark.svg): a black square with
// DATA / HUB in white, outlined, on a 100 x 100 grid.
export const MARK_PATH = "M6.55 21.97H15.23Q17.51 21.97 19.39 22.69Q21.27 23.42 22.59 24.85Q23.91 26.29 24.63 28.45Q25.36 30.61 25.36 33.48Q25.36 36.35 24.63 38.52Q23.91 40.68 22.59 42.11Q21.27 43.55 19.39 44.27Q17.51 45 15.23 45H6.55ZM15.23 40.55Q17.47 40.55 18.76 39.29Q20.05 38.04 20.05 35.27V31.7Q20.05 28.93 18.76 27.67Q17.47 26.42 15.23 26.42H11.57V40.55Z M45.24 45 43.59 39.52H35.9L34.25 45H29.17L36.76 21.97H42.96L50.45 45ZM39.8 26.52H39.63L37.09 35.27H42.37Z M64.76 26.42V45H59.74V26.42H53.51V21.97H71V26.42Z M90.12 45 88.47 39.52H80.78L79.13 45H74.05L81.64 21.97H87.84L95.33 45ZM84.67 26.52H84.51L81.97 35.27H87.25Z M30.43 73.56H21.65V83H16.64V59.97H21.65V69.14H30.43V59.97H35.45V83H30.43Z M46.78 59.97V74.09Q46.78 76.53 47.74 77.74Q48.7 78.94 50.94 78.94Q53.18 78.94 54.14 77.74Q55.1 76.53 55.1 74.09V59.97H59.98V73.56Q59.98 76.1 59.5 77.97Q59.03 79.83 57.94 81.04Q56.85 82.24 55.13 82.82Q53.42 83.4 50.94 83.4Q48.47 83.4 46.75 82.82Q45.03 82.24 43.94 81.04Q42.86 79.83 42.38 77.97Q41.9 76.1 41.9 73.56V59.97Z M66.43 59.97H77.62Q80.49 59.97 82.09 61.58Q83.69 63.2 83.69 65.87Q83.69 67.19 83.34 68.12Q83 69.04 82.42 69.63Q81.84 70.23 81.07 70.51Q80.29 70.79 79.4 70.82V71.02Q80.23 71.02 81.13 71.32Q82.04 71.61 82.8 72.26Q83.56 72.9 84.07 73.93Q84.58 74.95 84.58 76.43Q84.58 77.79 84.14 78.99Q83.69 80.19 82.9 81.09Q82.11 81.98 81.02 82.49Q79.93 83 78.64 83H66.43ZM71.45 78.78H77.22Q78.21 78.78 78.79 78.23Q79.37 77.69 79.37 76.7V75.58Q79.37 74.58 78.79 74.04Q78.21 73.5 77.22 73.5H71.45ZM71.45 69.4H76.43Q77.42 69.4 77.98 68.84Q78.54 68.28 78.54 67.29V66.3Q78.54 65.31 77.98 64.75Q77.42 64.19 76.43 64.19H71.45Z";

/** The page a story's images credit. Always the canonical domain, never a preview or staging host. */
export const blogUrl = (slug) => `datahub.io/blog/${slug}`;
export const datasetUrl = (publication, name) => `datahub.io/${publication}/${name}`;

// Advance widths in 1/1000 em (Helvetica metrics, the signature's font).
const W400 = { " ": 278, "!": 278, "-": 333, ".": 278, "/": 278, ":": 278, _: 556, "·": 278, I: 278, J: 500, M: 833, W: 944, f: 278, i: 222, j: 222, l: 222, m: 833, r: 333, t: 278, w: 722, c: 500, k: 500, s: 500, v: 500, x: 500, y: 500, z: 500 };
const UPPER = { A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, K: 667, L: 556, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, X: 667, Y: 667, Z: 611 };
/** Estimated width of `text` at `size` px; weight 500 is set a little wider. */
export function textWidth(text, size, weight = 400) {
  let w = 0;
  for (const ch of String(text)) w += W400[ch] ?? UPPER[ch] ?? 556;
  return (w / 1000) * size * (weight >= 500 ? 1.04 : 1);
}

const LINK = /^datahub\.io(\/\S*)?$/;

// The forms of the line, longest first: [texts, right to left]. "DataHub" is set at weight 400 in a
// darker grey (Helvetica has no 500, so a 500 would land on 400 or a synthetic bold, unmeasured).
const forms = (url) => [
  [{ s: url, fill: SIGNATURE.text }, { s: "\u00b7", fill: SIGNATURE.dot }, { s: "DataHub", fill: SIGNATURE.name }],
  [{ s: url, fill: SIGNATURE.text }],
  [{ s: SIGNATURE_TEXT, fill: SIGNATURE.text }],
];
const widthOf = (parts, size) => SIGNATURE.mark * size + parts.reduce((w, p) => w + SIGNATURE.gap * size + textWidth(p.s, size), 0);

/** Width of the whole signature (mark to the end of the link) at text size `size`, in its longest form. */
export function signatureWidth(url = SIGNATURE_TEXT, size = 12) {
  return widthOf(forms(url)[0], size);
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v) => String(Math.round(v * 10) / 10);

/**
 * The signature as an SVG <g>, centred on y = `cy`, the link ending at x = `right`: the longest form
 * that fits in `maxWidth` (mark, "DataHub", dot, link; then mark and link; then mark and
 * "datahub.io"). `url` is a datahub.io page, e.g. blogUrl(slug); without one the line reads
 * "DataHub · datahub.io". `strip` ({ x, y, w, h, fill }) paints a background band under it.
 */
export function signature({ right, cy, size = 12, url = SIGNATURE_TEXT, maxWidth = Infinity, family = SIGNATURE.family, strip }) {
  if (!LINK.test(url)) throw new Error(`signature: url must be a datahub.io page, e.g. "datahub.io/blog/<slug>" (got ${url})`);
  const g = SIGNATURE.gap * size;
  const m = SIGNATURE.mark * size;
  const all = forms(url);
  const parts = all.find((f) => widthOf(f, size) <= maxWidth) ?? all.at(-1);
  const base = cy + size * 0.35; // the x-height sits on the mark's centre line
  const texts = [];
  let x = right;
  for (const p of parts) {
    texts.unshift(`<text x="${n(x)}" y="${n(base)}" font-size="${size}" font-weight="400" fill="${p.fill}">${esc(p.s)}</text>`);
    x -= textWidth(p.s, size) + g;
  }
  const mark = `<svg x="${n(x - m)}" y="${n(cy - m / 2)}" width="${n(m)}" height="${n(m)}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#000000"/><path fill="#ffffff" d="${MARK_PATH}"/></svg>`;
  const band = strip ? `<rect x="${n(strip.x)}" y="${n(strip.y)}" width="${n(strip.w)}" height="${n(strip.h)}" fill="${strip.fill ?? "#ffffff"}"/>` : "";
  const stripAttr = strip ? ` data-dh-strip="${n(strip.h)}"` : "";
  // Set what a chart's root can pass down (Plot sets text-anchor="middle" on its <svg>).
  const reset = `text-anchor="end" letter-spacing="0" word-spacing="0" font-style="normal" dominant-baseline="auto"`;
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
 * (an earlier strip signature, old or new, is replaced). Keeps the root's attributes, title and
 * desc, so the chart's own checks still apply. Not for fixed-size cards: build those with the
 * signature inside, or re-sign them with resignInPlace.
 * opts: url (the page to credit, e.g. blogUrl(slug); default: the link an earlier signature
 * recorded, else "datahub.io"), role ("desktop" | "mobile" | "only", for the size), size, bg.
 */
export function signSvg(svg, { url, role = "only", size, bg = "#ffffff" } = {}) {
  const tag = svg.match(ROOT)?.[0];
  if (!tag) throw new Error("signSvg: no <svg> root");
  if (/\sdata-dp-card=/.test(tag)) throw new Error("signSvg: this is a social card (fixed size); rebuild it with card() or compare(), which draw the signature inside, or use resignInPlace");
  const own = svg.match(GROUP)?.[0];
  if (own && !STRIP.test(own)) throw new Error("signSvg: the SVG already carries a signature drawn inside it; use resignInPlace");
  url ??= recordedUrl(own);
  const clean = unsignSvg(svg);
  const [x, y, w, h] = viewBoxOf(clean.match(ROOT)[0]); // after unsigning: the chart alone
  const s = size ?? signatureSize(w, role);
  const pad = Math.max(8, s * 0.75);
  const stripH = Math.round(s * 2.4);
  const g = signature({ right: x + w - pad, cy: y + h + s * 1.1, size: s, url, maxWidth: w - 2 * pad, strip: { x, y: y + h, w, h: stripH, fill: bg } });
  const end = clean.lastIndexOf("</svg>");
  return growRoot(clean.slice(0, end) + g + clean.slice(end), stripH);
}

// The link an existing signature records (data-dh-signature), or undefined.
function recordedUrl(group) {
  const raw = group?.match(/\sdata-dh-signature\s*=\s*["']([^"']*)["']/)?.[1];
  // Decode what esc() encoded, so re-signing doesn't encode it twice (Codex).
  const v = raw?.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  return v && LINK.test(v) ? v : undefined;
}

/**
 * Replace a signature drawn inside an SVG (a card, or anything built with signature()) with the
 * current one, at the same right edge, centre line and text size. `url` defaults to the link the
 * old signature recorded; `maxWidth` to the space between the right edge's margin and the same
 * margin on the left. For the textLength layout the right edge is the end of its link (x +
 * textLength); for the current one, the link's x. Returns the SVG unchanged when it has no
 * signature or one with a strip (use signSvg for those).
 */
export function resignInPlace(svg, { url, maxWidth } = {}) {
  const old = svg.match(GROUP)?.[0];
  if (!old || STRIP.test(old)) return svg;
  url ??= recordedUrl(old) ?? SIGNATURE_TEXT;
  const texts = [...old.matchAll(/<text\b([^>]*)>/g)].map((t) => t[0]);
  const size = Math.min(...texts.map((t) => parseFloat(attr(t, "font-size"))));
  const mark = old.match(/<svg\b[^>]*>/)?.[0];
  if (!texts.length || !mark || !(size > 0)) throw new Error("resignInPlace: can't read the old signature's text size or mark");
  const cy = parseFloat(attr(mark, "y")) + parseFloat(attr(mark, "height")) / 2;
  const ends = texts.map((t) => (attr(t, "textLength") != null ? parseFloat(attr(t, "x")) + parseFloat(attr(t, "textLength")) : parseFloat(attr(t, "x"))));
  const right = Math.max(...ends);
  const [vx, , vw] = viewBoxOf(svg.match(ROOT)[0]);
  const next = signature({ right, cy, size, url, maxWidth: maxWidth ?? right - vx - (vx + vw - right) });
  // Rebuilding from rounded coordinates can shift an identical signature by 0.1: keep the old one.
  const same = (g) => g.replace(/\s(x|y)="[\d.-]+"/g, "");
  return same(next) === same(old) ? svg : svg.replace(GROUP, () => next);
}
