# DataHub dataset pages: evidence for a house style

Facts only. Gathered 2026-12-04 from github.com/datasets/* (datapackage.json, README.md, commit history via `gh api`), live pages via headless Chromium, and ~/src/datopian/datahub-next (read only). Raw files: `raw/<repo>/{datapackage.json,README.md,commits.json}` in this directory. 90 repos in the datasets org have `specType` in datapackage.json (list in `repos.txt`).

## 1. Who made what (from `git log` on datapackage.json)

- **Hand-made charts (DataHub team, Mar-Apr 2026)**: commits by `mayor` titled "feat(chart): add ... Observable Plot ..." on 2026-03-20 (finance-vix, co2-ppm, gold-prices, eu-emissions-trading-system, co2-fossil-by-nation), later fixes 2026-04-02/08 (gold log scale, vix dateFields, s-and-p-500 real-vs-nominal). Metadata and README clean-ups by Ola Rubaj (May 2026: "Improve metadata: add descriptions..."). oil-prices and natural-gas views came from `mayor` and are now overwritten daily by bots (github-actions[bot] / "Automated commit"; the view is preserved).
- **Legacy `simple` views (2017-2018, mikanebu/anuveyatsu; some re-fixed 2026-03-06 by Luccas Gomes)**: co2-ppm graph/growth-rate, cpi-us, cpi-gb, house-prices-us, global-temp, sea-level-rise, bond-yields, gdp-uk/us, etc. No titles beyond a short phrase, no view descriptions, no styling.
- **Rufus "page pilot" (29 Nov 2026)**: gdp and population ("Page pilot: answer-first README generated from the data, ... search title and description"). Plot (gdp) or vega-lite (population) with takeaway-style view description.
- **Factory agent waves (22, 28, 29 Nov 2026, all authored as Rufus Pollock, 1-4 commits per repo)**: ~45 repos, almost all `vega-lite` (battle-deaths, sea-ice-extent, oecd-*, ghg-emissions-by-country, uk-poverty-hbai, us-*, etc.); a few `simple:line` (atlantic-hurricanes, orbital-launches) or `plot` (us-market-returns by Anuar Ustayev, 30 Nov).
- **nuclear-warheads (4 Dec 2026)**: Rufus Pollock, 2 commits; `plot`, 2 views.

## 2. Hand-made sample (14 datasets)

Title = datapackage title; view = the view's own title; Desc = package description length.

| Dataset | Title (chars) | Desc | Views (specType:mark) | README words / headings | Licence |
|---|---|---|---|---|---|
| finance-vix | VIX - CBOE Volatility Index (27) | 275 | 1 plot: ruleY x2, text x2, line | 407 / Finance VIX, Data, Data quirks, Development, License | ODC-PDDL-1.0 |
| co2-ppm | CO2 PPM - Trends in Atmospheric Carbon Dioxide (46) | 281 | plot (line + 2 ruleY + 2 text) + 2 simple:line | 356 / Data (Description, Citations, Sources), Preparation, License | ODC-PDDL-1.0 |
| gold-prices | Gold Prices (11) | 232 | 1 plot: ruleX, text, line (log y) | 249 / Data, Preparation, Automation, License | ODC-PDDL-1.0 |
| oil-prices | Brent and WTI Spot Prices (25) | 99 | 1 plot: 6 ruleX, 6 rotated text, line | 357 / Data, Preparation, License | ODC-PDDL-1.0 |
| natural-gas | Natural gas prices (18) | 171 | plot (line, ruleX, text) + simple:line | 181 / Data, Preparation, License | ODC-PDDL-1.0 |
| s-and-p-500 | Standard and Poor's (S&P) 500 Index Data including Dividend, Earnings and P/E Ratio (83) | 221 | 2 plot (real vs nominal 2 lines + end labels; CAPE with 2 ruleY) + 1 simple | 669 / Data, Source Data Construction, License, Trademark | ODC-PDDL-1.0 |
| s-and-p-500-companies | S&P 500 Companies (17) | 267 | 1 plot barX | n/a | CC-BY-SA-4.0 |
| s-and-p-500-companies-financials | S&P 500 Company Financials from SEC Filings (43) | 379 | 1 plot dot + ruleY (log x) | n/a | CC-BY-SA-4.0 |
| eu-emissions-trading-system | European Union Emissions Trading System (EU ETS) data from EUTL (63) | 328 | 1 plot line+dot by sector | 312 / Data, Preparation, License | ODC-PDDL-1.0 |
| co2-fossil-by-nation | National CO2 emissions from fossil fuels and cement manufacture (63) | 309 | 1 plot line by country, 2 ruleX + text | 152 / Data, Preparation, Data quirks, Citation, Automation, License | ODC-PDDL-1.0 |
| co2-fossil-global | Global CO2 Emissions from Fossil Fuels since 1750 (49) | 0 | plot (line by fuel) + simple | n/a | ODC-PDDL-1.0 |
| airport-codes | Airport Codes (13) | 171 | 1 plot barX (3 bar types) | 761 / Airport Codes, Data, Known limitations, Data sources, Preparation, License | ODC-PDDL-1.0 |
| gdp (Rufus pilot) | GDP by Country, Region and World, Annual 1960-2025 (current US$) (64) | 270 | 1 plot line by country (top 10) | 473 / What stands out, Data, Caveats, Source and licence, Cite as, Upkeep | CC-BY-4.0 |
| population (Rufus pilot) | Population by Country, Region and World, Annual 1960-2025 (57) | 248 | 1 vega-lite line | 386 / same six headings as gdp | ODC-PDDL-1.0 |

Legacy `simple`-view-only pages (for contrast of "no style"): global-temp (title 30), cpi-us (43; 2 views), cpi-gb, house-prices-us (35), sea-level-rise (51; view has no title), bond-yields-us-10y (59; desc empty). Not individually tabulated.

### Title and description facts
- Titles in sample: 11-83 chars; hand-made ones mostly noun phrases ("Gold Prices", "Airport Codes", "VIX - CBOE Volatility Index"), no year ranges; the two Rufus pilots (gdp, population) have a measure + coverage + years ("..., Annual 1960-2025"). Agent-wave titles 100-144 chars (battle-deaths 102, employment-by-sector 144, world-population-prospects 132, uk-poverty-hbai 118).
- Package descriptions in the hand-made set: 99-379 chars, 1-3 sentences, source-and-coverage form ("Monthly ... from 1833 to present ... sourced from ..."). Agent-wave descriptions: 500-1,270 chars (oecd-ghg-emissions 1,176, uk-poverty-hbai 1,269, ghg-emissions-by-country 1,137). nuclear-warheads: title 37, description 151 (two sentences, ends with a finding).
- Description sources: `description` in datapackage.json; the README intro is separate. Description missing (0 chars) in finance-vix older drafts, co2-fossil-global, bond-yields-*, house-prices-uk, cpi-gb, employment-us.

### Chart facts, hand-made `plot` views (Observable Plot)
| View | Height / marginLeft | Colours (hex) | Stroke | Annotations | View title (chars) / view description (chars) |
|---|---|---|---|---|---|
| finance-vix | 400 / 55 | line #6366f1 (indigo); ruleY #fbbf24 and #f97316 dashed "4,4"; text same colours 11px | 1.5 | 2 threshold rules (20, 30) + 2 labels ("Elevated (>20)", "Fear (>30)") | 29 / 339 |
| co2-ppm keeling-curve | 400 / 60 | line #0369a1; ruleY #16a34a (350) and #dc2626 (400) dashed; text same | 2 | 2 thresholds + labels ("350 ppm (safe limit)") | 59 / 308 |
| gold-prices | 420 / 70 | line #b45309; ruleX #9ca3af dashed; text #6b7280 11px | 1.5 | 1 event rule + label (1971); y log, tick "$,.0f" | 29 / 265 |
| oil-prices | 400 / 60 | line #be123c; 6 ruleX #e5e7eb; text #6b7280 10px rotate -45 | 1.5 | 6 event labels ("Gulf War", "$147 peak", ...) | 40 / ~270 |
| natural-gas | 400 / 60 | line #0d9488; ruleX #e5e7eb; text #6b7280 | 1.5 | event rules + labels | 48 / 302 |
| s-and-p-500 real-vs-nominal | 420 / 70 | lines #1d4ed8 and #dc2626; end text same colours | 1.5 | 2 line labels; y log | 45 / 307 |
| s-and-p-500 cape | 380 / 55 | line #374151; ruleY #f97316 and #9ca3af dashed | 1.5 | 2 thresholds | 45 / 288 |
| s-and-p-500-companies | 380 / 200 | barX #2563eb | n/a | none | 28 / 252 |
| s-and-p-500-companies-financials | 460 / 55 | dot "steelblue"; log x | n/a | ruleY | 29 / 206 |
| eu-ets | 460 / 65 | line+dot coloured by `sector` (Plot colour legend, default DH palette); ruleY #e5e7eb | 2 | none | 38 / 324 |
| co2-fossil-by-nation | 460 / 65 | line coloured by `country`; ruleX #9ca3af dashed x2; text #6b7280 | 2 | 2 event rules + labels | 43 / 255 |
| co2-fossil-global | 420 / 65 | line by `fuel` | 2 | none | 45 / 295 |
| gdp (pilot) | 460 / 65 | line by `country` (palette), legend on | 2 | none | 83 / 229 |
| airport-codes | 340 / 130 | barX #3b82f6 | n/a | none | 22 / 144 |
| nuclear-warheads (4 Dec) | 340 / 56; 300 / 110 | #1D6996 only (area fillOpacity 0.15 + line; bars); y domain fixed [0, 80000] | default | 2 text annotations (peak, latest); bar value labels | 40 and 43 / 90 and 70 |

- Common to all hand-made `plot` specs: `height` 340-460, `marginLeft` 55-200, `x.label` null (years: `tickFormat ".0f"`), `y.grid` true, y label with unit, `dateFields` for date x, `tip: true` on the data line, `tip: false` on rules; annotation text 10-11px; no chart title in the spec (the view title is the DataHub card heading).
- Colours used across the hand-made set: single-series lines each use a different hue (indigo, blue, amber-brown, rose, teal); annotation colours are semantic (amber/orange = caution, red = danger, green = safe) in vix and co2-ppm, grey (#9ca3af, #6b7280, #e5e7eb) in gold, oil, natural gas, co2-fossil. Black/near-black only in CAPE line (#374151). Brand orange of the site (about #f97316 / #fb923c) is not used as a series colour except the #f97316 threshold.
- View descriptions in hand-made views: 206-339 chars, 2-3 sentences, explain what the series is, give 2-4 named events or thresholds, include numbers (e.g. "peak 80", "316 ppm in 1959 to over 420 ppm").
- `simple` views: only `type`, `group`, `series`; titles 0-79 chars; no descriptions.
- No hand-made or agent-made README embeds a chart image (`![` count 0 in all 18 READMEs checked). The README starts either with a badge `<a className="gh-badge">` (legacy), with a one-sentence summary/lede (gdp, population: "World GDP was $118.35 trillion in 2025 ...") or with `## What stands out` (nuclear-warheads, battle-deaths, sea-ice, oecd-*).
- Agent-wave vega-lite specs: `"width": "container"`, `height 340`, `strokeWidth 1.5-1.75`, reference rule `#888` dashed [4,4] (oecd-government-debt layer), colour by nominal field with Vega default palette, view `description` absent in battle-deaths/sea-ice/oecd-government-debt (title only, 100+ chars, includes source in brackets e.g. "(UCDP best estimates)"). population (Rufus pilot) vega-lite: height 340, strokeWidth 2, no colour, has description with finding sentences.

### README structure facts
| Group | Headings (h2 order) | Length |
|---|---|---|
| Legacy/hand-made (finance-vix, gold, oil, natural-gas, co2, eu-ets, airport) | badge, `Data`, (sub: Description/Data quirks/Sources), `Preparation` or `Development`, `Automation`, `License` | 150-760 words (median ~350) |
| Rufus pilot (gdp, population) | lede sentence, `What stands out`, `Data`, `Caveats`, `Source and licence`, `Cite as`, `Upkeep` | 386-473 words |
| nuclear-warheads | `What stands out`, `Data`, `Caveats`, `Source and licence`, `Upkeep` | 934 words |
| Agent wave (battle-deaths, sea-ice, oecd-gov-debt) | long lede paragraph, `What stands out`, `Data`, `Definitions`/`Coverage and caveats`, `Source and licence` | 1,070-1,360 words |

Licences seen: ODC-PDDL-1.0 (older hand-made), CC-BY-4.0, CC-BY-SA-4.0 (S&P companies), US-PD, CC0, OGL-UK-3.0, other-pd (agent wave).

## 3. Agent-made for contrast
battle-deaths (title 102, desc 770, 1 vega-lite stacked bar, README 1,361 words), sea-ice-extent (115 / 615, vega-lite line, 1,331 words), oecd-government-debt (64 / 1,010, vega-lite layer rule+line, 1,073 words), nuclear-warheads (37 / 151, 2 plot, 934 words; hand-edited by Rufus today), plus all rows in the first script run: view-less package `description` lengths 500-1,270 for agent-wave repos vs 99-379 hand-made.

## 4. Screenshots (1440 px wide, full page) in this directory
- `nuclear-warheads.png`, `finance-vix.png`, `co2-ppm.png`, `gold-prices.png`, `oil-prices.png`, `battle-deaths.png`, `gdp.png`
- `blog-china-co2-peak.png` (blog header; also `blog-arctic-sea-ice.png`, `blog-birth-rates.png`)
- Page anatomy (all pages): header (breadcrumb DATAHUB / CORE / SLUG, h1 title in Space Grotesk, description, author chip on newer pages, Download / Explore with AI / API access buttons); stat strip (downloads, last updated, data files, total size, format, licence); "DATA VIEWS" section with chart cards (view title as h3, description under it, Download/Share/Embed buttons); "DATA FILES" (per-resource preview table + schema tab + info card with licence and sources); README block with left contents list ("01 What stands out" ...), right "Collection" card on older pages; dark "API access" footer panel. A cookie banner overlaps the chart card in full-page captures. The page shows the view's title and description above the chart; the chart SVG itself carries axis labels only.
- Fonts on live page: body `ui-sans-serif, system-ui...`; headings Space Grotesk; blog body IBM Plex Sans (computed on blog pages). Chart SVGs (plot-view) use `fontFamily: inherit`, 13px, colour #555.

## 5. DataHub's own guidance and tokens
- datahub.io/docs: reachable (200); `/docs/views` and `/docs/publishing` return 404; no docs page about views/charts found. The only in-repo guidance: `~/src/datopian/datahub-next/docs/DATAPACKAGE.md` ("`views` | object[] | Chart/table views rendered above the data files"; no spec detail). `grep` for views/specType in other docs: none.
- `components/plot-view.tsx` (datahub-next, last commit 2026-11-07) defaults:
  - `DH_COLORS` = #1D6996, #0F8554, #E17C05, #CC503E, #94346E, #6F4070, #994E95 ("Datawrapper-inspired qualitative palette"); `DH_SINGLE` = #1D6996 (single-colour default for lines and bars when no stroke/fill given); `DH_GRID` #e5e5e5 (y grid, solid); `DH_AXIS_TEXT` #555555.
  - Plot options: font inherit, 13px, background transparent, tickSize 3, marginBottom 40, marginLeft default 60, height default 320, x label default null, y label default null; colour legend on when any mark uses a non-hex stroke/fill field (range DH_COLORS, legend moved below chart); year fields format as plain string (no thousands comma); y grid on unless `y.grid === false`.
  - Mark handling: text marks default fill = mark stroke or #555, fontSize 11; rect/`fill` default #f0f0f0 at 0.35; supports `staticData`, `dateFields`, `tip`, `strokeDasharray`, `fillOpacity`, `sort`, `filter`.
  - Export-to-image button: white background, grey branding strip (#f9fafb) with logo and page URL (#6b7280, 11px). Share and Embed buttons per chart.
- `~/src/datasets/design/charts/README.md` (Factory design system, relevant to blog/story SVG charts, not to DataHub `plot` views): framed static SVG, 720 px desktop / 360 mobile, title 21/700, subtitle 15, ticks 13, notes/source 12, accent #2563eb plus greys, series lines 2.5-3px, context 1.5px, no legends, end labels, annotation budget 3, hairline gridlines optional. Foundation docs in `~/src/datasets/design/foundations/{colour,type,layout,tailwind}.md` (not read in detail).
- DataHub blog charts (china-co2-peak, birth-rates, arctic-sea-ice): static SVG images 720 wide (rendered at 667 px), heights 390-640; china-co2-peak-track.svg uses #2563eb accent, #1d4ed8, greys #6b7280/#4b5563/#b6bcc6/#e5e7eb, text #111827, sizes 21/15/12/10, stroke widths 1.5/2/2.5, white 6px halo strokes; birth-rates-speed.svg: #2563eb (10 uses), #9ca3af (29), #111827 title; blog charts have the title and subtitle inside the SVG; blog page: orange mono-caps kicker, Space Grotesk h1 (about 60px), grey lede, author + "4 MIN READ".

## 6. SEO facts (3 live pages plus 1 agent page)

Source: `app/[publication]/[post]/layout.tsx` `generateMetadata`: `title = post.title || post.projectName`; `description = post.description`, falling back to `datapackage.description`, then page metadata description. `lib/extract-post-metadata.ts` sets post title/description in this order: datapackage.json `title`/`description`, README frontmatter, config, then README H1 / first paragraph. `components/layouts/datapackage.tsx`: header `title = post.title || projectName`, description = `post.description`; JSON-LD via `components/layouts/getJsonLd.ts` which reads the datapackage blob. og:image, canonical and og:type are set by the site, not per dataset.

| Page | `<title>` / og:title / h1 | meta description | JSON-LD Dataset `name` / description | Other |
|---|---|---|---|---|
| nuclear-warheads | "Nuclear Warhead Stockpiles by Country" (same in og/twitter/h1) | = datapackage description (151 chars, full) | same as datapackage title and description | h2: DATA VIEWS, DATA FILES, then README h2s, "Access dataset files directly from scripts..." ; h3 = view titles and resource titles |
| finance-vix | "CBOE Volatility Index" / h1 "CBOE Volatility Index" plus a second h1 "Finance VIX" (README h1) | older text, truncated with "..." at ~170 chars ("...conveyed by S...") | name "VIX - CBOE Volatility Index" and the current 275-char description (matches repo datapackage today) | two h1s on page; title and description differ from current datapackage (stored post values are older than repo) |
| gdp | "Country, Regional and World GDP (Gross Domestic Product)" | "Country, regional and world GDP in current US Dollars ($)..." (older text) | name "GDP by Country, Region and World, Annual 1960-2025 (current US$)" (current repo title), version "2026", keywords list | extra h2 "Get it licensed, documented and kept current"; title/description differ from the repo's current datapackage |
| battle-deaths | 102-char title (= datapackage) | first ~300 chars of 770-char description, cut mid-sentence | same as datapackage; 4+ distributions | h3s are the resource titles |

Common to all four:
- `<link rel="canonical" href="https://datahub.io/core/<slug>">` present.
- `og:type` = article; `twitter:card` = summary_large_image; `twitter:creator` = @datopian.
- `og:image` / `twitter:image` = one generic image for every dataset: `https://r2.datahub.io/publication-images/cmk1kxohk0005lgghofnbwr9f.webp`.
- JSON-LD `@type` Dataset (schema.org) with name, description, url (emitted as `https://datahub.io/core/<slug>//`, a double trailing slash), license (CreativeWork with name, url, alternativeHeadline = licence title), citation (sources), distribution (DataDownload per resource with encodingFormat, name, contentUrl relative like `data/vix-monthly.csv`, description), `creator: []` (empty for these pages), keywords when the datapackage has them.
- Meta description is not truncated for nuclear-warheads (151 chars) but is cut with "..." for finance-vix (so the stored `post.description` for that page was a truncated README-derived string); battle-deaths meta shown in the page head is the long description.
- Observed mismatch: for finance-vix and gdp the `<title>`/og/h1/meta description differ from the datapackage.json now in the repo, while JSON-LD matches the repo. Cause not investigated (post.title/description are stored values; JSON-LD reads the blob).
- Chart views are client-rendered Plot SVGs: the page has 31-48 inline svg elements; view title and description are in the HTML as h3 plus paragraph.
