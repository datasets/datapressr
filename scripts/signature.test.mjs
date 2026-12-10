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
import { blogUrl, signature, signatureSize, signatureWidth, signSvg, unsignSvg } from "../skills/story/references/signature.mjs";
import { signPackage } from "../skills/story/scripts/sign-images.mjs";
import { checkCards, checkChartDesign, checkSignature, parseSvg } from "./svg-design.mjs";
import { checkStoryPackage } from "./story-check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const GOOD = join(here, "fixtures", "story-package");
const SIGN = join(here, "..", "skills", "story", "scripts", "sign-images.mjs");
const URL = "datahub.io/blog/good-story";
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

test("signSvg adds a strip with the mark, DataHub and the URL, bottom right, and keeps the root's attributes", () => {
  const svg = signSvg(chartSvg(), { url: URL, role: "desktop" });
  assert.match(svg, /^<svg[^>]*data-dp-frame="1"[^>]*role="img"/);
  assert.match(svg, /width="720" height="429" viewBox="0 0 720 429"/); // 400 + a 29 px strip at 12 px
  const p = parseSvg(svg);
  assert.equal(p.signature.url, URL);
  assert.ok(p.signature.mark);
  assert.deepEqual(p.signature.texts.map((t) => t.text), ["DataHub", "·", URL]);
  assert.deepEqual([...new Set(p.signature.texts.map((t) => t.size))], [12]);
  const right = Math.max(...p.signature.texts.map((t) => t.x + t.len));
  assert.ok(right <= 720 - 8 + 0.1 && right > 700, `right edge ${right}`);
  // The signature is not chart content: the title and source are the only texts the chart checks see.
  assert.deepEqual(p.texts.map((t) => t.text), ["Solar overtook wind in 2025", "Source: Ember"]);
});

test("signSvg is idempotent, and unsignSvg restores the original byte for byte", () => {
  const once = signSvg(chartSvg(), { url: URL, role: "desktop" });
  assert.equal(signSvg(once, { url: URL, role: "desktop" }), once);
  assert.equal(unsignSvg(once), chartSvg());
  // Re-signing with another URL replaces the old signature rather than stacking a second strip.
  const moved = signSvg(once, { url: blogUrl("other"), role: "desktop" });
  assert.equal((moved.match(/data-dh-signature=/g) ?? []).length, 1);
  assert.match(moved, /viewBox="0 0 720 429"/);
});

test("signSvg works from width/height alone and scales the height attribute with the viewBox", () => {
  const bare = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="300"><rect width="360" height="300" fill="#fff"/></svg>`;
  const signed = signSvg(bare, { url: URL, role: "mobile" });
  assert.match(signed, /^<svg viewBox="0 0 360 331"[^>]* height="331">/);
  const scaled = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="600" viewBox="0 0 360 300"></svg>`;
  assert.match(signSvg(scaled, { url: URL, role: "mobile" }), /height="662" viewBox="0 0 360 331"/);
  assert.throws(() => signSvg(`<svg width="100%"></svg>`, { url: URL }), /viewBox/);
});

test("signSvg refuses social cards and non-datahub.io URLs", () => {
  assert.throws(() => signSvg(`<svg data-dp-card="portrait" viewBox="0 0 1080 1350"></svg>`, { url: URL }), /card/);
  assert.throws(() => signSvg(chartSvg(), { url: "example.com/x" }), /datahub\.io/);
  assert.throws(() => signSvg(chartSvg(), {}), /datahub\.io/);
});

test("live review: a Plot root's text-anchor can't move the signature; a long URL is squeezed to fit a phone chart", () => {
  const plotRoot = chartSvg().replace("<svg ", '<svg text-anchor="middle" ');
  const signed = signSvg(plotRoot, { url: URL, role: "desktop" });
  assert.match(signed, /<g class="dh-signature"[^>]* text-anchor="start"/);
  assert.equal(sig(signed).pass, true);
  // An old signature without the reset inherits "middle": the gate catches it.
  assert.match(sig(signed.replace(' text-anchor="start"', "")).message, /anchored "middle"/);
  // 48 characters on a 360 px phone chart at 13 px: squeezed, not shrunk or clipped.
  const long = blogUrl("fifty-years-of-commercial-flight");
  const phone = signSvg(chartSvg(360, 300), { url: long, role: "mobile" });
  assert.equal(sig(phone, "mobile", long).pass, true);
  assert.equal(parseSvg(phone).signature.texts[0].size, 13);
  // 55 characters: too long for one line even squeezed, so mark and name stack over the URL.
  const longer = blogUrl("torremolinos-package-holiday-47-guineas");
  const stacked = signSvg(chartSvg(360, 300), { url: longer, role: "mobile" });
  assert.equal(sig(stacked, "mobile", longer).pass, true);
  const t = parseSvg(stacked).signature.texts;
  assert.deepEqual(t.map((x) => x.text), ["DataHub", longer]);
  assert.ok(t[1].y > t[0].y + 13, "the URL is on its own line below");
  assert.throws(() => signSvg(chartSvg(360, 300), { url: blogUrl("x".repeat(80)), role: "mobile" }), /even on its own line/);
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

test("signature() lays the line out right to left from `right`, with textLength on every text", () => {
  const g = signature({ right: 500, cy: 100, size: 12, url: URL });
  const texts = [...g.matchAll(/<text x="([\d.]+)"[^>]*textLength="([\d.]+)"[^>]*>([^<]*)</g)].map((m) => ({ x: +m[1], len: +m[2], s: m[3] }));
  assert.deepEqual(texts.map((t) => t.s), ["DataHub", "·", URL]);
  assert.ok(Math.abs(texts[2].x + texts[2].len - 500) < 0.2);
  for (let i = 1; i < texts.length; i++) assert.ok(texts[i].x >= texts[i - 1].x + texts[i - 1].len + 5.9, "6 px gaps, no overlap");
  const mark = g.match(/<svg x="([\d.]+)"[^>]*width="([\d.]+)"/);
  assert.equal(+mark[2], 15);
  assert.ok(+mark[1] + 15 <= texts[0].x - 5.9);
  assert.ok(Math.abs(500 - +mark[1] - signatureWidth(URL, 12)) < 0.5);
});

// --- checkSignature -------------------------------------------------------------------------------

const sig = (svg, role = "desktop", url = URL) => checkSignature([{ path: "c.svg", svg, role }], { url });

test("checkSignature: a signed chart passes; unsigned, wrong page, too small or misplaced fails", () => {
  assert.equal(sig(signSvg(chartSvg(), { url: URL, role: "desktop" })).pass, true);
  const none = sig(chartSvg());
  assert.equal(none.pass, false);
  assert.equal(none.severity, "fail");
  assert.match(none.message, /no DataHub signature/);
  assert.match(sig(signSvg(chartSvg(), { url: blogUrl("other-post"), role: "desktop" })).message, /not this post/);
  // A desktop-sized signature on a chart that phones also get renders at 5 px.
  assert.match(sig(signSvg(chartSvg(), { url: URL, role: "desktop" }), "only").message, /on a phone/);
  // The signature group dropped at the top left.
  const top = chartSvg().replace("</svg>", `${signature({ right: 400, cy: 20, size: 12, url: URL })}</svg>`);
  assert.match(sig(top).message, /bottom-right/);
  // A group with the attribute but no mark or name.
  const fake = chartSvg().replace("</svg>", `<g class="dh-signature" data-dh-signature="${URL}"><text x="600" y="390" font-size="12">${URL}</text></g></svg>`);
  assert.match(sig(fake).message, /lacks the DataHub mark, "DataHub"/);
});

test("the signature stays out of the other chart checks: its pale separator and black mark don't fail contrast", () => {
  const res = checkChartDesign([{ path: "c.svg", svg: signSvg(chartSvg(), { url: URL, role: "desktop" }), role: "desktop" }]);
  for (const id of ["chart-contrast", "chart-mark-contrast", "chart-accents", "chart-clipping"]) assert.equal(byId(res, id).pass, true, `${id}: ${byId(res, id).message}`);
  // The strip doesn't count towards the phone height limit.
  const tall = chartSvg(360, 555);
  assert.equal(byId(checkChartDesign([{ path: "m.svg", svg: signSvg(tall, { url: URL, role: "mobile" }), role: "mobile" }]), "chart-mobile-height").pass, true);
});

test("Codex review: hidden, clipped-left and off-origin signatures are judged by what is drawn", () => {
  const ok = signSvg(chartSvg(), { url: URL, role: "desktop" });
  for (const hide of ['display="none"', 'visibility="hidden"', 'opacity="0"']) {
    assert.match(sig(ok.replace('aria-hidden="true"', `aria-hidden="true" ${hide}`)).message, /lacks/, hide);
  }
  // A URL so long the line runs off the left edge.
  assert.throws(() => signSvg(chartSvg(), { url: `datahub.io/blog/${"w".repeat(100)}`, role: "desktop" }), /too long/);
  const long = chartSvg().replace("</svg>", `${signature({ right: 712, cy: 380, size: 12, url: `datahub.io/blog/${"w".repeat(100)}` })}</svg>`);
  assert.match(sig(long, "desktop", null).message, /runs off/);
  // A viewBox that doesn't start at 0,0 is fine.
  const shifted = chartSvg().replace('viewBox="0 0 720 400"', 'viewBox="100 100 720 400"');
  assert.equal(sig(signSvg(shifted, { url: URL, role: "desktop" })).pass, true);
});

test("Codex review: re-signing finds the group in any attribute order; inline signatures and physical units are refused", () => {
  const once = signSvg(chartSvg(), { url: URL, role: "desktop" });
  const reordered = once.replace('<g class="dh-signature" data-dh-signature', "<g id=\"credit\" class='dh-signature' data-dh-signature");
  assert.equal((signSvg(reordered, { url: URL, role: "desktop" }).match(/data-dh-signature=/g) ?? []).length, 1);
  const inline = chartSvg().replace("</svg>", `${signature({ right: 700, cy: 380, size: 12, url: URL })}</svg>`);
  assert.equal(unsignSvg(inline), inline);
  assert.throws(() => signSvg(inline, { url: URL }), /drawn inside/);
  assert.throws(() => signSvg(`<svg width="20cm" height="10cm"></svg>`, { url: URL }), /viewBox/);
  assert.throws(() => signSvg(`<svg width="20cm" height="10cm" viewBox="0 0 720 400"></svg>`, { url: URL }), /px or a viewBox/);
  assert.doesNotThrow(() => signSvg(`<svg width="100%" viewBox="0 0 720 400"></svg>`, { url: URL }));
});

// --- story-check gate -------------------------------------------------------------------------------

test("story-check: the signed fixture passes the signature gate, crediting its post", async () => {
  const r = byId(await checkStoryPackage(GOOD), "signature");
  assert.equal(r.pass, true, r.message);
  assert.match(r.message, /datahub\.io\/blog\/good-story/);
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

test("story-check: with no datahub.io/blog URL in the README, all images must still credit one page", async () => {
  const dir = copyGood();
  const readme = join(dir, "README.md");
  writeFileSync(readme, readFileSync(readme, "utf8").replace(/https:\/\/datahub\.io\/blog\/good-story\/_r\/-\//g, "./"));
  let r = byId(await checkStoryPackage(dir), "signature");
  assert.equal(r.pass, true, r.message);
  assert.match(r.message, /no datahub\.io\/blog\/<slug>/);
  const p = join(dir, "good-story-growth.svg");
  writeFileSync(p, signSvg(readFileSync(p, "utf8"), { url: blogUrl("another-post"), role: "only" }));
  r = byId(await checkStoryPackage(dir), "signature");
  assert.equal(r.pass, false);
  assert.match(r.message, /2 different pages/);
  rmSync(dir, { recursive: true, force: true });
});

test("sign-images flags a PNG beside an SVG it signs as stale, and exits 1", () => {
  const dir = copyGood();
  const p = join(dir, "good-story-growth.svg");
  writeFileSync(p, unsignSvg(readFileSync(p, "utf8")));
  writeFileSync(join(dir, "good-story-growth.png"), "old");
  const run = spawnSync(process.execPath, [SIGN, dir, "--slug", "good-story"], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /stale {4}good-story-growth\.png/);
  rmSync(dir, { recursive: true, force: true });
});

// --- sign-images.mjs ----------------------------------------------------------------------------------

test("sign-images signs every chart SVG for its device, lists cards untouched, and --check exits 1 on unsigned", () => {
  const dir = copyGood();
  for (const f of ["good-story-growth.svg", "good-story-share.svg", "good-story-share-mobile.svg"]) writeFileSync(join(dir, f), unsignSvg(readFileSync(join(dir, f), "utf8")));
  const card = `<svg xmlns="http://www.w3.org/2000/svg" data-dp-card="portrait" viewBox="0 0 1080 1350"></svg>`;
  writeFileSync(join(dir, "good-story-card.svg"), card);
  const check = spawnSync(process.execPath, [SIGN, dir, "--slug", "good-story", "--check"], { encoding: "utf8" });
  assert.equal(check.status, 1);
  assert.match(check.stdout, /would sign 3/);
  const run = spawnSync(process.execPath, [SIGN, dir, "--slug", "good-story"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /card {5}good-story-card\.svg: fixed size/);
  const size = (f) => parseSvg(readFileSync(join(dir, f), "utf8")).signature.texts[0].size;
  assert.equal(size("good-story-share.svg"), 12); // desktop, has a -mobile sibling
  assert.equal(size("good-story-share-mobile.svg"), 13);
  assert.equal(size("good-story-growth.svg"), signatureSize(parseSvg(readFileSync(join(dir, "good-story-growth.svg"), "utf8")).width, "only"));
  assert.equal(readFileSync(join(dir, "good-story-card.svg"), "utf8"), card);
  assert.deepEqual(signPackage(dir, { url: URL, check: true }).signed, []); // idempotent
  assert.equal(spawnSync(process.execPath, [SIGN, dir, "--slug", "good-story", "--check"]).status, 0);
  assert.equal(spawnSync(process.execPath, [SIGN, dir]).status, 2);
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

test("template: chart() signs desktop and mobile, crediting blogUrl(slug) or an explicit url", needsPlot, async () => {
  const { t, ws } = await loadTemplate();
  const rows = [{ x: 1, y: 2 }, { x: 2, y: 3 }];
  const spec = { title: "Up from 2 to 3 between year 1 and year 2", subtitle: "Units", source: "Source: test 2020", plot: () => ({ marks: [t.Plot.line(rows, { x: "x", y: "y", stroke: t.C.accent })] }) };
  const built = t.chart({ slug: "file-stem", ...spec });
  for (const role of ["desktop", "mobile"]) assert.equal(checkSignature([{ path: role, svg: built[role], role }], { url: "datahub.io/blog/file-stem" }).pass, true);
  const other = t.chart({ slug: "file-stem", url: t.blogUrl("the-post"), ...spec });
  assert.match(other.mobile, /data-dh-signature="datahub\.io\/blog\/the-post"/);
  rmSync(ws, { recursive: true, force: true });
});

test("template: card() draws the signature inside the card, in the safe zone, at 32 px or more", needsPlot, async () => {
  const { t, ws } = await loadTemplate();
  const social = { title: "Heat deaths tripled", hero: "555", heroLabel: "in 2023, against 161", subtitle: "US, 1997–2025", alt: "Heat deaths reached 555 in 2023." };
  for (const size of ["portrait", "square", "link"]) {
    const svg = t.card({ slug: "us-heat-deaths-vs-decade", size, social, source: "Source: CDC WONDER, 1999–2023" });
    assert.doesNotMatch(svg, />datahub\.io</); // the old text mark is gone
    const r = checkSignature([{ path: size, svg, role: "card" }], { url: "datahub.io/blog/us-heat-deaths-vs-decade" });
    assert.equal(r.pass, true, `${size}: ${r.message}`);
    assert.deepEqual(checkCards([{ path: size, svg }]).filter((x) => !x.pass).map((x) => x.message), []);
  }
  assert.throws(() => t.card({ slug: "x".repeat(80), social, source: "Source: CDC" }), /too long/);
  rmSync(ws, { recursive: true, force: true });
});
