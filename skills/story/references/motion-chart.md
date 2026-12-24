# Motion chart: two measures and time, animated

One tool turns any CSV with two measures and a time column into a moving bubble chart: an MP4 for X and other feeds, a GIF, stills, and a self-contained page with a year slider that can sit inside a DataHub post. It lives in [`../scripts/motion-chart/`](../scripts/motion-chart/). First used in Factory's `releases/still-a-developing-world` (its `motion.json` is the example to copy).

Use it when the movement is the argument: things converge, split, overtake or turn back. If only the start and the end matter, draw those two as a still chart; if one measure matters, draw lines.

## Use it

```bash
cd skills/story/scripts/motion-chart && npm install      # once; also needs ffmpeg
node build.mjs path/to/motion.json --out out/            # MP4, GIF, stills and slider page
node build.mjs path/to/motion.json --out out/ --only stills --stills 1950,1990,2023   # quick look
```

Look at stills from the start, middle and end before making the video. A 74-year video takes about 25 seconds to build.

## The spec

| Field | What it does |
|---|---|
| `slug`, `title`, `subtitle`, `source`, `url` | File names and the words on the picture. `url` is the page the DataHub signature credits. |
| `csv`, `columns` | The file (path from the spec) and its column names: `name`, `group`, `time`, `x`, `y`, `size`, and optionally `id` and `status`. One row per thing and time. |
| `time` | `from` and `to` for the video; `sliderTo` if the page should run further, for example into projections. |
| `x`, `y` | `domain`, `ticks`, `label`; `scale: "log"` for money and other wide ranges; `short` and `tip` (decimals) for the page's pop-up. |
| `groups` | Name and colour of each group. Keep to five, each at least 3:1 on white. |
| `zones` | Optional shaded boxes. The picture counts the share of total `size` in each one, every year: this is what turns moving dots into an argument. Bounds are `[from, to)`; `null` means open. |
| `readout` | Optional, in place of the counts from `zones`, for a story about one place: `{ "item": "Eswatini", "rows": [{ "field": "y", "lines": ["years of life", "expected at birth"], "short": "years of life expectancy" }] }`. Each row can also take `prefix`, `suffix`, `decimals` and `divide` (`"prefix": "$", "divide": 1000, "suffix": "k"` gives $19k). The picture shows that item's own numbers and draws its path; on the page they follow whichever bubble the reader picks. To follow more than one item, add `"with": ["Indonesia"]`: each is drawn on top and leaves a path. A row can then name its own `item`, `name` heads the slider's numbers, and `picked` gives the rows for an item the reader taps. |
| `lines` | Optional dashed levels: `[{ "y": 2.1, "label": "Replacement level" }]`. |
| `labels` | Which things to name, and the side to try first (`left`, `right`, `top`, `bottom`, `center`), or a side by year (`{ "1950": "left", "1960": "right" }`) when a crowd moves around it. Six or seven at most. `phoneText` shortens a name, `phone: false` drops it on phones. |
| `names` | Plainer names for source names. |
| `video` | `secondsPerStep` (0.25), `holdStart`, `holdEnd`, `fps`, `gifWidth`, `gifFps`. |

Rows whose `status` is `projection` (or `projectionValue`) are drawn as outlines, the slider's track is dashed there, and the page says "projection". The video should normally stop at the last real year.

## Put the slider in a DataHub post

DataHub drops scripts from a post's Markdown, but its `Iframe` component shows an HTML file from the post's own folder, and scripts run in there:

```mdx
<Iframe data={{ url: "my-story-slider.html" }} style={{ width: "100%", height: "650px", border: "0" }} />
```

Put the HTML file beside `README.md`, use its relative path, and add an ordinary link to `https://datahub.io/blog/<slug>/_r/-/<file>.html` below it. Keep still charts in the post too: they are what feeds, email and search engines show. `dh publish` uploads HTML and MP4 files with the right type.

The page must keep a fixed height (650 px suits phones and desktops), because the frame doesn't grow with its content.
