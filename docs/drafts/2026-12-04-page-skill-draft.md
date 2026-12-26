---
name: page
description: "Use when writing or reviewing what a reader sees on a dataset's DataHub page: title, description, charts (views), README, source and licence lines, and the search snippet. Use before the first publish, because DataHub keeps the first title and description."
---

# Dataset page

**A dataset page is a shop window, not a lab notebook.** A reader decides in five seconds whether this is the data they want and whether it is interesting. The page has to say what is really interesting about the data, up top, in a chart and two sentences. Plumbing (method, caveats, credits, upkeep) sits lower down. Facts about how DataHub builds the page come from `datahub-next` (`plot-view.tsx`, `getJsonLd.ts`, `[post]/layout.tsx`) and the 2026-12-04 page survey; anything marked *(judgement)* is a choice, not evidence.

## Title

- **Write what a person would type into a search box.** "Nuclear Warhead Stockpiles by Country", "Gold Prices", "CBOE Volatility Index". Measure plus place or breakdown; 3 to 8 words. The hand-made pages run mostly 11 to 50 characters (the 83-character S&P title is the outlier); agent-wave titles ran 100 to 144 and read like filenames.
- **No source, licence, method or year span.** Years go in the chart title or description ("since 1945"), never in the page title of living data. This replaces the pilot's "title carries a year span" rule *(judgement: Rufus, 4 Dec, over the 29 Nov pilot)*.
- **It is the `<title>`, `og:title`, `h1` and the JSON-LD `name`.** Get it right first time (see SEO).

## Description

- **Two sentences, about 150 to 250 characters: what it is, then the one striking fact.** "How many nuclear warheads each country has held every year since 1945. The world's arsenal peaked at about 70,000 in 1986; stockpiles are rising again."
- **No caveats, credits, update schedule or series codes.** Those belong in the README and `sources`. Hand-made descriptions are 99 to 379 characters; agent-wave ones ran 500 to 1,270.
- **Round numbers as a person says them** (70,000 not 70,374; exact values stay in the data and README).
- **Method detail stays out, of the description and of the README's opening lines.** Source table and line numbers, release dates and coverage edge cases ("Table 2.4.5U ... lines 1, 209, 210 and 226", "Release of 25 November 2026") go in the README's method section *(Rufus, 5 Dec, on us-gambling-spending; story `writing.md` rule 17)*.

## Charts (views)

- **A chart comes first, and it answers the title.** Views render under the stats strip, above the files and far above the README, so the first view is the first real content a reader sees. One to three views: the headline series, then one breakdown (sorted bars by country, a comparison).
- **The look is clean and black: the black mode of the chart house style** ([skills/story/references/chart-style.md](../../skills/story/references/chart-style.md), decided 4 Dec; blog charts take the blue-accent mode). One series in ink `#111827` (line, bars; optional wash `fillOpacity 0.06`); a second series in context grey `#8b929d`, named with a `text` mark; three or more equal series leave `stroke` unset and keep the renderer's palette and legend. Evidence the decision weighed: the renderer's defaults are a muted Datawrapper-style palette (`#1D6996` blue first, then `#0F8554`, `#E17C05`, `#CC503E`), a light solid y-grid `#e5e5e5`, `#555` axis text, 13px inherited font, no frame, no chart title inside the SVG; the 2026 hand-made views each picked one saturated hue (indigo, teal, rose, amber), with grey annotations in gold, oil, gas and co2-fossil and coloured thresholds (amber, red, green) in vix and co2-ppm; the only near-black series before the pilot was the CAPE line (`#374151`). Black was chosen over the renderer's `#1D6996` because a dataset page already carries the stats strip, orange chrome and legend colours, and a hue on a single series says "look at this one" with nothing to compare it to *(judgement: Rufus's preference, 4 Dec, over the 29 Nov `#1D6996` option)*.
- **Annotation pattern (gold's, the cleanest):** events are a dashed grey `ruleX` (`stroke #8b929d`, which passes 3:1 where gold's `#9ca3af` does not; `strokeDasharray "4,4"`, `tip false`) with an 11px label at the top starting just right of the line (`textAnchor start`, `dx 6`); thresholds (vix, co2-ppm, CAPE) are a dashed `ruleY` with the label sitting just above it at the left. Oil and gas use lighter solid rules with rotated labels, and the rotation is lost. Label text names the thing and the value: "End of gold standard (1971)", "1986 peak: about 70,000". Budget: one to three; one is the key point. Oil's six labels are the crowded end.
- **What the renderer honours**: `height`, `marginLeft`, `x`/`y` `label`, `tickFormat`, `type` (log), `domain`, `y.grid`, `color.legend/range`, `dateFields`, `computed`, `filter`; marks `line dot barX barY areaY rectY ruleX ruleY band text` with `stroke fill r opacity fillOpacity strokeDasharray sort tip staticData`, and `fontSize textAnchor dx dy` on text. **It ignores `strokeWidth`, `fontWeight`, `rotate`, and `fill` on text**: a label's colour is `#555` unless you set `stroke` on the text mark, and its size 11 unless you set `fontSize`. Several hand-made specs set the dropped keys and silently lost them.
- **Spec defaults that work**: height 380 to 420 for the hero line (hand-made range), 300 to 340 for a bar list; `y.label` with the unit; integer years need `x.tickFormat "d"`; `y.tickFormat ",d"`; tooltips are on for every non-text mark by default, so set `tip: false` on rules and areas; fixed `y.domain` from 0 for counts; log scale when the series spans more than 10x, and say "log scale" in the y label.
- **View title: what plus span, 25 to 60 characters.** "Gold Price History Since 1833", "Nuclear warheads in the world since 1945". Prefer "since YYYY" to "YYYY-YYYY" on living data so it never goes stale.
- **View description is where the interesting bit lives.** Two or three sentences, 200 to 340 characters: what the series is in plain words, then the two to four named events, thresholds or values a reader should see in the picture, with numbers. It is the only prose near the top of the page that we control, and it is the per-view page's meta description (below). "Source: X" is not a description.
- **Charts are drawn in the browser**: the SVG text is not indexed and there is no alt text, so the view title and description are the chart's words.

## README

- **Order: point, data, fine print.** One lede sentence with a number and a date, then `What stands out` (3 to 5 bold-led bullets, round numbers), `Data` (files and columns with units), `Caveats`, `Source and licence` (with a cite-as line), `Upkeep`. This is the gdp/population pilot shape; nuclear-warheads follows it.
- **Length: about 350 to 500 words.** Hand-made median is 350; the agent wave ran 1,100 to 1,400 and nuclear-warheads 930. A table of the latest year earns its place; a second definitions block usually does not.
- **No `# Title` line** (DataHub prints the title; a README h1 gives the page two h1s) and no chart images (the README sits under the data files; views are the pictures).

## Source and licence

- **Fetch from the primary publisher** (FAS, not a republisher). Use a republisher only when the primary cannot be scripted, and say so in the README, not in the title or description.
- **Record what the source grants.** Factual counts are not copyrightable: with no stated terms, dedicate the compilation under PDDL and give the reasoning in the README. Credit the source in `sources` and the README's source line.
- **Keep the `licenses[].title` short** ("Open Data Commons Public Domain Dedication and License 1.0"): it prints in every file's info card and in JSON-LD; the reasoning and the credit do not belong there.

## SEO: what drives what

- **`<title>`, `og:title`, `h1`, `twitter:title`** = the post title DataHub stored at first publish (datapackage `title`, else README frontmatter, else README h1). **`meta description`** = the stored post description; if empty, the live datapackage `description`; if that is empty too, the README's first 200 characters plus "...".
- **First-publish lock.** The site seeds the post title and description only when they are empty (`inngest/functions.ts`), so later edits in `datapackage.json` never reach the header or `<title>` (gdp and finance-vix still show their first versions); JSON-LD and the per-view pages follow the repo. A change after publish needs the DataHub dashboard, so get the title and description right before the first push.
- **JSON-LD `Dataset`** is built live from `datapackage.json`: `name`, `description`, `keywords`, `licenses` (name, path, title), `sources` (as `citation`, URL only), `resources` (as `distribution`), `version`, `created`, `image`. `creator` stays empty: the site reads a non-standard `contributor` key, not Frictionless `contributors`. So set `keywords` (5 or more search phrases); an `image` URL of a chart PNG would fill the JSON-LD image *(judgement: untested)*.
- **Each view has its own page**, `/core/<slug>/v/0`, `/v/1`..., whose `<title>` and meta description are the view's `title` and `description`, read live. Treat it as a second search entry and make the view title a search phrase too *(judgement: the page is indexable but nothing links to it except embeds)*.
- **Canonical and `og:type` are set by the site; `og:image` is one generic publication image for every dataset.** Nothing per dataset fixes that today.

## Commons entries (datahub.io/commons)

A Commons entry describes a dataset someone else maintains ([model](https://github.com/datasets/factory/blob/main/projects/datahub-commons/README.md); source repo [datasets/commons-datasets](https://github.com/datasets/commons-datasets)). Everything above applies, with these differences (Rufus, 5 Dec):

- **The screenshot of the source site is the entry's picture, and every entry has one.** We take it ourselves, store it in the entry folder as `screenshot.png`, and set `"image": "screenshot.png"` in `datapackage.json`. That makes it the social card (`og:image`) and, once datahub-next supports it, the image on the right of the hero. It shows the page where the data lives: the download or data page, not a marketing home page. Don't hot-link images, and no cookie banners: click Reject or Close first. If a site blocks automated browsers, screenshot its data or docs page instead. Never work around a block.
- **Add a chart when the licence lets us cache data** (CC0, CC BY, CC BY-SA, public domain). Cache a small headline series, a few kilobytes such as a world total by year, in the entry folder. Add one view that answers the title, in chart-style black mode, and record `cached: {date, source, path}`. Large caches go on R2, not git. With no licence, or a non-commercial or unknown one, there's no cache and no chart: the screenshot is the picture.
- **Title: the dataset's own name, then what it is**, for example "dblp: the computer science bibliography". This breaks the "no source in the title" rule on purpose: for a Commons entry the source's name is what people search for.
- **Description: two sentences**, what it is, then the striking fact or the scale with a date. No caveats.
- **README: no h1.** No disclaimer or "Commons entry" note: who maintains the data goes in `datapackage.json` (`sources`, `homepage`), and any Commons-wide statement belongs in the site, not in each README (Rufus, 6 Dec). Start with a lede paragraph with a number and a date, the screenshot with a dated caption, then `What it's good for` (two concrete questions), `Getting the data` (links, sizes, licence) and `Caveats`.
- **`datapackage.json`** carries `licenses` (`unknown` when the source states none, with a path to where we looked) and `sources`. Its `resources` point at the source's real files, with a labelled access page only when there is no single file. The `commons` block holds `type`, `access`, `status`, `core`, `cached`, `checked` and `screenshot`.
- **Inclusion rules:** the data is free to get and has substance; the licence is stated or marked unknown; submitters say if they're affiliated; publisher copy is rewritten in our voice; no pricing or marketing links. A submission that fails gets a short stock reply.
- **Publishing:** `./publish.sh <names>` in commons-datasets, then check each live page. Batches built this way have Rufus's standing yes (29 Nov). No cap on entries: DataHub shares one webhook per repo (datahub-next#1023, 6 Dec).

## Pre-publish check

- [ ] Title 3 to 8 words, a search phrase, no source or years; description two sentences with the striking fact and no caveats
- [ ] First view renders on the live page (or a local preview), black series plus grey (chart-style.md black mode), one to three annotations, `y.label` with unit
- [ ] Every view has a title with the span and a 200 to 340 character description carrying the finding, with numbers that match the README
- [ ] README: lede with a number, `What stands out` first, no h1, about 500 words or fewer, caveats and credits last
- [ ] Data from the primary source; licence title short; `sources` and `keywords` set
- [ ] Numbers rounded the way a person says them, the same in description, view descriptions and README

## Site issues to log (datahub-next only)

- Header `title`/`description` and `<title>`/meta are frozen at first publish; they should re-sync from `datapackage.json` the way JSON-LD does.
- `og:image` is the publication's generic image for every dataset; render it from the first view.
- JSON-LD: `url` ends in `//`, `distribution.contentUrl` is relative, `creator` reads `contributor` (should be Frictionless `contributors`) so it is always empty, `citation` drops source titles, and `temporalCoverage`, `spatialCoverage`, `dateModified`, `isAccessibleForFree` are missing.
- Two h1s when the README starts with a heading (finance-vix).
- `plot-view.tsx` drops `strokeWidth`, `fontWeight`, `rotate` and text `fill`; hand-made specs that set them render grey and unrotated.
- README-derived meta description is cut at 200 characters mid-word with "..."; long package descriptions are not capped at all.
- Charts are client-rendered with no alt text or server SVG, so nothing in a chart is indexable or accessible; the per-view pages have no image either.
- The cookie banner lands on top of the first chart card at load.
- README images get `rounded-md` (`components/mdx-components-factory.tsx`); Rufus prefers square corners, especially on source screenshots (5 Dec).
- The dataset hero's right column is empty unless there is a premium offer; show the datapackage `image` there (the Commons screenshot) (5 Dec).
- Check: on 5 Dec, current `inngest/functions.ts` applies a title and description stated in `datapackage.json` on each sync, which may have fixed the first-publish lock above. Verify on a live page before relying on it.
