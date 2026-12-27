# Keeping a Core dataset up to date

**Living** means a GitHub Actions job fetches, rebuilds and commits when the source changes. **Frozen** means a dated copy. Choose living when the source will publish again, its terms allow a scheduled script, and GitHub's machines can fetch it. Choose frozen when the series has ended, when it is a calculation over a fixed range (eclipses, moon phases), or the source refuses GitHub, and give the reason in the README.

## Set it up

1. **One command rebuilds everything:** `node scripts/build.mjs` fetches the source, saves it in `archive/` and writes `data/`. Give it an `--offline` flag that builds from the file already in `archive/`, so the next refresh can be rehearsed. Fetching and building in one script is right here, whatever `structure` says about a separate `fetch.ts`. If the download is large (over about 20 MB, or over 2 MB and changing every week, since git keeps every copy) and little of it is used, archive only the rows the build reads, word for word, and stream the rest. A plain CSV needs only Node. For quoted CSV or Excel use a package, as `structure` says: commit `package.json` and `package-lock.json`; `update.yml` installs them. For a zip, call `unzip -p`, which GitHub's machines have.
2. **Copy in** `update.yml` and `keepalive.yml` from this skill's `template/workflows/` to `.github/workflows/`. (GitHub turns scheduled jobs off after 60 quiet days; the keepalive prevents that.)
3. **Set the `cron`** to a day or two after the source publishes, not the 1st by habit. A yearly source, or one with no fixed dates: run every month, so late corrections come through too, with `maxLagDays` twice the longest gap so far. A list people use for being current (domain endings, codes): weekly. If old figures shift slightly all the time (counts from a search, a register), run it quarterly: every change opens an issue for a person. Keep to any hours and request limits in the terms, and raise `timeout-minutes` in `update.yml` (20) if the fetch is long.
4. **Declare it** in `datapackage.json`:

   ```json
   "status": "monitored",
   "upkeep": {
     "mode": "living", "refresh": "monthly", "workflow": ".github/workflows/update.yml", "maxLagDays": 400,
     "gate": { "minRows": 150, "key": ["year", "state"], "dateField": "year", "maxKeyLoss": 0 }
   }
   ```

   `refresh` is how often the job runs: `daily`, `weekly`, `monthly`, `quarterly` or `annual`. `maxLagDays` is how long the data may go unchanged before it counts as stale: the source's own gap between releases plus some slack. `gate` stops bad data: a floor on rows, the key that must stay unique, the date that must not go backwards. A small summary file (ten rows of counts by status) needs only `key` and a `minRows` just under its size. For several files with different keys, put settings per file: `"gate": { "dateField": "year", "resources": { "data/by-state.csv": { "minRows": 150, "key": ["year", "state"] }, "data/total.csv": { "minRows": 50, "key": ["year"] } } }`. `maxKeyLoss` is the share of old keys that may vanish; without it the limit is 5%. A small file whose members change (a top five, a latest-year ranking) needs `"maxKeyLoss": 1`, or the first refresh with new figures blocks itself.
5. **README, under Upkeep:** "Updated monthly by a scheduled job, when [source] publishes new figures ([month] each year)." The checker looks for "updated" and the cadence. If the data is yearly and the job monthly, say both: "Updated yearly, in late September; a scheduled job checks monthly". Look up the release date on the source's release calendar, or from the dates of its last few updates; say in your report if you guessed.
6. **Charts:** no fixed end on the time axis, and titles that stay true for a while ("down by more than four-fifths since 1986"). Where you can, let `build.mjs` write the sentences and labels that quote the newest figure, in `datapackage.json` and in `README.md` (the job commits both): keep the wording in a template with placeholders such as `{{total}}` in `scripts/`, and have the build fill it. If the build writes every number on the page, have it add `NEEDS_A_PERSON=no` to the file named in `$GITHUB_ENV`, and the job opens no issue; leave it out when a sentence stops being true (a new leader, a rise that turned into a fall). If small things need a person every week (new names to read), let them pile up and raise the issue at 15 or so. The rest name their year, so they stay true, and are edited by hand: the job opens an issue when the data changes, and whoever takes it updates them.

A frozen dataset's build checks the first row, the last row and the total, so a cut-off copy cannot pass. It uses `"upkeep": { "mode": "frozen", "snapshot": "YYYY-MM-DD" }` (the day we copied it; if the data itself is older, the description and Upkeep give that date), says "frozen snapshot" and why under Upkeep, and has neither workflow. If the source will publish again, say when ("The next survey is due in May 2027"), so someone knows when to look, and open an issue in the dataset's repo with that month in its title.

## Make the build refuse bad data

- Pick columns by name or by the source's code, never by position.
- Stop with an error when an expected column, country or unit is missing, or a code you don't know appears.
- Stop when the headline number, or any number column you host, is out of any plausible range (check its median and largest value) (a share outside 0 to 100, a country total ten times last year's). The gate checks shape, not scale: a source that switches from percent to a fraction passes it.
- No figure in the source is an empty cell, never 0; if there are real zeros too, say under Data what a 0 means.
- An error in the source itself: say under Caveats which it is, and whether you corrected it or passed it on.
- No rows found, or a page that no longer reads: stop with an error. A job that prints "keeping the old data" and ends green hides the fault for years; let it fail, and what is published stays as it was.
- Turn the source's status codes (estimated, suppressed, unreliable) into a column in plain words, and keep a suppressed value empty, never 0.
- A value that cannot be true (a retirement age of 0): leave it empty, and list it under Caveats. One that is only surprising: keep it, and say so.
- A sudden jump that looks like a change of method: say where under Caveats, and that the source doesn't explain it, if it doesn't. Don't build a finding on it.
- Counts from a search (papers, posts, records matching a word): write the exact search in the README, and test that it finds the same share of things in every year. Tags are often added late, so recent years look low; search words change meaning. Don't claim a rise or fall that could be that.
- If the source's unit is ambiguous (gallons, tons, dollars of which year), find out which, and say on the page how you know.
- Stop when a sizeable figure becomes 0 or halves from one period to the next, new periods included, unless it has really done so before.
- Leave out a year or month that isn't finished, and say so under Caveats, with where it stands if it already beats the last full one. Decide by a rule in the script, not by a year typed in: for example, the year counts once all ten of last year's biggest places have a figure.
- A list that grows through the year (species, sites): stop charts by decade or year at the last full one, and say why the chart's total is lower than the list's.
- A table too big for one file: split it by something that rarely changes for a row (year built, region), and set a higher `maxKeyLoss` on a part whose rows move out as gaps are filled.
- A service that takes one call per year or place: one at a time with a pause and retries, one raw file per call in `archive/`, and skip the files you already have, so a dropped run can carry on.
- Several values in one cell (countries of a species): keep them split by `|` for reading, and add a file with one row per pair for counting.
- A column that belongs to someone else with stricter terms (IUCN's Red List status in another body's file): leave it out of `data/` and out of `archive/`, and say so.
- A value the source withholds keeps its row: empty, with the reason in a status column. If most rows are blank (names given to fewer than five babies), drop them and say so.
- Percentages: find out what they are a share of, by recomputing one, and say it. Entries that are not real ("Baby", "Unknown", "Not named") stay out of rankings.
- Same input, same output: sort the rows, write no run dates into `data/`.
- Require only the data file. If a licence or notes page can't be fetched, keep the archived copy.

## Run it once on GitHub

Not done until this has passed after the first push:

```sh
gh workflow run update.yml -R datasets/<name> && sleep 10
gh run watch -R datasets/<name> --exit-status "$(gh run list -R datasets/<name> -w update.yml -L 1 --json databaseId -q '.[0].databaseId')"
```

Open the log: it really fetched the source (requests or file sizes in the log, a believable running time, no shortcut that reuses saved answers), the data gate ran and passed, and either "Data unchanged" or a commit you expected. If GitHub is refused and your own machine is not, try `curl` in place of `fetch`, 15 seconds between requests, and retries with growing waits. Only then freeze it.

When the job commits new data it opens one issue: the numbers quoted on the page need bringing up to date. Do that with the `dataset-page` skill.

## Sources we know

| Source | What works |
|---|---|
| OECD (sdmx.oecd.org) | `curl`, not `fetch`; wait 15 s between requests; retry 429 and 500 up to 8 times. www.oecd.org refuses scripts, its terms page included |
| Eurostat | plain requests to its API: `https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/<table>/?format=TSV` (or `SDMX-CSV`). Flags follow the number (`p` provisional, `e` estimated, `b` break); `:` is missing. Greece is `EL`, the UK `UK`. Terms: free reuse with credit under its own copyright notice, with exceptions for some non-EU countries: read them |
| GitHub | files from `raw.githubusercontent.com/<owner>/<repo>/<tag>/<path>`, the newest tag from `api.github.com/repos/<owner>/<repo>/releases/latest` (in the job, send `GITHUB_TOKEN` to `api.github.com` only). Take releases, not the main branch, if the project makes them, and change the version you record only when the data changes, so an unrelated release raises no issue. An MIT or BSD licence asks you to keep its copyright line and notice: put both in the README |
| Statistics Canada | its data service (`www150.statcan.gc.ca/t1/wds/rest/getFullTableDownloadCSV/<table>/en` returns a zip address); table pages refuse scripts. Its own open licence asks for a set notice in the README |
| World Bank, ABS, data.gov.sg, IMF APIs | plain requests |
| BLS | `api.bls.gov` only (small daily limit); www.bls.gov and download.bls.gov refuse scripts |
| UNESCO (data.unesco.org, whc.unesco.org) | open licence, but its terms bar automated access, API included (read 26 December 2026): permission or a person |
| NHS England (digital.nhs.uk), IEA (iea.org) | refuse scripts on every page; a person must download |
| FRED, ECB, Ember's web pages, US Fish and Wildlife | often refuse GitHub's machines; test before declaring living |
| SEC EDGAR | wants a company name and an email in the User-Agent: use the team's shared address, never a person's |
