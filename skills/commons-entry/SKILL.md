---
name: commons-entry
description: "Use when adding, improving or publishing an entry at datahub.io/commons: a page for a good dataset or catalogue that someone else maintains (Kaggle or UCI classics, research databases, community and official catalogues), including its screenshot, small hosted copy, chart and licence. Also when a source's terms or size rule out a Core dataset."
---

# Make a DataHub Commons entry

**The Commons is a wiki of good data other people maintain.** We say what it is, what it is good for and how to get it, show a picture of where it lives and, where the licence allows, host a small copy with a chart. (Data we clean, keep current and answer for is Core: the `publish-core` skill.)

An entry needs data that is free to get and has substance. No sales pages; write in our words, not the publisher's.

Entries live as folders in one repo, and `./publish.sh` links a folder to its page. You need write access to `github.com/datasets`, and `gh` and `dh` signed in.

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/datasets/commons-datasets && cd commons-datasets
git sparse-checkout add sms-spam-collection <name> && mkdir <name>      # sms-spam-collection is the model to follow
```

(The repo is large; this fetches only what you need.)

`<name>` is the dataset's own name (`openngc`, `palmer-penguins`); if it has only a file name, what people would search for (`common-passwords`). Stop if the folder or `https://datahub.io/commons/<name>` exists: improve that entry instead.

## 1. Read the terms, then decide what to host

Follow step 1 of the `archive` skill. Then:

| Licence and size | Host |
|---|---|
| Open licence stated by the source, up to about 10 MB | a tidy copy of the whole dataset |
| No formal licence, but the publisher says in writing, in public, that the data may be reused (its terms page, a maintainer's post) | the same. `licenses`: a short name such as "Reuse allowed by its makers" and the link; quote the sentence under Getting the data |
| Open for one part, not another (labels open, photos not) | only the open part. `licenses`: that part's licence, with a `title` that says what it covers; one bold line in the README about the rest |
| Full data behind a request form or sign-up, summaries open | the summaries, if the licence covers them; say which page or form names the licence, and how a reader gets the rest. Never fill in the form |
| Open licence, larger | a useful extract or headline table under 5 MB, with links to the full files |
| Not open, or none stated | nothing: screenshot and links only, `licenses` says what you found ("No licence stated" with the page), and no chart |

**Open licence, but the terms bar scripts?** Host nothing a script would have to fetch: links and a screenshot, or a copy a person downloaded.

**People in the data?** Names, phone numbers, messages, addresses, health or credit records: host counts or summaries, not the raw rows, even under an open licence. The repo is public, so keep the raw file out of `archive/` too: the build fetches it from the source, and the checker gets the link.

**Offensive text in the data?** The same: counts or summaries, a link to the full file, a plain warning under Caveats, and a screenshot of a page that doesn't show it. That holds even when only some rows are offensive.

**A licence on the collection, not on the file?** A repository's licence may not cover data someone else made. Record the repository's licence, and say under Getting the data who made the file and what terms they gave, if any.

**Where this and `archive`, `structure`, `init` or `dataset-page` differ, this wins for a Commons entry:** no raw copy in the repo (keep it outside until the check in section 5 has passed: the checker needs it), no `build.ts`, the title and README below.

Hosted files follow the `structure` skill: tidy CSV, typed schema, and a build script at `scripts/build.mjs`, which reads the raw files from a folder outside the repo (`--raw <dir>`) or fetches them, and stops when a number is far out of range (all values divided by 100 must not pass). If it needs a package, `package.json` and `package-lock.json` go in `scripts/` too, or the page lists them as data, and `node_modules/` in the entry's `.gitignore`. (`.datahubignore` does nothing here.) Codes put into words. Host the small table the chart draws as its own file, unless the whole dataset is that table.

## 2. Take the screenshot

Our own picture of the page where the data lives (the download or data page, not the marketing home page), saved as `screenshot.png`:

```sh
npx -y playwright@1 screenshot --channel=chrome --user-agent="DataHub (datahub.io)" --viewport-size=1280,800 --wait-for-timeout=4000 "<page URL>" <name>/screenshot.png
```

Open it and look. It must show the data or its chart, not a menu (for photos or art that belong to other people, the source's explorer or statistics page): if the first 800 pixels don't, take it taller and crop lower (`--cropOffset <pixels from the top> <from the left>`). A cookie banner over it: don't click Accept. Use a page without one, or crop the banner off: take the picture taller (`--viewport-size=1280,1100`), then keep the top 800 pixels with `sips -c 800 1280 --cropOffset 1 0 <name>/screenshot.png` (Mac; a second number above 0 leaves a black line down the right edge) or `convert <name>/screenshot.png -crop 1280x800+0+0 <name>/screenshot.png`. A blank page, a bot check or a login: use another page of the source, such as its documentation or repository. Never work round a block.

## 3. Write `datapackage.json`

Look at `sms-spam-collection/datapackage.json` in the repo and follow its shape:

- `title`: the dataset's own name, then what it is. "OpenNGC: 13,400 objects in the night sky, most of them galaxies". Under 90 characters.
- `description`: two or three sentences, up to 300 characters: what makes it interesting, with a number, then what it is. If we host only counts or an extract, end with that, because the page has a large Download button: "Counts are here; the full list is at SecLists."
- `homepage`, `image` (`"screenshot.png"`), `licenses`, `sources` (who makes it, linked), `keywords` (five or more, ending with "commons").
- `commons`: `type` (`dataset` or `catalogue`), `access` (`["download"]`, `"api"`, `"web"`), `status` (`"curated"`), `core` (`null`, or our Core dataset on the same thing), `checked` (today), `screenshot`, and for hosted data `cached: { "date", "source", "path" }` (with several files, `path` is the one the chart draws).
- `resources`: the hosted files, nothing else; the source's own files are linked in the README. With nothing hosted, the source's real files; one labelled access page only when there is no single file.
- `views`: one chart for hosted data.

## 4. Write `README.md`

No title line, no "this is a Commons entry". In this order:

1. An opening paragraph: what it is, with a number and a date, and why anyone cares.
2. `![<what the picture shows>](screenshot.png)` and a caption: `*Screenshot of [site](link), taken 26 Dec 2026.*`
3. `## What it's good for`: two concrete questions it can answer.
4. `## Getting the data`: what is hosted here (linked), what is at the source (linked, with sizes and format), a newer or better version if there is one (named and linked), the licence with its link, and who to credit.
5. `## Caveats`: for hosted data first "Our copy is a snapshot taken on <date>. We don't maintain it: go to the source for updates." Then what a user would trip over: duplicates, gaps, codes, changes you made.

The rules for wording, testing claims and charts are the `dataset-page` skill's, sections 2 to 5. Run its two scripts on the folder and open every picture (an entry that only links out has no chart, so the preview has nothing to draw):

```sh
node <dataset-page skill>/scripts/check-page.mjs <name> --links
node <dataset-page skill>/scripts/look.mjs preview <name>
node <validate skill>/scripts/validate-datapackage.mjs <name>
```

## 5. The independent check

Someone who did not make the entry checks it before it goes public, with the brief in the `publish-core` skill (`../publish-core/references/independent-check.md` from this folder). Add to it: is the screenshot of the right page and readable, do the download links open, and does any hosted file hold personal data? For an entry that only links, the checker recomputes the numbers from the source and skips the parts about CSVs, charts and refresh. The repo is public, so don't add a `FACTS.md`: put the result (who checked, what they found, what you changed) in the commit message.

## 6. Publish and look

```sh
git add <name> && git status --short        # only your folder
git commit -m "Add <name>" && git pull --rebase && git push
./publish.sh --dry-run <name>                # refuses if the page already exists
./publish.sh <name>                          # the page can be a 404 for a minute after this
node <dataset-page skill>/scripts/look.mjs live commons/<name>
```

Open every live picture. Later changes need only a push, no `publish.sh`; have the new and changed parts checked first, as in section 5. Then report: the live link, what is hosted and under which licence, what the checker found, and what you did not check. If your team keeps a list of what is published, add the row. If the entry answers a request in [datasets/commons issues](https://github.com/datasets/commons/issues), comment there with the live link and close it, if you may; otherwise say which.
