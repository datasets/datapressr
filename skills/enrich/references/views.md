# Dataset-page charts — `views` in `datapackage.json`

Packaged with the `enrich` skill so it works from an installed copy. Mirrors the DataPressr `AGENTS.md` → "Adding charts (views)".

Add a `views` array to `datapackage.json` to render charts on the dataset page (DataHub renders these directly; no build step, no committed image):

```json
{
  "views": [
    {
      "name": "gdp-over-time",
      "title": "GDP Over Time",
      "specType": "simple",
      "resources": ["gdp"],
      "spec": {
        "type": "line",
        "group": "year",
        "series": ["gdp_usd"]
      }
    }
  ]
}
```

That is the quickest chart, fine for a first look: it shows raw field names and carries no labels. For a public page use `"specType": "plot"` with a title that states the finding; the `dataset-page` skill has specs to adapt and a script that draws them as DataHub will.

- Supported chart types: `line`, `bar`, `lines-and-points`.
- Only CSV and GeoJSON resources can be visualised.
- `group` is the x-axis field; `series` is the list of y-axis fields, all from the resource(s) named in `resources`.

## Checks

- **The title must match what is plotted.** A view titled "A vs B" that lists only resource A is a broken promise — the oil-prices trial found exactly this. If two resources can't share one simple view, make two views, one per resource.
- Every field in `group` and `series` exists in the resource's schema.
- One to three views; the headline series first.

## Colour: neutral black

Dataset-page charts are the black mode of DataHub's chart house style ([chart-style.md](https://github.com/datasets/datapressr/blob/main/skills/story/references/chart-style.md) in the `story` skill; blog charts are the blue-accent mode). For `specType: plot` views:

- **One series in ink `#111827`**: `"stroke": "#111827"` on the line, bars `"fill": "#111827"`, optional wash `areaY` with `"fill": "#111827", "fillOpacity": 0.06, "tip": false`. No blue, red or renderer default for a single series.
- **Two series**: headline in ink, the other in context grey `#8b929d`, each named with a `text` mark; **three or more**: the main one in ink, the rest in light grey `#b6bcc6`, each named with a `text` mark; if none is the main one, make it a ranking or several charts.
- **Annotations grey and dashed**: `ruleX`/`ruleY` with `"stroke": "#8b929d", "strokeDasharray": "4,4", "tip": false` plus a `text` label (`"fontSize": 11, "textAnchor": "start", "dx": 6`) naming the thing and its value. Leave text fill unset (the renderer paints `#555`).
- **The renderer ignores** `strokeWidth`, `fontWeight`, `rotate` and text `fill`: do not write them. Reference: [nuclear-warheads](https://datahub.io/core/nuclear-warheads).

## Limits

`views` is a DataHub feature. On a host that doesn't render it, the dataset page simply shows no chart — `SUMMARY.md` must stand on its own without them. `plot` views can carry a few labels (`text` marks); for a dataset page follow the `dataset-page` skill's `references/charts.md`. A chart with a full annotation layer is a story's job.
