// The DataHub signature on every static chart and card (factory-but.18): signature.mjs draws it,
// svg-design.mjs checkSignature reads it, story-check gates on it, sign-images.mjs adds it to
// published packages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resignInPlace, signature, signatureSize, signatureWidth, signSvg, textWidth, unsignSvg } from "../skills/story/references/signature.mjs";
import { signPackage } from "../skills/story/scripts/sign-images.mjs";
import { checkCards, checkChartDesign, checkSignature, parseSvg } from "./svg-design.mjs";
import { checkStoryPackage } from "./story-check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const GOOD = join(here, "fixtures", "story-package");
const SIGN = join(here, "..", "skills", "story", "scripts", "sign-images.mjs");
const byId = (results, id) => results.find((r) => r.id === id);

const chartSvg = (w = 720, h = 400) =>
  `<svg xmlns="http://www.w3.org/2000/svg" data-dp-frame="1" role="img" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="#111827">` +
  `<title>T</title><rect width="${w}" height="${h}" fill="#ffffff"/><text class="dp-title" x="8" y="22" font-size="21" font-weight="700">Solar overtook wind in 2025</text>` +
  `<text class="dp-source" x="8" y="${h - 10}" font-size="12" fill="#6b7280">Source: Ember</text></svg>`;
function copyGood() {
  const dir = mkdtempSync(join(tmpdir(), "signature-"));
  cpSync(GOOD, dir, { recursive: true });
  return dir;
}

// --- signature.mjs ------------------------------------------------------------------------------

// The signature before 13 Dec 2026 (factory-izg): "DataHub · datahub.io/blog/<slug>", every text
// stretched with textLength. Kept here so re-signing it is tested.
const OLD_URL = "datahub.io/blog/good-story";
const MARK = `<svg x="560.6" y="372.5" width="15" height="15" viewBox="0 0 100 100"><rect width="100" height="100" fill="#000000"/><path fill="#ffffff" d="M6 6H94V94H6Z"/></svg>`;
const oldGroup = (strip = "") =>
  `<g class="dh-signature" data-dh-signature="${OLD_URL}"${strip ? ` data-dh-strip="${strip}"` : ""} font-family="ui-sans-serif, system-ui, -apple-system, &#39;Segoe UI&#39;, sans-serif" text-anchor="start" letter-spacing="0" word-spacing="0" font-style="normal" dominant-baseline="auto" aria-hidden="true">` +
  (strip ? `<rect x="0" y="400" width="720" height="${strip}" fill="#ffffff"/>` : "") +
  `${MARK}<text x="581.6" y="384.2" font-size="12" font-weight="500" fill="#374151" textLength="45.6" lengthAdjust="spacingAndGlyphs">DataHub</text>` +
  `<text x="633.2" y="384.2" font-size="12" font-weight="400" fill="#c4c7cc" textLength="3.3" lengthAdjust="spacingAndGlyphs">·</text>` +
  `<text x="642.5" y="384.2" font-size="12" font-weight="400" fill="#6b7280" textLength="69.5" lengthAdjust="spacingAndGlyphs">${OLD_URL}</text></g>`;

test("signSvg adds a strip with the mark, DataHub and the link, right-aligned bottom right, and keeps the root's attributes", () => {
  const svg = signSvg(chartSvg(), { url: OLD_URL, role: "desktop" });
  assert.match(svg, /^<svg[^>]*data-dp-frame="1"[^>]*role="img"/);
  assert.match(svg, /width="720" height="429" viewBox="0 0 720 429"/); // 400 + a 29 px strip at 12 px
  assert.doesNotMatch(svg, /textLength|lengthAdjust/);
  const p = parseSvg(svg);
  assert.equal(p.signature.url, OLD_URL);
  assert.ok(p.signature.mark);
  assert.deepEqual(p.signature.texts.map((t) => [t.text, t.anchor, t.size]), [["DataHub", "end", 12], ["·", "end", 12], [OLD_URL, "end", 12]]);
  assert.equal(p.signature.texts[2].x, 711); // 9 px (0.75 em) in from the right edge
  // The signature is not chart content: the title and source are the only texts the chart checks see.
  assert.deepEqual(p.texts.map((t) => t.text), ["Solar overtook wind in 2025", "Source: Ember"]);
});

test("signSvg is idempotent, keeps the recorded link when no url is given, and unsignSvg restores the original byte for byte", () => {
  const once = signSvg(chartSvg(), { url: OLD_URL, role: "desktop" });
  assert.equal(signSvg(once, { url: OLD_URL, role: "desktop" }), once);
  assert.equal(signSvg(once, { role: "desktop" }), once);
  assert.equal(unsignSvg(once), chartSvg());
  // A recorded link with an entity is decoded before it is written again (Codex).
  const amp = signSvg(chartSvg(), { url: "datahub.io/blog/x?a=1&b=2", role: "desktop" });
  assert.equal(signSvg(amp, { role: "desktop" }), amp);
  // No url and nothing recorded: the line reads "DataHub · datahub.io".
  assert.match(signSvg(chartSvg(), { role: "desktop" }), /data-dh-signature="datahub\.io"[\s\S]*>DataHub<[\s\S]*>datahub\.io<\/text>/);
});

test("signSvg replaces the stretched strip signature with the same link, even a stacked one", () => {
  const old = chartSvg(720, 400).replace('height="400" viewBox="0 0 720 400"', 'height="429" viewBox="0 0 720 429"').replace("</svg>", `${oldGroup(29)}</svg>`);
  const signed = signSvg(old, { role: "desktop" });
  assert.equal(signed, signSvg(chartSvg(), { url: OLD_URL, role: "desktop" }));
  const stacked = chartSvg(720, 400).replace('height="400" viewBox="0 0 720 400"', 'height="446" viewBox="0 0 720 446"').replace("</svg>", `${oldGroup(46)}</svg>`);
  assert.match(signSvg(stacked, { role: "desktop" }), /viewBox="0 0 720 429"/);
});

test("signSvg works from width/height alone and scales the height attribute with the viewBox", () => {
  const bare = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="300"><rect width="360" height="300" fill="#fff"/></svg>`;
  const signed = signSvg(bare, { role: "mobile" });
  assert.match(signed, /^<svg viewBox="0 0 360 331"[^>]* height="331">/);
  const scaled = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="600" viewBox="0 0 360 300"></svg>`;
  assert.match(signSvg(scaled, { role: "mobile" }), /height="662" viewBox="0 0 360 331"/);
  assert.throws(() => signSvg(`<svg width="100%"></svg>`), /viewBox/);
});

test("signSvg refuses social cards", () => {
  assert.throws(() => signSvg(`<svg data-dp-card="portrait" viewBox="0 0 1080 1350"></svg>`), /card/);
});

test("a Plot root's text-anchor can't move the signature; a narrow phone chart fits it", () => {
  const plotRoot = chartSvg().replace("<svg ", '<svg text-anchor="middle" ');
  const signed = signSvg(plotRoot, { role: "desktop" });
  assert.match(signed, /<g class="dh-signature"[^>]* text-anchor="end"/);
  assert.equal(sig(signed).pass, true);
  // A group without the anchor inherits "middle": the gate catches it.
  assert.match(sig(signed.replace(' text-anchor="end"', "")).message, /anchored "middle"/);
  const phone = signSvg(chartSvg(300, 300), { role: "mobile" });
  assert.equal(sig(phone, "mobile").pass, true);
});

test("signatureSize: 12 px at desktop size, larger when the SVG is scaled down for a phone", () => {
  assert.equal(signatureSize(720, "desktop"), 12);
  assert.equal(signatureSize(360, "mobile"), 13); // 13 * 326/360 = 11.8 px on a phone
  assert.equal(signatureSize(720, "only"), 25.5); // one SVG on every screen: legible on the phone
  assert.equal(signatureSize(1024, "desktop"), 16.5);
  for (const [w, role] of [[360, "mobile"], [720, "only"], [1024, "desktop"], [680, "only"]]) {
    const shown = Math.min(w, role === "desktop" ? 720 : 326);
    assert.ok((signatureSize(w, role) * shown) / w >= 11.5, `${w} ${role}`);
  }
});

test("signature(): each text ends at its own edge, 6 px apart in Helvetica, the link at `right`; nothing is stretched", () => {
  const texts = (g) => [...g.matchAll(/<text x="([\d.]+)"[^>]*>([^<]*)</g)].map((m) => ({ x: +m[1], s: m[2] }));
  const g = signature({ right: 500, cy: 100, size: 12, url: OLD_URL });
  const t = texts(g);
  assert.deepEqual(t.map((x) => x.s), ["DataHub", "·", OLD_URL]);
  assert.equal(t[2].x, 500);
  assert.ok(Math.abs(t[1].x - (500 - textWidth(OLD_URL, 12) - 6)) < 0.1);
  assert.ok(Math.abs(t[0].x - (t[1].x - textWidth("·", 12) - 6)) < 0.1);
  assert.doesNotMatch(g, /textLength|lengthAdjust/);
  const mark = g.match(/<svg x="([\d.]+)"[^>]*width="([\d.]+)"/);
  assert.equal(+mark[2], 15);
  assert.ok(Math.abs(t[0].x - textWidth("DataHub", 12) - 6 - (+mark[1] + 15)) < 0.2);
  assert.ok(Math.abs(500 - +mark[1] - signatureWidth(OLD_URL, 12)) < 0.2);
  assert.match(g, /font-family="Helvetica, Arial, 'Liberation Sans', sans-serif"/);
  assert.match(g, /data-dh-signature="datahub\.io\/blog\/good-story"/);
  // Too narrow for the whole line: "DataHub ·" goes first, then the link shortens to datahub.io.
  const full = signatureWidth(OLD_URL, 12);
  assert.deepEqual(texts(signature({ right: 500, cy: 100, url: OLD_URL, maxWidth: full - 1 })).map((x) => x.s), [OLD_URL]);
  const tight = signature({ right: 500, cy: 100, url: OLD_URL, maxWidth: 100 });
  assert.deepEqual(texts(tight).map((x) => x.s), ["datahub.io"]);
  assert.match(tight, /data-dh-signature="datahub\.io\/blog\/good-story"/); // the tag keeps the full link
  assert.throws(() => signature({ right: 500, cy: 100, url: "example.com/x" }), /datahub\.io page/);
});

test("resignInPlace swaps an old card signature for the new one at the same right edge, centre and size", () => {
  const card = `<svg xmlns="http://www.w3.org/2000/svg" data-dp-card="portrait" viewBox="0 0 720 400"><rect width="720" height="400" fill="#fff"/>${oldGroup()}</svg>`;
  const out = resignInPlace(card);
  const p = parseSvg(out);
  assert.deepEqual(p.signature.texts.map((t) => [t.text, t.size, t.anchor]), [["DataHub", 12, "end"], ["·", 12, "end"], [OLD_URL, 12, "end"]]);
  assert.equal(p.signature.texts[2].x, 712); // the old link's end: x + textLength
  assert.equal(p.signature.url, OLD_URL);
  assert.match(out, /<svg x="[\d.]+" y="372\.5" width="15"/); // same centre line
  assert.equal(resignInPlace(out), out); // idempotent
  // A url overrides the recorded link; a signature in the system font is moved to Helvetica.
  assert.match(resignInPlace(card, { url: "datahub.io/blog/other" }), />datahub\.io\/blog\/other</);
  const sys = out.replace(/font-family="[^"]*"/, `font-family="ui-sans-serif, system-ui, sans-serif"`);
  assert.equal(resignInPlace(sys), out);
  const fresh = `<svg data-dp-card="portrait" viewBox="0 0 1080 1350">${signature({ right: 1008, cy: 1266.1, size: 34 })}</svg>`;
  assert.equal(resignInPlace(fresh), fresh); // Codex: a current signature isn't rebuilt from rounded coordinates
  assert.equal(resignInPlace(chartSvg()), chartSvg()); // nothing to replace
  const strip = signSvg(chartSvg(), { role: "desktop" });
  assert.equal(resignInPlace(strip), strip); // strips are signSvg's job
});

// --- checkSignature -------------------------------------------------------------------------------

const sig = (svg, role = "desktop") => checkSignature([{ path: "c.svg", svg, role }]);

test("checkSignature: a signed chart passes; unsigned, stretched, wrong post, too small or misplaced fails", () => {
  assert.equal(sig(signSvg(chartSvg(), { role: "desktop" })).pass, true);
  const linked = signSvg(chartSvg(), { url: OLD_URL, role: "desktop" });
  assert.equal(checkSignature([{ path: "c.svg", svg: linked, role: "desktop" }], { url: OLD_URL }).pass, true);
  assert.match(checkSignature([{ path: "c.svg", svg: linked, role: "desktop" }], { url: "datahub.io/blog/other" }).message, /not this post/);
  assert.match(sig(linked.replace(`>${OLD_URL}<`, ">datahub.io/blog/other<")).message, /shows datahub\.io\/blog\/other but is tagged/);
  const none = sig(chartSvg());
  assert.equal(none.pass, false);
  assert.equal(none.severity, "fail");
  assert.match(none.message, /no DataHub signature/);
  const old = chartSvg().replace("</svg>", `${oldGroup()}</svg>`);
  assert.match(sig(old).message, /stretched with textLength/);
  // A desktop-sized signature on a chart that phones also get renders at 5 px.
  assert.match(sig(signSvg(chartSvg(), { role: "desktop" }), "only").message, /on a phone/);
  // The signature group dropped at the top left.
  const top = chartSvg().replace("</svg>", `${signature({ right: 400, cy: 20, size: 12 })}</svg>`);
  assert.match(sig(top).message, /bottom-right/);
  // A group with the attribute but no mark.
  const fake = chartSvg().replace("</svg>", `<g class="dh-signature" data-dh-signature="datahub.io" text-anchor="end"><text x="700" y="390" font-size="12" fill="#6b7280">datahub.io</text></g></svg>`);
  assert.match(sig(fake).message, /lacks the DataHub mark/);
});

test("the signature stays out of the other chart checks: its black mark doesn't fail contrast", () => {
  const res = checkChartDesign([{ path: "c.svg", svg: signSvg(chartSvg(), { role: "desktop" }), role: "desktop" }]);
  for (const id of ["chart-contrast", "chart-mark-contrast", "chart-accents", "chart-clipping"]) assert.equal(byId(res, id).pass, true, `${id}: ${byId(res, id).message}`);
  // The strip doesn't count towards the phone height limit.
  const tall = chartSvg(360, 555);
  assert.equal(byId(checkChartDesign([{ path: "m.svg", svg: signSvg(tall, { role: "mobile" }), role: "mobile" }]), "chart-mobile-height").pass, true);
});

test("Codex review: hidden, clipped-left and off-origin signatures are judged by what is drawn", () => {
  const ok = signSvg(chartSvg(), { role: "desktop" });
  for (const hide of ['display="none"', 'visibility="hidden"', 'opacity="0"']) {
    assert.match(sig(ok.replace('aria-hidden="true"', `aria-hidden="true" ${hide}`)).message, /lacks/, hide);
  }
  // Placed so close to the left edge that the mark runs off.
  const left = chartSvg().replace("</svg>", `${signature({ right: 40, cy: 380, size: 12 })}</svg>`);
  assert.match(sig(left).message, /runs off/);
  // A viewBox that doesn't start at 0,0 is fine.
  const shifted = chartSvg().replace('viewBox="0 0 720 400"', 'viewBox="100 100 720 400"');
  assert.equal(sig(signSvg(shifted, { role: "desktop" })).pass, true);
});

test("Codex review: re-signing finds the group in any attribute order; inline signatures and physical units are refused", () => {
  const once = signSvg(chartSvg(), { role: "desktop" });
  const reordered = once.replace('<g class="dh-signature" data-dh-signature', "<g id=\"credit\" class='dh-signature' data-dh-signature");
  assert.equal((signSvg(reordered, { role: "desktop" }).match(/data-dh-signature=/g) ?? []).length, 1);
  const inline = chartSvg().replace("</svg>", `${signature({ right: 700, cy: 380, size: 12 })}</svg>`);
  assert.equal(unsignSvg(inline), inline);
  assert.throws(() => signSvg(inline), /drawn inside/);
  assert.throws(() => signSvg(`<svg width="20cm" height="10cm"></svg>`), /viewBox/);
  assert.throws(() => signSvg(`<svg width="20cm" height="10cm" viewBox="0 0 720 400"></svg>`), /px or a viewBox/);
  assert.doesNotThrow(() => signSvg(`<svg width="100%" viewBox="0 0 720 400"></svg>`));
});

// --- story-check gate -------------------------------------------------------------------------------

test("story-check: the signed fixture passes the signature gate", async () => {
  const r = byId(await checkStoryPackage(GOOD), "signature");
  assert.equal(r.pass, true, r.message);
  assert.match(r.message, /3 image\(s\) carry the DataHub signature/);
});

test("story-check: an unsigned chart, even one the README doesn't show, fails the gate", async () => {
  const dir = copyGood();
  const p = join(dir, "good-story-growth.svg");
  writeFileSync(p, unsignSvg(readFileSync(p, "utf8")));
  writeFileSync(join(dir, "spare.svg"), chartSvg());
  const r = byId(await checkStoryPackage(dir), "signature");
  assert.equal(r.pass, false);
  assert.equal(r.severity, "fail");
  assert.match(r.message, /good-story-growth\.svg: no DataHub signature/);
  assert.match(r.message, /spare\.svg: no DataHub signature/);
  rmSync(dir, { recursive: true, force: true });
});

test("story-check: a PNG passes through its signed SVG; a PNG with no SVG fails; photos are exempt", async () => {
  const dir = copyGood();
  writeFileSync(join(dir, "good-story-growth.png"), "png");
  writeFileSync(join(dir, "photo.jpg"), "jpg");
  let r = byId(await checkStoryPackage(dir), "signature");
  assert.equal(r.pass, true, r.message);
  assert.match(r.message, /1 PNG/);
  writeFileSync(join(dir, "orphan.png"), "png");
  r = byId(await checkStoryPackage(dir), "signature");
  assert.equal(r.pass, false);
  assert.match(r.message, /orphan\.png: PNG with no SVG/);
  rmSync(dir, { recursive: true, force: true });
});

test("sign-images flags a PNG beside an SVG it signs as stale, and exits 1", () => {
  const dir = copyGood();
  const p = join(dir, "good-story-growth.svg");
  writeFileSync(p, unsignSvg(readFileSync(p, "utf8")));
  writeFileSync(join(dir, "good-story-growth.png"), "old");
  const run = spawnSync(process.execPath, [SIGN, dir], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /stale {4}good-story-growth\.png/);
  rmSync(dir, { recursive: true, force: true });
});

// --- sign-images.mjs ----------------------------------------------------------------------------------

test("sign-images signs every chart SVG for its device, re-signs cards in place, lists unsigned cards, and --check exits 1", () => {
  const dir = copyGood();
  for (const f of ["good-story-growth.svg", "good-story-share.svg", "good-story-share-mobile.svg"]) writeFileSync(join(dir, f), unsignSvg(readFileSync(join(dir, f), "utf8")));
  const bare = `<svg xmlns="http://www.w3.org/2000/svg" data-dp-card="portrait" viewBox="0 0 1080 1350"></svg>`;
  writeFileSync(join(dir, "good-story-card.svg"), bare);
  const oldCard = `<svg xmlns="http://www.w3.org/2000/svg" data-dp-card="portrait" viewBox="0 0 720 400">${oldGroup()}</svg>`;
  writeFileSync(join(dir, "good-story-card2.svg"), oldCard);
  const check = spawnSync(process.execPath, [SIGN, dir, "--slug", "good-story", "--check"], { encoding: "utf8" });
  assert.equal(check.status, 1);
  assert.match(check.stdout, /would sign 4/);
  const run = spawnSync(process.execPath, [SIGN, dir, "--slug", "good-story"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /card {5}good-story-card\.svg: fixed size/);
  const size = (f) => parseSvg(readFileSync(join(dir, f), "utf8")).signature.texts[0].size;
  assert.equal(size("good-story-share.svg"), 12); // desktop, has a -mobile sibling
  assert.equal(size("good-story-share-mobile.svg"), 13);
  assert.equal(size("good-story-growth.svg"), signatureSize(parseSvg(readFileSync(join(dir, "good-story-growth.svg"), "utf8")).width, "only"));
  assert.equal(readFileSync(join(dir, "good-story-card.svg"), "utf8"), bare);
  assert.equal(readFileSync(join(dir, "good-story-card2.svg"), "utf8"), resignInPlace(oldCard));
  assert.deepEqual(signPackage(dir, { check: true }).signed, []); // idempotent
  assert.equal(spawnSync(process.execPath, [SIGN, dir, "--check"]).status, 0);
  assert.equal(spawnSync(process.execPath, [SIGN]).status, 2);
  rmSync(dir, { recursive: true, force: true });
});

test("sign-images keeps an existing strip's text size and colour; --only-signed skips unsigned SVGs", () => {
  const dir = mkdtempSync(join(tmpdir(), "signature-"));
  const big = (url) => signSvg(chartSvg(), { url, role: "desktop", size: 20, bg: "#fafafa" });
  writeFileSync(join(dir, "a.svg"), big());
  writeFileSync(join(dir, "plain.svg"), chartSvg());
  assert.deepEqual(signPackage(dir, { url: OLD_URL, onlySigned: true }).signed, ["a.svg"]);
  assert.equal(readFileSync(join(dir, "a.svg"), "utf8"), big(OLD_URL));
  assert.equal(readFileSync(join(dir, "plain.svg"), "utf8"), chartSvg());
  rmSync(dir, { recursive: true, force: true });
});

// --- the template's frame() and card() ------------------------------------------------------------

const STORY_MODULES = join(here, "..", "site", "stories", "node_modules");
const needsPlot = { skip: !existsSync(join(STORY_MODULES, "@observablehq", "plot")) && "site/stories not installed" };
async function loadTemplate() {
  const ws = mkdtempSync(join(tmpdir(), "signature-template-"));
  const refs = join(here, "..", "skills", "story", "references");
  cpSync(join(refs, "make-charts-template.mjs"), join(ws, "t.mjs"));
  cpSync(join(refs, "signature.mjs"), join(ws, "signature.mjs"));
  symlinkSync(STORY_MODULES, join(ws, "node_modules"), "dir");
  return { t: await import(join(ws, "t.mjs")), ws };
}

test("template: chart() signs desktop and mobile", needsPlot, async () => {
  const { t, ws } = await loadTemplate();
  const rows = [{ x: 1, y: 2 }, { x: 2, y: 3 }];
  const spec = { title: "Up from 2 to 3 between year 1 and year 2", subtitle: "Units", source: "Source: test 2020", plot: () => ({ marks: [t.Plot.line(rows, { x: "x", y: "y", stroke: t.C.accent })] }) };
  const built = t.chart({ slug: "file-stem", ...spec });
  for (const role of ["desktop", "mobile"]) assert.equal(checkSignature([{ path: role, svg: built[role], role }]).pass, true);
  assert.match(built.desktop, /data-dh-signature="datahub\.io\/blog\/file-stem"/);
  const other = t.chart({ slug: "file-stem", url: t.blogUrl("the-post"), ...spec });
  assert.match(other.mobile, /data-dh-signature="datahub\.io\/blog\/the-post"/);
  rmSync(ws, { recursive: true, force: true });
});

test("template: card() draws the signature inside the card, in the safe zone, at 32 px or more", needsPlot, async () => {
  const { t, ws } = await loadTemplate();
  const social = { title: "Heat deaths tripled", hero: "555", heroLabel: "in 2023, against 161", subtitle: "US, 1997–2025", alt: "Heat deaths reached 555 in 2023." };
  for (const size of ["portrait", "square", "link"]) {
    const svg = t.card({ slug: "x".repeat(80), size, social, source: "Source: CDC WONDER, 1999–2023" }); // too long: shortens to datahub.io
    const r = checkSignature([{ path: size, svg, role: "card" }]);
    assert.equal(r.pass, true, `${size}: ${r.message}`);
    assert.match(svg, />datahub\.io<\/text>/);
    const linked = t.card({ slug: "heat-deaths", size, social, source: "Source: CDC WONDER, 1999–2023" });
    assert.match(linked, />DataHub<[\s\S]*>datahub\.io\/blog\/heat-deaths<\/text>/, size);
    assert.equal(checkSignature([{ path: size, svg: linked, role: "card" }], { url: "datahub.io/blog/heat-deaths" }).pass, true);
    assert.deepEqual(checkCards([{ path: size, svg }]).filter((x) => !x.pass).map((x) => x.message), []);
  }
  rmSync(ws, { recursive: true, force: true });
});
