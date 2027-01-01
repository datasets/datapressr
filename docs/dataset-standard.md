---
title: "The Commons dataset standard (machine-checkable)"
created: 2026-11-22
status: v1
checker: scripts/dataset-check.mjs
---

# The Commons dataset standard

What a well-published dataset in the Commons (`github.com/datasets/<name>`, shown at `datahub.io/core/<name>`) must have. Every rule here is checked by [`scripts/dataset-check.mjs`](../scripts/dataset-check.mjs), so an agent can publish without a human reading the package. Origin: Factory programme LTP, 22 Nov 2026 (injection "encode the standard once"; signed Must rules 1–4 in `datasets/factory` `projects/datahub-programme-ltp/rules-to-sign.md`).

Two levels:

- **New** (`--new`): the gate for every dataset we add from now on. All rules below are errors.
- **Stock** (default): the nightly watch over the existing datasets. Only things that break a reader are errors (page down, broken package, missing files, a living dataset gone stale); the rest of the standard shows as warnings, so the stock can be raised over time without a wall of red.

## Rules

| # | Rule | New | Stock |
|---|---|---|---|
| 1 | `datapackage.json` passes `validate-datapackage.mjs` with no errors (metadata, README MDX; for a new dataset also every CSV value against the schema) | error | error (values not checked nightly: cheap and fast; rule 15 covers the data) |
| 2 | `name` is URL-safe and equals the repo (directory) name; `title` and `description` are set | error | warning |
| 3 | **Licence recorded:** `licenses` names one on the open list below, or records the source's own terms (short name, `path` to them, and the same link under the README's "Source and licence"), which passes with a warning. Terms that forbid republishing or changes (such as `CC-BY-NC-ND-4.0`) fail | error | warning |
| 4 | **Clear primary source:** `sources` has at least one entry with an `http(s)` `path` | error | warning |
| 5 | Every resource has a `schema` with typed fields; identifying columns have a `primaryKey` | error | warning |
| 6 | **Upkeep declared at birth:** `upkeep.mode` is `frozen` (with `upkeep.snapshot`, a date) or `living` (with `upkeep.refresh`, a cadence, and `upkeep.workflow`, a scheduled GitHub Actions file that exists) | error | warning |
| 7 | **Living stays fresh:** for a living dataset, the newest commit touching `data/` is within twice its cadence (weekly: 14 days) or, where the source publishes more slowly than the job runs, within `upkeep.maxLagDays`, its refresh workflow is enabled on GitHub (as is every other workflow in the repo), it has a keepalive workflow (`templates/commons-dataset/.github/workflows/keepalive.yml`: GitHub disables scheduled jobs after 60 days without a commit), and its latest completed refresh run (scheduled, manual or push) succeeded | error | error (declared living); warning (living inferred from a scheduled workflow) |
| 8 | Root `README.md` exists, has no H1, and has a `## What stands out` section (one striking fact, with the number) and a `## Source and licence` section | error | warning (README missing: error) |
| 9 | The README says how the data is kept: it contains "frozen snapshot" or "updated" + the cadence | error | – |
| 10 | Git sync ships only the dataset: if `archive/`, `scripts/`, `AGENTS.md`, `build.*`, `package*.json` or `node_modules/` exist, a root `config.json` lists them in `contentExclude` (DataHub's git sync ignores `.datahubignore`) | error | – |
| 11 | No file in the repo over 50 MB; no resource named the same as the package (DataHub then hides the others); every view names an existing resource | error | warning |
| 12 | A check-on-push workflow (`.github/workflows/dataset-check.yml`) runs this checker on `push` | error | – |
| 13 | **Live page** (`--live`): `datahub.io/core/<name>` returns 200 without "Error parsing MDX" or "Resource not found for view" | error | error |
| 14 | **Name is free** (`--prepublish`): `datahub.io/core/<name>` returns 404 before the first link, so a link never overwrites another dataset | error | – |
| 15 | **The data is there** (`scripts/data-health.mjs`): every data file (each resource path plus everything under `data/`) is present, parses, has rows, is not an error page, has not shrunk below 80% of the previous version (tables under 10 rows exempt; `upkeep.gate.minRatio` overrides) and keeps its header (a header change is allowed when the `datapackage.json` schema changed with it, or `upkeep.gate.allowSchemaChange` is set). Baseline: `HEAD` in a refresh (the gate), last night's and a month ago's report in the nightly | error | error |
| 16 | **No fault of a kind that has reached readers** (`scripts/fault-checks.mjs`; table below) | error or warning, as the table says | warning (a second `datapackage*` file: error) |

**Open licence allowlist:** `CC0-1.0`, `PDDL-1.0`, `CC-BY-4.0`, `CC-BY-3.0`, `CC-BY-3.0-IGO`, `ODC-BY-1.0`, `ODbL-1.0`, `CC-BY-SA-4.0`, `OGL-UK-3.0`, `Unicode-3.0` (Unicode License V3, OSI-approved; Unicode CLDR and UCD data), `US-PD` (works of the US federal government), `other-pd` (public domain, stated by the source). Anything else is recorded as what it is, never as an open licence the source did not grant (owner, 4 Dec 2026: semi-closed sources are fine). Terms that forbid republishing rule the dataset out of Core.

## `upkeep` in `datapackage.json`

```json
"upkeep": { "mode": "frozen", "snapshot": "2026-11-22" }
```

```json
"upkeep": { "mode": "living", "refresh": "weekly", "workflow": ".github/workflows/update.yml" }
```

Cadences: `daily`, `weekly`, `monthly`, `quarterly`, `annual`. When the source updates less often than the job checks it (EIA posts daily oil prices once a week; the IMF commodity file is monthly), add `maxLagDays` (a positive whole number): how many days `data/` may go unchanged before the watch calls it stale (default twice the refresh cadence). Base it on the source's publication cadence plus slack for holidays. Default is frozen (Must rule 4). A living dataset sets `status: "monitored"`.

A living dataset also carries the template's `keepalive.yml`. GitHub disables scheduled workflows in a public repo after 60 days without a commit, which silently stops refresh jobs that commit only when the data changes (35 Commons repos on 28 Nov 2026). Once a month the keepalive re-enables the repo's workflows through the GitHub API with the job's own token, which restarts the clock without commits in the data history; workflows disabled by hand stay disabled. A frozen dataset deletes it. The checker does not count the keepalive as a refresh job.

## The data gate in refresh workflows (rule 15 before commit)

A living dataset's refresh workflow (template: `templates/commons-dataset/.github/workflows/update.yml`) runs the gate between its build step and its commit step, one line:

```yaml
      - uses: datasets/datapressr/.github/actions/data-gate@main
```

It compares the working tree with `HEAD` under rule 15 and fails the job, so nothing is committed, when the new data is missing, empty, an error page, shrunk or reshaped. Where the dataset knows more, it says so in `datapackage.json` `upkeep.gate` and the gate checks it too (the watch as well): `minRows` (absolute floor), `key` (a field or list; rows must not repeat it, and in a refresh no more than `maxKeyLoss` of the previous version's keys, default 5%, may disappear, which catches lost history when new rows keep the count up; set 0 for series whose past must never change), `maxDateLoss` (the share of published dates that may disappear, default 0), `dateField` (its latest value must not go backwards), `minRatio`, `allowSchemaChange`; defaults at the top level, per-resource under `upkeep.gate.resources["<resource name or path>"]`. Example: `"upkeep": {"mode": "living", "refresh": "daily", "workflow": ".github/workflows/update.yml", "gate": {"minRows": 18000, "resources": {"co2-ppm-daily": {"key": "date", "dateField": "date"}}}}`. This replaces the per-repo `scripts/validate.py` copies seven core repos grew after language-codes#18 (datasets/datapressr#18). Then the workflow commits to main: no review branch, no issue for a person to approve (Rufus, 6 Dec 2026: "we do not want to get into an approval mode"). Where the README or a view quotes a headline number the new data moves, the workflow still publishes and opens an issue for an agent to update the number. Inputs: `path`, `min-ratio`, `data-dir` (comma-separated, when data lives outside `data/`). Origin: datasets/language-codes#18 (30 Nov 2026, a Cloudflare page committed as data, workflow green); design in datasets/factory `projects/data-tests/README.md`.

The nightly run applies the same rules to every repo against last night's report and keeps one open issue, "Commons watch", in `datasets/factory` (`scripts/commons-watch.mjs`; the nightly job runs from Factory's `.github/workflows/commons-watch.yml`, because tracking lives in Factory and method here): datasets failing, and issues or PRs with activity in the last 24 hours. An agent's weekly sweep reads it and opens one bead per real fault.

### What the gate also stops

- **Lost dates.** In a table with a date, month or year column, every date already published must still be there (the last one may move on, as a part-finished week does). A steady series may lose none; a list of events may lose one, or 1%. oil-prices lost 1,657 days on 17 September 2026 and passed, because 10% fewer rows was allowed. A dataset that drops old dates on purpose sets `upkeep.gate.maxDateLoss` (1 = any).
- **New broken rows.** The source's footer or an empty line saved as a row, or ten or more values with newly broken accents. Faults the published version already had only warn, so an old mess never stops fresh data.

When it passes, the gate tells git about new data files (`git add --intent-to-add`), because most refresh jobs ask `git diff --quiet` first and git diff does not see a new file (football-datasets had no 2026/27 season).

## Rule 16: faults that have reached readers

Each check was made from a fault found in a live dataset in December 2026 and has a test built from it. "New" says what happens to a dataset being added; old ones get a warning. Evidence for each, and the ideas tried and dropped: Factory `docs/reports/2027-01-01-dataset-checks.md`.

| Check | What it finds | New |
|---|---|---|
| `empty-rows` | Empty rows; the source's time stamp or note as the last row | error |
| `lost-leading-zeros` | 1110 for 01110 in codes of fixed length; codes written 1.0 | error |
| `cut-names` | Company names of one letter ("T-Rex" cut at the hyphen) | error |
| `half-replaced-words` | "falsermal": a replacement of "no" that hit "normal" | error |
| `year-is-another-column` | The year column repeats another column's number | error |
| `repeated-key` | The declared key repeats or is empty | error |
| `impossible-share` | Budget balances beyond 250% of GDP | error |
| `second-datapackage` | A second `datapackage*` file, which can hide the table | error (old datasets too) |
| `licence-entry` | `licences`, or entries without `name` or `path`: the page shows none | error |
| `garbled-text`, `lost-letters`, `footnote-marks` | MÃ¶nchen, B?timent, "Florida[3]". Silent when the README says the source has them | warning |
| `lost-zeros` | Whole numbers that never end in 0 | warning |
| `dates-out-of-order` | A few dates out of place, so the line doubles back | warning |
| `baseline-not-zero` | An anomaly that does not average 0 over its own baseline | warning |
| `not-a-table` | First line is data; ragged rows | warning |
| `no-chart` | No `views` | warning |
| `chart-stops` | This year or last typed in as a chart's end, in a dataset that updates itself | warning |
| `job-gate` | A refresh job that saves without the data gate, or runs it too late | warning |
| `job-save` | A job that misses new files, or has no save step | warning |
| `job-script` | Finds nothing and ends green; poses as a browser; certificate checks off; starts at page 1 with no total to compare | warning |
| `readme-columns`, `readme-row-counts`, `upkeep-text` | The README describes columns, row counts or a review step that do not exist | warning |
| `dead-links` | Nightly only, each dataset once a week. Open the link before editing: some sites refuse scripts | warning |

## Not machine-checked (recorded in the content bead instead)

- **Fact check** (Must rule 2): a second agent recomputes the "What stands out" number from the published CSV before the dataset goes public. The bead records the reviewer, the number and the command.
- Whether the licence is really what the source says. The checker reads our metadata; the wrangler reads the source's terms and quotes them in the bead.

## Running it

```sh
node scripts/dataset-check.mjs <dir> --new                 # gate a new dataset before publishing
node scripts/dataset-check.mjs <dir> --new --prepublish    # plus: the /core name is free
node scripts/dataset-check.mjs <dir> --live                # after linking: the page renders
node scripts/dataset-check.mjs --org datasets --out report --prev-dir reports  # stock: every repo in the org (nightly, run from datasets/factory; baselines from its commons-check branch)
node scripts/data-gate.mjs <dir>                           # the refresh gate: working tree against HEAD (rule 15)
```

`--json` prints machine-readable results. Exit code is 1 if any error. In the stock run, evidence the checker could not fetch (commit history, workflow runs) shows as a "check incomplete" warning, never as a pass, and the report is checkpointed after every repo (`{date, complete, results}`; a partial report is never a baseline).
