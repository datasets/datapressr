# Chart colour: the DataHub house style

One family, two modes. Dataset pages are neutral black; blog and story charts add a blue focus accent. Everything else, in both, is grey. Decided 2026-12-04 from what the live charts already do (evidence at the foot); the `C` constants in [`make-charts-template.mjs`](make-charts-template.mjs) hold these values and DataPressr's `story-formats` tests hold them to the contrast and colour-vision checks.

## The family (every chart, both modes)

- **Ink `#111827`** is titles, the zero rule, the single series on a dataset page and the baseline in a comparison. Not a highlight.
- **Grey is everything that is not the point.** Context marks `#8b929d` (3.1:1, marks only, never text); a grey series you still name `#6b7280`; faint unnamed background `#b6bcc6` (below 3:1, so declare it: `ariaLabel "faint context"`); subtitle and label text `#4b5563`; ticks and source `#6b7280`; grid and footer rule `#e5e7eb`; white background.
- **Annotations are grey and dashed.** Event or threshold rules `#8b929d`, `strokeDasharray "4,4"`; their labels in text grey. A dash means something (a threshold, a projection, a peak), never decoration. An annotation takes a colour only when it carries the chart's meaning (a red line for a breached limit), and that colour then means the same thing in every chart of the piece.
- **At most two hues per chart besides ink and grey**, and one entity keeps one colour across a whole story. `story-check` warns above two (`chart-accents`).
- **Contrast is not optional.** Marks the reader must see are at least 3:1 on white, text at least 4.5:1 (`chart-mark-contrast`, `chart-contrast`). Every colour here passes; `#9ca3af` (2.5:1) does not, so it is not in the family.

## Dataset pages: neutral black (DataHub `views`, Plot renderer)

A dataset page already has a stats strip, orange chrome and, where several series are plotted, the renderer's own legend colours. The chart stays quiet: a black line reads as "the data", and looks the same on every dataset. Reference: [nuclear-warheads](https://datahub.io/core/nuclear-warheads).

- **One series:** `"stroke": "#111827"` on the line; optional wash `areaY` with `"fill": "#111827", "fillOpacity": 0.06, "tip": false`; bars `"fill": "#111827"`.
- **Two series:** the headline one in ink, the other in `#8b929d`, each named with a `text` mark at its end (`staticData`), because views cannot direct-label on their own.
- **Three or more series of equal weight** (countries, sectors): leave `stroke` unset and let the renderer's palette and legend do the work. Say so in the view description. This is the declared exception, not a licence for colour elsewhere.
- **Annotations:** `ruleX`/`ruleY` with `"stroke": "#8b929d", "strokeDasharray": "4,4", "tip": false`; a `text` mark with `"fontSize": 11, "textAnchor": "start", "dx": 6` naming the thing and its value ("1986 peak: about 70,000"). Do not set a text fill: the renderer ignores it and paints `#555` (7.5:1), which is fine.
- **What the renderer drops:** `strokeWidth`, `fontWeight`, `rotate` and `fill` on text. Do not write them; the chart will not show them. Lines are 1.5 px, the y-grid is the renderer's `#e5e5e5` solid, axis text `#555`. Keep them.
- **Not here:** blue, red or the renderer's `#1D6996` for a single series. A hue on a dataset page says "look at this one" when there is nothing to compare it with.

## Blog and story charts: ink plus a blue focus (Plot to static SVG)

A story chart has a protagonist, and the reader should see which line it is before reading a word. The accent does that; black is ink, never the main line on the blog.

- **Focus series: blue `C.accent` `#1d4ed8`** (6.7:1; also its own text shade). One per story, the same entity every chart. In a single-series chart the one series is the focus, so it is blue.
- **A neutral second side: orange `C.accent2` `#ec6a0c`** (3.2:1; text `#c2410c`). Only for a two-way comparison named in the chart plan (heat against cold), and only because it sits 2.1:1 from blue in lightness, so the pair still separates in greyscale and under colour-blindness.
- **Red `C.red` `#c8381f`** (5.2:1; also its text shade) **means cost, loss, shortfall or a breached limit**: the comparatron's cost bar, a threshold rule the series has crossed. It is not a generic highlight and not a neutral second series. Red and blue are 1.3:1 apart, so they merge in greyscale: use red against ink and grey (as the comparatrons do), or beside blue only as an annotation or a directly labelled mark. Never red against green or orange against green.
- **Everything else grey** (`C.context`, `C.contextDark` when named, `C.contextFaint` declared). Remove the accents and every remaining mark should be neutral.
- **Social cards** use the same colours at card sizes (`T.social`).
- **Comparatrons** built from the Factory sketches carry warm neutrals (`#2a2925`, `#6b6760`) with this red. Leave the shipped ones; new builds take the family ink and greys above.

## Which mode

- DataHub dataset page (`datapackage.json` `views`): **black mode**.
- Blog post, data story, single figure, comparatron, social card: **accent mode**.
- The same data on both: the dataset page shows it in black, the story shows it in blue. That difference is the house style, not a drift.

## Evidence (4 Dec 2026)

Eight DataHub blog posts of Nov 2026: junior-dev-hiring, us-house-election-hardship, torremolinos and fifty-years-of-commercial-flight use blue `#1d4ed8` (older charts `#2563eb`) for the focus series and template greys for everything else; heat-deaths adds orange for its heat-versus-cold pair; the three comparatrons (aid vs military, falls vs homicide, interest vs defense) use near-black with red `#c8381f` for the cost side; nuclear-warheads-rising is the outlier at all black. Dataset pages: the 2026 hand-made views each chose a different saturated hue (indigo, teal, rose, amber), the renderer defaults to `#1D6996`, and the 4 Dec nuclear-warheads pilot is black. Rufus (4 Dec): simple black on dataset pages; "we often use blue and red" on the blog. Source files: Factory `publications.csv` post dirs; DataPressr's [2026-12-04 page-style survey](https://github.com/datasets/datapressr/blob/main/docs/drafts/2026-12-04-page-style-survey.md).
