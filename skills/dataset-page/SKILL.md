---
name: dataset-page
description: "Use when writing, fixing or reviewing what a reader sees on a DataHub dataset page (datahub.io/core or /commons): title, description, charts (`views`), README, keywords, source and licence lines. Also when a chart is blank, stacked, mislabelled or cut off on DataHub, or a page is dull, overlong or opens with what the file covers."
---

# Dataset page

**A dataset page is a shop window, not a lab notebook.** In five seconds a reader decides whether this is the data they want and whether it is interesting. So the finding goes first, in the description and the first chart. Method, caveats and credits go in the README, which sits far below them.

In December 2026 reviewers had to fix a third to a half of the pages agents made. Nearly all were one of these: the description opened with what the file covers, the text claimed more than the data holds, or nobody had looked at every chart.

## 1. Find the finding

Before writing, compute the few numbers a person would repeat to a friend: the peak, the fall, the biggest, the overtaking, the share. Pick one. Keep the script that computes them (`scripts/facts.mjs`), so the numbers can be checked and redone.

## 2. Write the words

**Title: 3 to 8 words, what someone would type into a search box.** "Nuclear Warhead Stockpiles by Country". Not the source, the method or, for data that keeps updating, the years.

**Description: two or three sentences, 150 to 300 characters, in this order:**

1. The finding, with a number and a date.
2. What the data is: what is counted, for where, since when, and from whom if the name helps.

> Good: "The world's nuclear arsenal peaked at about 70,000 warheads in 1986 and is down to about 12,000, but the warheads kept for use are rising again. Estimated warheads held by each country every year since 1945, from the Federation of American Scientists."
>
> Fault: "Estimated nuclear warheads held by nine countries from 1945 to 2026, compiled from FAS estimates (Table 2). Frozen snapshot, 820 rows."

**Each chart's title is a claim, and its description says what is drawn, in plain words, with two or three more numbers** (150 to 350 characters). A story's title may raise a question and hold back the answer; a dataset chart's title gives the answer.

**README, in this order:** an opening paragraph with a number and a date (no heading above it, no `# ` title), then `## What stands out` (three to five points, each led by a bold claim), `## Data` (each file and its columns with units), `## Caveats`, `## Source and licence`, `## Upkeep`. As long as it needs to be. When you rewrite the opening, delete the old one.

**Method stays out of the title, description and README opening:** table and line numbers, release dates, row counts, "frozen snapshot", odd edges of coverage. They go under Data or Caveats. Nothing about how we built or reviewed the page goes anywhere on it.

**How to write it:**

- Round as a person would say it: 70,000, "four in five", "about a third". Exact values stay in the data and tables.
- Make a big number mean something with a like-for-like comparison the reader already knows. No hype words.
- Spell out every abbreviation and say in one line what an unfamiliar thing is.
- Set `keywords` to five or more phrases people search for.

## 3. Test every claim against the whole file

The numbers are usually right; the words around them are where pages go wrong. For each sentence in the title, description, chart text, chart labels and README, run a check over the whole series:

| If the text says | Check |
|---|---|
| "since 1950", "every year", "every country" | the first year and any gaps, for each place and each column |
| "first", "highest", "lowest", "never", "record" | every row, not the ones you plotted, and the unfinished year you left out: if it is already higher, it is no record; then add "in this data" if the data starts late |
| "stayed at", "has risen every year", "steadily" | each step between |
| "gives it away", "the reason", "always" | what share of cases it holds for; say that instead ("one spam text in seven") |
| "is", "are", "has" in data that has stopped updating | it may no longer be true: put the date in the claim itself and use the past tense ("In 2014, more than half of the works were by Turner") |
| "now", "latest", "so far", a row count, in data that refreshes itself | the next refresh makes it false: name the year ("in 2025"), and leave row counts out unless the build writes them |
| a rise or fall across a break (new method, borders, currency; Eurostat's `b` flag) | compare only on one side of it, or work the claim out with the jumps at the breaks left out and give both figures; mark the break on the chart with a dashed line |
| "all", "most", "the world" | who is missing; territories, partial years, estimates |
| "fell because" | the source says so, with a link; otherwise say what happened and not why |
| "most since", "a record century" | the same with other cut points: any 100 years in a row, not only 1901 to 2000 |
| a number that appears twice | the same number everywhere on the page |
| shares and counts in different charts | the same rule for what is counted and left out, stated once |
| births, deaths, ages of people | which entries are a century, "active 1789", a couple or a firm, not one life |

## 4. Draw one to three charts

Read [references/charts.md](references/charts.md): two specs to adapt, what DataHub honours, and what goes wrong. In short: main series black `#111827`, everything else grey, no dot on every point, plain words with units on the axes, bars longest first, one to three labels with the key numbers.

## 5. Check, then look

```sh
node <this skill's directory>/scripts/check-page.mjs <dataset dir> --links   # links to the new repo itself fail until it is public
node <this skill's directory>/scripts/look.mjs preview <dataset dir> --out <your scratch folder>
```

Fix every error. Fix every warning too, or be able to say why it is right (a "link not confirmed" for a source page that refuses scripts is fine if a person can open it). Then **open every picture `look.mjs` lists, desktop and phone**, and answer for each chart: Is something drawn? **Cover the description: do the title, axes and labels alone give the right answer?** Can I read every label, and does any touch a line, a bar, another label or the edge? Do the axes say what is counted, in what unit?

After publishing, do the same with `look.mjs live core/<name>` (the page, then each chart at desktop and phone width), and read the README on the live page to the end. **The page is not done until you have looked at the live pictures.** If they show the old version, wait a few minutes and run it again.

Then have someone who did not write the page read it (`publish-core` and `commons-entry` say how).

## Source and licence on the page

- `sources`: the original producer, with a link to the page where the data lives.
- `licenses[].name`: short, the licence the source states, or its own written permission under a short name ("CC-BY-4.0", "OGL-UK-3.0"). The page shows it in a small box. The full wording and the credit line the source asks for go in the README.
- Never show a licence the source did not grant. The `archive` skill says how to read terms and what to record.

## Problems seen on live pages

If you spot a fault these rules miss, add it as an issue at [datasets/datapressr](https://github.com/datasets/datapressr/issues) with the page's link. It becomes a rule here or a check in `check-page.mjs`.
