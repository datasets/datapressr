// The dataset-page skill's checker (skills/dataset-page/scripts/check-page.mjs)
// against the faults reviewers kept fixing on live pages in December 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkPage, markdownLinks } from "../skills/dataset-page/scripts/check-page.mjs";
import { ignoredSettings, previewHtml } from "../skills/dataset-page/scripts/look.mjs";

const line = { type: "line", x: "year", y: "warheads", stroke: "#111827" };
const PKG = {
  name: "nuclear-warheads",
  title: "Nuclear Warhead Stockpiles by Country",
  description: "The world's nuclear arsenal peaked at about 70,000 warheads in 1986 and is down to about 12,000. Estimated warheads held by each country every year since 1945, from the Federation of American Scientists.",
  licenses: [{ name: "PDDL-1.0", path: "https://opendatacommons.org/licenses/pddl/1-0/" }],
  keywords: ["nuclear weapons", "nuclear warheads", "arms control", "defence", "FAS"],
  resources: [{ name: "world", path: "data/world.csv" }],
  views: [{
    name: "total", title: "The world's nuclear arsenal is down by four-fifths since 1986", resourceName: "world", specType: "plot",
    description: "Estimated warheads in the world. The total peaked at about 70,000 in 1986 and was about 12,000 in 2026.",
    spec: { x: { tickFormat: "d" }, y: { label: "Warheads", tickFormat: ",d" }, marks: [line] },
  }],
};
const README = "The world held about 12,000 warheads in 2026.\n\n## What stands out\n\nx\n\n## Data\n\nx\n\n## Caveats\n\nx\n\n## Source and licence\n\nx\n\n## Upkeep\n\nx\n";

function check(mutate = () => {}, readme = README) {
  const dir = mkdtempSync(join(tmpdir(), "check-page-"));
  const pkg = structuredClone(PKG);
  mutate(pkg);
  writeFileSync(join(dir, "datapackage.json"), JSON.stringify(pkg));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "data/world.csv"), "year,warheads\n1986,70374\n2026,12187\n");
  writeFileSync(join(dir, "data/mixed.csv"), "length,n\n4,20\n5,30\n12 or more,1\n");
  writeFileSync(join(dir, "data/words.csv"), "length,n\n4 characters,20\n12 or more,1\n");
  writeFileSync(join(dir, "data/age.csv"), "country,men\nChile,69\nLuxembourg,60\n");
  writeFileSync(join(dir, "README.md"), readme);
  return checkPage(dir);
}

test("a dot limited by a filter to one point is not a dot on every point", () => {
  const { errors } = check((p) => { p.views[0].spec.marks.push({ type: "dot", x: "year", y: "warheads", fill: "#111827", filter: { field: "year", eq: 1986 } }); });
  assert.deepEqual(errors, []);
});

test("a Commons entry may host data under the publisher's own written permission, if the README links to it", () => {
  const terms = "https://example.org/terms", say = (name, readme) => check((p) => { p.commons = { type: "dataset" }; p.licenses = [{ name, path: terms }]; }, readme).errors.filter((e) => /hosted data needs an open licence/.test(e)).length;
  assert.equal(say("Reuse allowed by its makers", `${README}\n[terms](${terms})`), 0);
  assert.equal(say("Reuse allowed by its makers", README), 1);
  assert.equal(say("No licence stated", `${README}\n[terms](${terms})`), 1);
  assert.equal(say("CC-BY-NC-4.0", `${README}\n[terms](${terms})`), 1);
});

test("a page written to the rules has no errors or warnings", () => {
  assert.deepEqual(check(), { errors: [], warnings: [] });
});

for (const [name, mutate, level, pattern] of [
  ["a description that opens with what the file covers", (p) => { p.description = "Estimates of nuclear warheads held by each country from 1945 to 2026, compiled from the yearly figures of the Federation of American Scientists."; }, "errors", /no finding/],
  ["an opener whose only number is a figure of speech", (p) => { p.description = "Data for the first time on zinc in one place. Tonnes of zinc mined by country every year since 1970, from the US Geological Survey."; }, "errors", /no finding/],
  ["a scope opener that happens to hold a number", (p) => { p.description = "The number of warheads held by nine countries since 1945. The total peaked at about 70,000 in 1986 and has since fallen to about 12,000."; }, "warnings", /what the file covers/],
  ["method in the description", (p) => { p.description += " Frozen snapshot, 820 rows."; }, "errors", /method, licence or upkeep/],
  ["an overlong description", (p) => { p.description += " More.".repeat(30); }, "errors", /300 at most/],
  ["an overlong title", (p) => { p.title = "Estimated Nuclear Warhead Stockpiles by Country and Year from the FAS"; }, "errors", /3 to 8/],
  ["no chart", (p) => { p.views = []; }, "errors", /no chart/],
  ["a chart title that names a topic", (p) => { p.views[0].title = "Nuclear warheads by year"; }, "warnings", /may be a topic/],
  ["a dot on every point of a line", (p) => { p.views[0].spec.marks.push({ type: "dot", x: "year", y: "warheads", fill: "#111827" }); }, "errors", /a dot on every point/],
  ["a setting DataHub ignores", (p) => { p.views[0].spec.marks[0].strokeWidth = 3; }, "errors", /DataHub ignores mark 1 \(line\): strokeWidth/],
  ["a count of places passed off as a finding", (p) => { p.description = "Estimated nuclear warheads held by nine countries from 1945 to 2026, with military stockpiles and retired warheads for each country."; }, "errors", /no finding/],
  ["a named colour", (p) => { p.views[0].spec.marks[0].stroke = "steelblue"; }, "warnings", /house style/],
  ["no chart where there are figures", (p) => { p.views = []; p.resources[0].schema = { fields: [{ name: "warheads", type: "integer" }] }; }, "errors", /no chart/],
  ["a filter DataHub ignores", (p) => { p.views[0].spec.marks[0].filter = { year: 1986 }; }, "errors", /draws every row/],
  ["a filter on text", (p) => { p.views[0].spec.marks.push({ type: "text", x: "year", y: "warheads", text: "year", filter: { field: "year", eq: 1986 } }); }, "errors", /every row gets a label/],
  ["no axis label", (p) => { delete p.views[0].spec.y.label; }, "errors", /no label with its unit/],
  ["the default blue", (p) => { delete p.views[0].spec.marks[0].stroke; }, "warnings", /default blue/],
  ["data that runs off a fixed axis", (p) => { p.views[0].spec.y.domain = [0, 60000]; }, "errors", /cut off/],
  ["then and now drawn as overlaid bars", (p) => { p.views[0].spec = { x: { label: "Days" }, marks: ["now", "then"].map((x) => ({ type: "barX", x, y: "country", fill: "#111827", sort: "now" })) }; }, "errors", /read as stacked/],
  ["an axis label too long for a phone", (p) => { p.views[0].spec.y.label = "Estimated nuclear warheads held in the world, retired ones included"; }, "warnings", /cut off on a phone/],
  ["a claim from frozen data with no date", (p) => { p.upkeep = { mode: "frozen", snapshot: "2026-12-26" }; p.description = "More than half of the 69,000 works in Tate's collection are by one artist, Turner. Tate's catalogue as it stood in October 2014."; }, "warnings", /reads as true today/],
  ["whole numbers on a narrow axis", (p) => { p.views[0].spec.y.domain = [0, 3]; }, "warnings", /may repeat/],
  ["bars in alphabetical order", (p) => { p.views[0].spec = { x: { label: "Warheads" }, marks: [{ type: "barX", x: "warheads", y: "country", fill: "#111827" }] }; }, "warnings", /alphabetical/],
  ["side-by-side bars in Vega-Lite", (p) => { p.views[0] = { ...p.views[0], specType: "vega-lite", spec: { mark: "bar", encoding: { yOffset: { field: "year" } } } }; }, "errors", /stacks the bars/],
]) test(`flags ${name}`, () => assert.match(check(mutate)[level].join("\n"), pattern));

test("flags a README that opens with a heading or lacks a section", () => {
  const { errors } = check(undefined, README.replace(/^.*\n\n/, "").replace("## Caveats", "## Notes"));
  assert.match(errors.join("\n"), /opens with a heading/);
  assert.match(errors.join("\n"), /no "## Caveats"/);
});

test("a Commons entry needs a screenshot, and an open licence before it hosts data", () => {
  const { errors } = check((p) => { p.commons = { type: "dataset" }; p.licenses = [{ name: "No licence stated" }]; });
  for (const want of [/screenshot\.png: missing/, /commons\.cached/, /hosted data needs an open licence/, /Getting the data/]) assert.match(errors.join("\n"), want);
});

test("the preview escapes text and carries each view's CSV", () => {
  const html = previewHtml({ ...PKG, title: "</script><b>x" }, ["year,warheads\n1986,70374\n"], 800);
  assert.ok(!html.includes("</script><b>x"));
  assert.match(html, /1986,70374/);
  assert.deepEqual(ignoredSettings(PKG.views[0].spec), []);
});

test("a dot ranking with names down the side needs its unit on x, not on y", () => {
  const ranking = (label) => (p) => { p.resources[0].path = "data/age.csv"; p.views[0].spec = { x: { label }, y: { label: null }, marks: [{ type: "dot", x: "men", y: "country", fill: "#111827" }] }; };
  assert.deepEqual(check(ranking("Age, 2024")).errors, []);
  assert.match(check(ranking(null)).errors.join("\n"), /the x axis has no label/);
});

test("bar names that mix numbers and words lose bars on DataHub", () => {
  const bars = (path) => (p) => { p.resources[0].path = path; p.views[0].spec = { x: { label: "Passwords" }, marks: [{ type: "barX", x: "n", y: "length", fill: "#111827", sort: "n" }] }; };
  assert.match(check(bars("data/mixed.csv")).errors.join("\n"), /drops bars/);
  assert.deepEqual(check(bars("data/words.csv")).errors, []);
  const filtered = check((p) => { bars("data/mixed.csv")(p); p.views[0].spec.filter = { field: "n", gte: 5 }; });
  assert.doesNotMatch(filtered.errors.join("\n"), /drops bars/);
  assert.match(filtered.warnings.join("\n"), /drops bars, unless the filter/);
});

test("odd but valid input does not crash the checker", () => {
  assert.ok(check((p) => { p.licenses = { name: "CC0-1.0" }; p.views[0].spec.marks[0].stroke = 3; }));
});

test("a link with brackets is read whole", () => {
  assert.deepEqual(markdownLinks("[Mercury](https://en.wikipedia.org/wiki/Mercury_(planet)) and [a](https://a.org/b)."), ["https://en.wikipedia.org/wiki/Mercury_(planet)", "https://a.org/b"]);
});
