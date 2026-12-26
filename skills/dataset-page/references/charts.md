# Charts on a dataset page

Charts are the `views` in `datapackage.json`. DataHub draws them; you never commit a picture. Use `"specType": "plot"` (Observable Plot): it is short, it takes the house style, and DataHub can turn the first one into the page's link preview. Use `"vega-lite"` only for something Plot views cannot do (two-line labels, a line that changes style part-way).

## Pick the chart

1. Write the finding as a sentence. The first chart shows that sentence and nothing else.
2. Choose the form: change over time → line; ranking → horizontal bars, longest first; then and now → bars for now, with a dot at then (below); two or three things compared → lines, one black, the rest grey.
3. If the line is flat or its two ends say it all, a ranking or a comparison is usually the better first chart.
4. The chart covers the period the title talks about. A total is not drawn as if it were one of its parts; an average or total for comparison goes in grey.
5. A second chart earns its place by making a different point. Three is the most.

## A line, ready to adapt

```json
{
  "name": "world-total",
  "title": "The world's nuclear arsenal is down by more than four-fifths since 1986",
  "description": "Estimated nuclear warheads in the world, including retired ones waiting to be taken apart. The total peaked at about 70,000 in 1986, late in the Cold War, and was about 12,000 in 2026. It rose in 2025 for the first time since the peak.",
  "resourceName": "world-total",
  "specType": "plot",
  "spec": {
    "height": 400,
    "x": { "label": null, "tickFormat": "d" },
    "y": { "label": "Warheads", "tickFormat": ",d", "domain": [0, 78000] },
    "marks": [
      { "type": "areaY", "x": "year", "y": "total_inventory", "fill": "#111827", "fillOpacity": 0.06, "tip": false },
      { "type": "line", "x": "year", "y": "total_inventory", "stroke": "#111827" },
      { "type": "text", "x": "year", "y": "value", "text": "label", "dy": -12, "staticData": [{ "year": 1986, "value": 70374, "label": "1986 peak: about 70,000" }] },
      { "type": "text", "x": "year", "y": "value", "text": "label", "dy": -12, "textAnchor": "end", "staticData": [{ "year": 2026, "value": 12187, "label": "2026: 12,000" }] }
    ]
  }
}
```

## A ranking, ready to adapt

```json
{
  "name": "by-country",
  "title": "Russia and the United States hold more than four in five of the warheads kept for use",
  "description": "Nuclear warheads in military stockpiles in 2026, by country. Russia has about 4,400 and the United States 3,700; China, third, has 620, up from 260 ten years earlier.",
  "resourceName": "forces-latest",
  "specType": "plot",
  "spec": {
    "height": 340,
    "marginLeft": 130,
    "x": { "label": "Warheads", "tickFormat": ",d", "domain": [0, 5000] },
    "y": { "label": null, "grid": false },
    "marks": [
      { "type": "barX", "x": "military_stockpile", "y": "country", "fill": "#111827", "sort": "military_stockpile" },
      { "type": "text", "x": "military_stockpile", "y": "country", "text": "military_stockpile", "dx": 6, "textAnchor": "start" }
    ]
  }
}
```

More than about 15 bars: publish a small CSV of the ones worth showing (the top ten, the ones readers know, the average) and draw that. Say in the description which ones are shown.

**Then and now:** add `{ "type": "dot", "x": "stockpile_2016", "y": "country", "fill": "#8b929d", "r": 5 }` to the ranking above, and say in the axis label what each is: "Warheads: bar 2026, dot 2016" (45 characters at most, or a phone cuts it off). A white dot (`#ffffff`) shows best where dots fall inside the bars, a grey one where they fall outside, and in living data, where a dot can move out of its bar and a white one would vanish; if a dot has its own label, put it on the side away from the bar's end. Two overlaid bars read as stacked, so don't use them. If dots land on the value labels, drop the labels or the dots.

**A ranking in a narrow range, or of two groups** (ages 60 to 70, men and women): dots, since bars from 0 hide the difference. A grey line joins each pair, and the axis label is the key.

```json
"x": { "label": "Age, 2024 (men black, women grey)", "tickFormat": "d" },
"y": { "label": null, "grid": false },
"marks": [
  { "type": "ruleY", "y": "country", "x1": "men", "x2": "women", "stroke": "#d1d5db", "tip": false },
  { "type": "dot", "x": "women", "y": "country", "fill": "#8b929d", "r": 5 },
  { "type": "dot", "x": "men", "y": "country", "fill": "#111827", "r": 5, "sort": { "y": "-x" } }
]
```

## Settings that work

| Where | Settings |
|---|---|
| `spec` | `height` (380 to 420 for a line; about 24 per bar plus 60), `marginLeft` (room for long names: about 7.5 per letter; over 25 letters, shorten the name in the chart's own CSV, "DR Congo", or a phone has no room for the bars), `filter`, `dateFields`, `computed` |
| `x`, `y` | `label`, `tickFormat`, `type` (`"log"`), `domain`; `y.grid: false` for horizontal bars |
| marks | `line` `areaY` `barX` `barY` `dot` `ruleX` `ruleY` `rectY` `band` `text`, with `x` `y` `x1` `x2` `y1` `y2` `r` `stroke` `fill` `fillOpacity` `strokeDasharray` `sort` `filter` `tip` `staticData` |
| `text` marks | `x` `y` `text` `fontSize` `textAnchor` `dx` `dy` `stroke` (the label's colour) |

- **`filter`** is `{ "field": "sex", "eq": "male" }`, or `gte`, `lte` or `"notNull": true` in place of `eq`; a list of them means all must hold. Any other form is ignored, and every row is drawn.
- **Same group, same colour** in every chart on the page.
- **When the data is about colour** (paints, flags), draw it in its own colours: `"fill"` takes the name of a column of `#rrggbb` codes.
- **Dates** (`YYYY-MM-DD`): list the column in `dateFields`, or the axis treats each date as a word. In `staticData` such dates are read as dates already.
- **Dates before year 1**, or in another calendar: the `date` type can't hold them. Use a text date, a whole-number `year` for the axis, and say under Data how BCE years are counted.
- **Dots at the edge** of any chart are cut in half: give `domain` a little more than the data needs. On a time line, a grey `staticData` baseline a little wider than the data makes room.
- **Years** as numbers need `"tickFormat": "d"`, or 1980 reads 1,980.
- **A narrow range** (0 to 5) needs `"tickFormat": ".1f"`: with `"d"` the axis reads 3, 3, 4, 4.
- **Big numbers:** `"~s"` gives 5M and 10k. For billions of dollars, add a column in the unit you want to show and say so in the label.
- **`sort` on bars:** `"sort": "field"` puts the largest first. With no `sort`, names come out in alphabetical order. For ordered categories (age groups) give `domain` instead.
- **Two lines:** the subject in `#111827`, the other in `#8b929d`, each with a `text` label at its end, set where nothing crosses it (usually above the top line and below the bottom one; the phone picture shows whether it works). A total or average among ranked bars (EU, world) goes in grey, with a `filter` on two bar marks. **More than five lines:** draw all in `#b6bcc6` with `filter`, then the one or two that matter on top in black with their names. Long data: `"stroke": "country"` splits the lines and gives a coloured legend; for black and grey use one `line` mark per country with a `filter`.
- **Values on bars** come from the CSV, not from `staticData`: `"text": "military_stockpile"` as in the ranking above, so a refresh updates bar and label together. If the raw value is too exact to print, have the build write a rounded column and use that. To label only some bars, or one point of a line, have the build write those rows into the chart's `staticData` in `datapackage.json`: `filter` does nothing on text. Keep hand-written `staticData` for one or two notes.
- **Annotations:** a dashed grey `ruleX` or `ruleY` (`"stroke": "#8b929d", "strokeDasharray": "4,4", "tip": false`) and a `text` label. Three at most.

## What goes wrong on DataHub

| You see | Cause | Do this |
|---|---|---|
| Nothing drawn, or two charts and one is blank | a spec that works in newer libraries | simplify until `look.mjs preview` draws it; look at every chart, not only the first |
| Side-by-side bars come out stacked, with wrong lengths | Vega-Lite 5.1 has no `xOffset` or `yOffset` | one bar for now and a mark for then, or two charts |
| A label is cut off at the right edge | there is no right margin setting | `"textAnchor": "end"` with `dy` to lift it above or below the line; for bars, widen `domain` by a fifth (living data: have the build set it) |
| A label sits on the line or on another label | placed by eye | move it with `dx` and `dy`. On a phone the text stays the same size while the chart shrinks: a 20-character label covers about a third of the width. Shorten it, or put it over an empty part of the chart |
| Only one bar is drawn, or bars are missing | names that look like numbers ("4", "5") mixed with words ("12 or more") | write them as words: "4 characters" |
| Every row gets a label | `filter` does nothing on `text` marks | put the few labels in `staticData` |
| Thicker lines, bold or rotated text do not appear | DataHub drops `strokeWidth`, `fontWeight`, `rotate`, `marginRight` and `fill` on text | leave them out |
| A small fall looks like a collapse | the axis of a count does not start at 0 | `domain` from 0; when a line of rates needs a cut axis, say so in the axis label |
| A 98% fall looks the same as a 99% fall | rises and falls drawn as percent change | plot the ratio with `"type": "log"` and label in multiples ("a fiftieth", "4 times") |
| New years are missing after a refresh, or a new record is cut off | `x.domain` or `y.domain` has a fixed end | in a dataset that keeps updating leave `x.domain` out, and leave `y.domain` out or give it a fifth of headroom |
