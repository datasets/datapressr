import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { faultChecks, parseCsv, linkStatus, collectLinks, loadDataset, CHECKS } from "./fault-checks.mjs";

// A dataset with nothing wrong. Each test changes one thing and expects one check to fire.
const PKG = {
  name: "widgets",
  title: "Widgets",
  description: "Annual widgets made in Ruritania since 2000.",
  licenses: [{ name: "CC0-1.0", path: "https://creativecommons.org/publicdomain/zero/1.0/" }],
  sources: [{ title: "Ruritanian Statistics Office", path: "https://stats.example.org/widgets" }],
  resources: [{ name: "widgets-by-year", path: "data/widgets.csv", schema: { fields: [{ name: "year", type: "year" }, { name: "town", type: "string" }, { name: "widgets", type: "integer" }] } }],
  views: [{ name: "v", title: "Widgets doubled in two years", spec: { marks: [{ type: "line", x: "year", y: "widgets" }] } }],
};
const ROWS = ["year,town,widgets", ...Array.from({ length: 40 }, (_, i) => `${2000 + (i % 20)},Town ${i},${100 + i * 7}`)];
const README = "Annual widgets made in Ruritania.\n\n## Source and licence\n\nRuritanian Statistics Office, public domain.\n";
const JOB = "on:\n  schedule:\n    - cron: '0 6 * * 1'\njobs:\n  run:\n    steps:\n      - run: python scripts/build.py\n      - uses: datasets/datapressr/.github/actions/data-gate@main\n      - run: git commit -am refresh && git push\n";

function make({ pkg = PKG, rows = ROWS, readme = README, job = null, extra = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "fault-checks-"));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "datapackage.json"), JSON.stringify(pkg));
  writeFileSync(join(dir, "data/widgets.csv"), rows.join("\n") + "\n");
  writeFileSync(join(dir, "README.md"), readme);
  if (job) { mkdirSync(join(dir, ".github/workflows"), { recursive: true }); writeFileSync(join(dir, ".github/workflows/refresh.yml"), job); }
  for (const [f, text] of Object.entries(extra)) writeFileSync(join(dir, f), text);
  return dir;
}
function ids(opts) {
  const dir = make(opts);
  try { return faultChecks(dir).map((f) => f.id); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const withRow = (...lines) => [...ROWS, ...lines];

test("a clean dataset raises nothing, with or without a refresh job", () => {
  assert.deepEqual(ids(), []);
  assert.deepEqual(ids({ job: JOB }), []);
});

test("parseCsv reads quoted cells, doubled quotes and CRLF, and keeps a bare carriage return", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\n1,afar\r\n'), [["a", "b"], ["x, y", 'say "hi"'], ["1", "afar"]]);
  assert.deepEqual(parseCsv('a,b\n"afar\r",2\n')[1], ["afar\r", "2"]);
});

test("garbled-text: broken accents, HTML codes, stray backslashes and carriage returns", () => {
  assert.deepEqual(ids({ rows: withRow("2001,GuipÃºzcoa,5") }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow("2001,Marks &amp; Co,5") }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow("2001,Xi\\'AN,5") }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow('2001,"afar\r",5') }), ["garbled-text"]);
  assert.deepEqual(ids({ rows: withRow("2001,\\Alaska,5") }), ["garbled-text"]);
  // Real accents and a Windows path are fine.
  assert.deepEqual(ids({ rows: withRow("2001,Mönchengladbach São Tomé,5") }), []);
});

test("footnote-marks: a Wikipedia footnote left on a name", () => {
  assert.deepEqual(ids({ rows: withRow('2001,"Miami-Dade County, Florida[3]",5') }), ["footnote-marks"]);
  assert.deepEqual(ids({ rows: withRow("2001,Array[3] of things,5") }), []);
});

test("empty-rows: blank rows and a note in the last row", () => {
  assert.deepEqual(ids({ rows: withRow(",,") }), ["empty-rows"]);
  assert.deepEqual(ids({ rows: withRow("File Creation Time: 1224202618:02,,") }), ["empty-rows"]);
});

test("lost-zeros: a count column where nothing ends in 0", () => {
  const rows = ["year,town,widgets", ...Array.from({ length: 400 }, (_, i) => `2000,T${i},${String(1000 + i * 37).replace(/0+$/, "") || 1}`)];
  assert.ok(ids({ rows }).includes("lost-zeros"));
  const fine = ["year,town,widgets", ...Array.from({ length: 400 }, (_, i) => `2000,T${i},${1000 + i * 37}`)];
  assert.deepEqual(ids({ rows: fine }), []);
  // Codes are not counts: county codes rarely end in 0.
  const codes = ["year,town,fips_code", ...Array.from({ length: 400 }, (_, i) => `2000,T${i},${1001 + i * 2}`)];
  assert.deepEqual(ids({ pkg: { ...PKG, resources: [{ name: "c", path: "data/widgets.csv" }] }, rows: codes }), []);
});

test("not-a-table: no header, or rows that do not line up", () => {
  assert.deepEqual(ids({ rows: Array.from({ length: 20 }, (_, i) => `1,2,${i},4`) }), ["not-a-table"]);
  // A wide table with years across the top is a table.
  const pkg = { ...PKG, resources: [{ name: "wide", path: "data/widgets.csv" }] };
  assert.deepEqual(ids({ pkg, rows: ["country,1995,1996,1997", ...Array.from({ length: 20 }, (_, i) => `C${i},1.5,2.5,3.5`)] }), []);
  assert.deepEqual(ids({ rows: ["a,b,c", ...Array.from({ length: 20 }, (_, i) => `{0 ${i},5 1`)] }), ["not-a-table"]);
});

test("second-datapackage: another datapackage file beside the real one", () => {
  assert.deepEqual(ids({ extra: { "datapackage-all.json": "{}" } }), ["second-datapackage"]);
});

test("readme-row-counts: a count that is close to the file's but not it", () => {
  assert.deepEqual(ids({ readme: README + "\nThe file has 39 rows.\n" }), []); // under 100: not judged
  const rows = ["year,town,widgets", ...Array.from({ length: 1611 }, (_, i) => `2000,T${i},${100 + i}`)];
  assert.deepEqual(ids({ rows, readme: README + "\nThe file has 1,610 rows.\n" }), ["readme-row-counts"]);
  assert.deepEqual(ids({ rows, readme: README + "\nThe file has 1,611 rows.\n" }), []);
  // A count for a subset, far from any file's, is left alone.
  assert.deepEqual(ids({ rows, readme: README + "\nOf these, 400 rows are towns.\n" }), []);
  // A count given with its date is true as written.
  assert.deepEqual(ids({ rows, readme: README + "\nThe first edition had 1,605 rows on 28 November 2026.\n" }), []);
  // A rounded count is not a stale one.
  assert.deepEqual(ids({ rows, readme: README + "\nAbout 1,600 rows.\n" }), []);
});

test("upkeep-text: the README promises a review the job does not do", () => {
  const readme = README + "\n## Upkeep\n\nThe weekly job opens a review branch and never commits to main.\n";
  assert.deepEqual(ids({ readme, job: JOB }), ["upkeep-text"]);
  const viaPr = JOB.replace("git push", "git checkout -b review && git push origin review");
  assert.deepEqual(ids({ readme, job: viaPr }), []);
  assert.deepEqual(ids({ readme }), []); // no job: nothing to contradict
});

test("links: collected from README and metadata; only a clear 'gone' counts as dead", async () => {
  const dir = make({ readme: README + "\nSee [the list](https://stats.test/list) and [a file](https://stats.test/files/Table%20(Standard).xlsx). And https://gone.test/x.\nThe build calls `https://api.stats.test/v2/` and https://sdmx.stats.test/public/rest/.\n" });
  try {
    const links = collectLinks(loadDataset(dir));
    assert.deepEqual(links.sort(), ["https://gone.test/x", "https://stats.test/files/Table%20(Standard).xlsx", "https://stats.test/list", "https://creativecommons.org/publicdomain/zero/1.0/"].sort());
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const reply = (status) => async () => ({ status, ok: status < 400, body: null });
  assert.equal(await linkStatus("https://a.test", { fetchImpl: reply(200) }), "ok");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: reply(404) }), "dead");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: reply(403) }), "unknown");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: async () => { throw Object.assign(new Error("x"), { cause: { code: "ENOTFOUND" } }); } }), "dead");
  assert.equal(await linkStatus("https://a.test", { fetchImpl: async () => { throw new Error("timeout"); } }), "unknown");
});

test("every check has a test above", () => {
  const text = readFileSync(new URL(import.meta.url), "utf8");
  for (const id of Object.keys(CHECKS)) assert.ok(text.includes(`test("${id}`), id);
});

// ---- added January 2027 (datapressr-uve): each from the fault named in its title ----------

const only = (id, opts) => { const dir = make(opts); try { return faultChecks(dir, { only: [id] }).map((f) => f.message); } finally { rmSync(dir, { recursive: true, force: true }); } };
const res = (fields, extra = {}) => ({ ...PKG, resources: [{ name: "widgets-by-year", path: "data/widgets.csv", schema: { fields: fields.map((n) => (typeof n === "string" ? { name: n } : n)) }, ...extra }] });
const LIVING = (views) => ({ ...PKG, upkeep: { mode: "living" }, views });

test("lost-leading-zeros: uk-sic-2007-condensed and county FIPS codes stored as numbers", () => {
  const sic = ["sic_code,sic_description", ..."1110 1120 1130 1140 1150 1160 1190 1210 1220 1230".split(" ").map((c) => `${c},Growing ${c}`), ...Array.from({ length: 40 }, (_, i) => `${10110 + i * 10},Making ${i}`)];
  assert.match(only("lost-leading-zeros", { rows: sic })[0], /sic_code: 10 of 50 codes have 4 digits where the rest have 5, e\.g\. "1110"/);
  const fips = ["FIPS_Code,County", ...Array.from({ length: 30 }, (_, i) => `${1001 + i * 2},Autauga ${i}`), ...Array.from({ length: 60 }, (_, i) => `${20001 + i * 2},Kansas ${i}`)];
  assert.equal(only("lost-leading-zeros", { rows: fips }).length, 1);
  // The zeros are there; a code list with parents (51 above 511); and a count, not a code.
  assert.deepEqual(only("lost-leading-zeros", { rows: sic.map((l) => l.replace(/^(\d{4}),/, "0$1,")) }), []);
  assert.deepEqual(only("lost-leading-zeros", { rows: ["naics_code,name", ...Array.from({ length: 30 }, (_, i) => `${1110 + i},a`), ...Array.from({ length: 30 }, (_, i) => `${11100 + i * 10},b`)] }), []);
  assert.deepEqual(only("lost-leading-zeros", { rows: ["year,births", ...Array.from({ length: 60 }, (_, i) => `${1900 + i},${9800 + i * 100}`)] }), []);
});

test("lost-leading-zeros: codes written as decimals (1.0)", () => {
  assert.match(only("lost-leading-zeros", { rows: ["region_code,n", ...Array.from({ length: 30 }, (_, i) => `${i + 1}.0,${i}`)] })[0], /region_code: every code is written as a decimal, e\.g\. "1\.0"/);
});

test("cut-names: nyse-other-listings cut company names at the first hyphen", () => {
  const rows = ["ACT Symbol,Company Name", ...Array.from({ length: 60 }, (_, i) => `S${i},Alcoa Corporation ${i}`)];
  assert.match(only("cut-names", { rows: [...rows, "NABL,N", "OI,O", "UHAL,U", "UHAL.B,U"] })[0], /Company Name: 4 names of one letter/);
  assert.deepEqual(only("cut-names", { rows }), []);
  // Films called "M" and "Z" are real titles.
  assert.deepEqual(only("cut-names", { rows: [...rows, "1,M", "2,Z", "3,X"].map((l) => l.replace("Company Name", "title")) }), []);
});

test("half-replaced-words: lymph, where no became false inside normal", () => {
  const rows = ["lymphatics,by_pass,class", ...Array.from({ length: 30 }, (_, i) => `arched,${i % 2 ? "true" : "false"},fibrosis`)];
  assert.match(only("half-replaced-words", { rows: [...rows, "falsermal,false,falsermal"] })[0], /"falsermal"/);
  assert.match(only("half-replaced-words", { rows: ["age,mefalsepause,irradiat", "40,premefalse,true", "50,x,false"] })[0], /mefalsepause/);
  assert.deepEqual(only("half-replaced-words", { rows: [...rows, "a falsetto voice,false,falsehood"] }), []);
});

test("lost-letters: crunchcrawl, letters replaced by question marks", () => {
  const bad = ["2001,9942 C?te-de-Liesse,1", "2001,B?timent L - 1 rue de Terre Neuve,2", '2001,"S?gereistrasse 10, P.O. Box",3'];
  assert.match(only("lost-letters", { rows: withRow(...bad) })[0], /3 values with a question mark inside a word/);
  // Said on the page (earthquakes), a web address, a question.
  assert.deepEqual(only("lost-letters", { rows: withRow(...bad), readme: README + "\nSome place names have a question mark where the source lost a letter.\n" }), []);
  assert.deepEqual(only("lost-letters", { rows: withRow("2001,https://x.org/a?b=c,1", "2001,http://x.org/a?bcd,1", "2001,http://x.org/q?r,1", "2001,Who? me,1") }), []);
});

test("dates-out-of-order: interest-rates-gb, where three changes sat before the one they followed", () => {
  const rates = ["date,rate", ...Array.from({ length: 20 }, (_, i) => `20${String(i).padStart(2, "0")}-03-01,${i}`), "2022-11-03,3", "2022-08-04,1.75", "2022-05-05,1", "2022-12-15,3.5"];
  assert.match(only("dates-out-of-order", { rows: rates })[0], /date.*2022-08-04 comes after 2022-11-03/);
  assert.deepEqual(only("dates-out-of-order", { rows: [rates[0], ...rates.slice(1).sort()] }), []);
  assert.deepEqual(only("dates-out-of-order", { rows: [rates[0], ...rates.slice(1).sort().reverse()] }), []);
  // Several places per date, or a table in another order on purpose (a ranking), is not one series.
  assert.deepEqual(only("dates-out-of-order", { rows: ["date,rate", ...Array.from({ length: 30 }, (_, i) => `20${String((i * 7) % 30).padStart(2, "0")}-01-01,${i}`)] }), []);
});

test("year-is-another-column: land-matrix read a deal's size as its year", () => {
  const rows = ["Deal;Country;Year;Hectares", ...Array.from({ length: 12 }, (_, i) => `${i};Laos;${1900 + i * 9};${1900 + i * 9}`), ...Array.from({ length: 40 }, (_, i) => `${i + 50};Ghana;;${10000 + i * 777}`)];
  const pkg = res(["Deal", "Country", "Year", "Hectares"], { dialect: { delimiter: ";" } });
  assert.match(only("year-is-another-column", { pkg, rows })[0], /Year equals Hectares in all 12 rows/);
  assert.deepEqual(only("year-is-another-column", { pkg, rows: rows.map((l, i) => (i && i < 13 ? l.replace(/;\d+;/, `;${1990 + i};`) : l)) }), []);
});

test("repeated-key: two rows with the same declared key, or a key cell left empty", () => {
  const pkg = res(["year", "town", "widgets"]); pkg.resources[0].schema.primaryKey = ["year", "town"];
  assert.match(only("repeated-key", { pkg, rows: withRow("2000,Town 0,999") })[0], /1 row repeats the key year, town/);
  assert.match(only("repeated-key", { pkg, rows: withRow("2000,,999") })[0], /1 row has no value in its key/);
  assert.deepEqual(only("repeated-key", { pkg }), []);
});

test("impossible-share: cash-surplus-deficit gave the United States -371% of GDP", () => {
  const fields = ["Country", "Year", { name: "Value", description: "Cash surplus or deficit, % of GDP" }];
  const rows = ["Country,Year,Value", ...Array.from({ length: 40 }, (_, i) => `Chad,${1970 + i},${(i % 7) - 3}`)];
  assert.match(only("impossible-share", { pkg: res(fields), rows: [...rows, ...[2009, 2010, 2011, 2012, 2013].map((y) => `United States,${y},-371.1`)] })[0], /Value.*"-371\.1"/);
  assert.deepEqual(only("impossible-share", { pkg: res(fields), rows }), []);
});

test("baseline-not-zero: an owid-datasets anomaly series had every year 100 too late", () => {
  const pkg = res(["year", { name: "anomaly", description: "Temperature difference from the 1951-1980 average" }]);
  const series = (shift) => ["year,anomaly", ...Array.from({ length: 140 }, (_, i) => { const y = 1880 + i; return `${y},${((y - shift - 1965.5) * 0.02).toFixed(3)}`; })];
  assert.match(only("baseline-not-zero", { pkg, rows: series(40) })[0], /anomaly averages -0\.8 over 1951-1980/);
  assert.deepEqual(only("baseline-not-zero", { pkg, rows: series(0) }), []);
});

test("licence-entry: unece-package-codes spelt the key wrongly, historical-adoption-of-technology used type and url", () => {
  const { licenses, ...bare } = PKG;
  assert.match(only("licence-entry", { pkg: { ...bare, licences: licenses } })[0], /`licences`.*`licenses`/);
  assert.match(only("licence-entry", { pkg: { ...PKG, licenses: [{ type: "odc-pddl", url: "http://opendatacommons.org/licenses/pddl/" }] } })[0], /`name`/);
  assert.match(only("licence-entry", { pkg: { ...PKG, sources: [{ name: "IMF", web: "https://imf.org" }] } })[0], /source "IMF" has no `path`/);
  assert.deepEqual(only("licence-entry", {}), []);
});

test("readme-columns: zopa's README listed six columns the file does not have", () => {
  const zopa = "### Data\n\nDownloaded from the website.\n\n* Expected Lifetime Bad Debt Rate - the prediction for bad debt\n* Expected Annual Bad Debt Rate - the prediction, annualised\n* Loan Value in Market - the total value\n* Loans in Arrears - the value of loans\n* Defaulted Loans - sold\n";
  assert.match(only("readme-columns", { readme: zopa })[0], /5 of 5 .*"Expected Lifetime Bad Debt Rate"/);
  assert.match(only("readme-columns", { readme: "## Columns\n\n- `year`: the year\n- `region`: the region\n- `gadgets`: how many\n" })[0], /2 of 3/);
  assert.deepEqual(only("readme-columns", { readme: "## Columns\n\n- `year`: the year\n- `town`: the town\n- `widgets`: how many\n" }), []);
  assert.deepEqual(only("readme-columns", { readme: "## Data\n\n* One file, updated yearly - see below\n* Made by hand - with care\n* Nothing else - really\n" }), []);
});

const chart = (title, spec) => ({ name: "c", title, specType: "vega-lite", resources: ["widgets-by-year"], spec });
test("chart-stops: netherlands-daily-temperature, cocoa-production: a year typed in as the end of a chart that updates itself", () => {
  const now = new Date("2027-01-01");
  const at = (pkg) => { const dir = make({ pkg }); try { return CHECKS["chart-stops"](loadDataset(dir), { now }); } finally { rmSync(dir, { recursive: true, force: true }); } };
  assert.match(at(LIVING([chart("Hot days", { layer: [{ transform: [{ filter: "datum.yr >= 1997 && datum.yr <= 2026" }] }] })]))[0], /"Hot days".*datum\.yr <= 2026/);
  assert.match(at(LIVING([chart("Sales", { transform: [{ filter: "datum.day >= '2000-12-01' && datum.day <= '2026-10-01'" }] })]))[0], /2026-10-01/);
  assert.match(at(LIVING([chart("Cocoa", { encoding: { x: { scale: { domainMax: 2027 } } } })]))[0], /domainMax/);
  // An average over a period the caption states is a dated figure, not a cut-off line (netherlands-daily-temperature, us-fuel-exports).
  const average = { transform: [{ filter: "datum.yr >= 1997 && datum.yr <= 2026" }, { joinaggregate: [{ op: "mean", field: "n", as: "avg" }] }] };
  assert.deepEqual(at(LIVING([{ ...chart("Hot days", average), description: "Averages for 1961 to 1990 and 1997 to 2026." }])), []);
  assert.equal(at(LIVING([chart("Hot days", average)])).length, 1);
  // A past period, a chart whose title names the year, and a frozen dataset are meant to stop.
  assert.deepEqual(at(LIVING([chart("Before the war", { transform: [{ filter: "datum.year <= 1939" }] })])), []);
  assert.deepEqual(at(LIVING([chart("Sales to October 2026", { transform: [{ filter: "datum.day <= '2026-10-01'" }] })])), []);
  assert.deepEqual(at({ ...LIVING([chart("Hot days", { transform: [{ filter: "datum.yr <= 2026" }] })]), upkeep: { mode: "frozen" } }), []);
});

const jobWith = (script, job = JOB) => ({ job, extra: { "fetch.py": script } });
test("job-script: membership-to-copyright-treaties found no rows, kept the old file and stayed green", () => {
  assert.match(only("job-script", jobWith('    if not pdf_links:\n        print(\n            "No treaty results links discovered from current WIPO page structure; keeping existing dataset."\n        )\n        return\n'))[0], /fetch\.py: .*keeping existing dataset.*fail/);
  assert.deepEqual(only("job-script", jobWith('    if not rows:\n        raise SystemExit("no rows: keeping existing dataset")\n')), []);
});

test("job-script: interest-rates-gb posed as a browser; publicbodies turned certificate checks off", () => {
  assert.match(only("job-script", jobWith('H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}\n'))[0], /poses as a web browser/);
  assert.match(only("job-script", jobWith("requests.get(url, verify=False)\n"))[0], /certificate/);
  assert.deepEqual(only("job-script", jobWith('H = {"User-Agent": "Mozilla/5.0 (compatible; datahub.io core datasets)"}\n')), []);
});

test("job-script: threatened-species started at page 1 of a source that counts from 0", () => {
  const loop = "    page = 1\n    while True:\n        results = fetch_page(page)\n        if not results: break\n        rows += results\n        page += 1\n";
  assert.match(only("job-script", jobWith(loop))[0], /starts at page 1 .*total/);
  assert.deepEqual(only("job-script", jobWith(loop + '    assert len(rows) == payload["total"]\n')), []);
});

test("job-save: football-datasets never saved a new season; a job with no save step at all", () => {
  const job = (gate, save) => `on:\n  schedule:\n    - cron: '0 6 * * 1'\njobs:\n  run:\n    steps:\n      - run: python scripts/build.py\n${gate}      - run: |\n${save}`;
  const save = '          git diff --quiet && echo "No changes" || (git add data/ && git commit -m u && git push)\n';
  assert.match(only("job-save", { job: job("", save) })[0], /git diff --quiet.*new file/);
  // The shared gate tells git about new files, in data/ unless told otherwise.
  const gate = "      - uses: datasets/datapressr/.github/actions/data-gate@main\n";
  assert.deepEqual(only("job-save", { job: job(gate, save) }), []);
  assert.match(only("job-save", { job: job(gate, save.replace("data/", "datasets/")) })[0], /datasets\//);
  assert.deepEqual(only("job-save", { job: job(gate + "        with:\n          data-dir: datasets\n", save.replace("data/", "datasets/")) }), []);
  assert.match(only("job-save", { job: job("", "          echo built\n") })[0], /never saves/);
  assert.deepEqual(only("job-save", { job: job("", "          echo built\n      - uses: EndBug/add-and-commit@v9\n") }), []);
});

test("no-chart: cash-surplus-deficit's page had none", () => {
  const { views, ...bare } = PKG;
  assert.equal(only("no-chart", { pkg: bare }).length, 1);
  assert.deepEqual(only("no-chart", {}), []);
});

test("garbled-text leaves real backslashes in company names alone (sec-company-identifiers)", () => {
  assert.deepEqual(only("garbled-text", { rows: withRow("2001,BANK OF GRANITE CORP \\NC\\,5", "2001,MACERICH CO \\NY,5") }), []);
});

test("a declared delimiter is used, so a semicolon file is not read as one wide column", () => {
  const pkg = res(["a", "b", "c"], { dialect: { delimiter: ";" } });
  assert.deepEqual(loadDataset(make({ pkg, rows: ["a;b;c", '1;"x;y";3'] })).tables[0].rows, [["1", "x;y", "3"]]);
});

// ---- false alarms met when the checks were first run over every live dataset (1 January 2027) ----

test("values the README owns up to are not reported again (openflights-routes, us-kindergarten-vaccination)", () => {
  const rows = withRow("2001,Xi\\'AN,5", "2001,\ufffd. x,5");
  assert.equal(only("garbled-text", { rows }).length, 2);
  assert.deepEqual(only("garbled-text", { rows, readme: README + "\nSome of the source's symbols arrive garbled; they are kept as published.\n" }), []);
});

test("a file with old Mac line endings is rows, and a table of 10,000 columns is a table (five-thirty-eight-datasets, openml-datasets)", () => {
  const dir = make(); writeFileSync(join(dir, "data/widgets.csv"), "airline,incidents_85_99\rAer Lingus,2\rAeroflot,76\r\n");
  assert.equal(loadDataset(dir).tables[0].rows.length, 2);
  const wide = (v) => Array.from({ length: 1200 }, (_, i) => `${v}${i}`).join(",");
  assert.deepEqual(only("not-a-table", { rows: [wide("w"), ...Array.from({ length: 6 }, () => wide(""))] }), []);
});

test("Equatorial Guinea's balance of -558% of GDP in 1992 is the IMF's own figure (imf-world-economic-outlook)", () => {
  const fields = ["Country", "Year", { name: "gov_balance", description: "Government balance, % of GDP" }];
  assert.deepEqual(only("impossible-share", { pkg: res(fields), rows: ["Country,Year,gov_balance", "Equatorial Guinea,1992,-557.5"] }), []);
});

test("a semicolon file whose delimiter nobody declared is still read (land-matrix)", () => {
  assert.equal(loadDataset(make({ rows: ["a;b;c;d", "1;2;3;4"] })).tables[0].header.length, 4);
});

test("a page loop in a dataset without a schedule is checked too (threatened-species)", () => {
  const loop = "    page = 1\n    while True:\n        rows += fetch_page(page)\n        page += 1\n";
  assert.equal(only("job-script", { extra: { "data.py": loop } }).length, 1);
});

test("dead-links: archived copies and sites that answer scripts 'not found' are left out, and each dead link is asked twice", async () => {
  const asked = [];
  const fetchImpl = async (url) => { asked.push(url); return { status: url.includes("flaky") && asked.filter((u) => u === url).length > 1 ? 200 : 404, ok: false, body: null }; };
  const ds = { pkg: PKG, readme: "[a](https://gone.org/x) [b](https://flaky.org/y) [c](https://web.archive.org/web/2020/https://gone.org/) [d](https://www.cdc.gov/page) [e](https://population.un.org/wpp)" };
  const { deadLinks } = await import("./fault-checks.mjs");
  const out = await deadLinks({ ...ds, pkg: {} }, { fetchImpl, pause: 0 });
  assert.match(out[0], /^1 dead link .*https:\/\/gone\.org\/x/);
  assert.ok(!asked.some((u) => /archive\.org|cdc\.gov|un\.org/.test(u)));
});

test("job-gate: top-level-domain-names and four others saved whatever they fetched, with no data gate", () => {
  const gate = "      - uses: datasets/datapressr/.github/actions/data-gate@main\n";
  const job = (a, b = "") => `on:\n  schedule:\n    - cron: '0 6 * * 1'\njobs:\n  run:\n    steps:\n      - run: python scripts/build.py\n${a}      - run: git add data && git commit -m u && git push\n${b}`;
  assert.match(only("job-gate", { job: job("") })[0], /refresh\.yml saves new data without the data gate/);
  assert.deepEqual(only("job-gate", { job: job(gate) }), []);
  assert.match(only("job-gate", { job: job("", gate) })[0], /after it has saved/);
  // A job that saves no data (a weekly tidy of issues, a page build) needs none.
  assert.deepEqual(only("job-gate", { job: "on:\n  schedule:\n    - cron: '0 6 * * 1'\njobs:\n  run:\n    steps:\n      - run: gh issue list\n" }), []);
});
