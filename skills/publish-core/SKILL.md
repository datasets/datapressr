---
name: publish-core
description: "Use when taking a source all the way to a live DataHub Core page (datahub.io/core/<name>), when a built dataset is ready to go to Core, when deciding whether something belongs in Core or Commons, or when setting up or repairing a dataset's scheduled refresh job, data gate or dataset-check workflow. Core is published through a GitHub repo under github.com/datasets, not by uploading."
---

# Publish a dataset to DataHub Core

You need write access to [github.com/datasets](https://github.com/datasets), and `gh` and `dh` signed in. Check first:

```sh
gh api user/memberships/orgs/datasets -q .state     # active
command -v dh; ls ~/.config/datahub/credentials "$HOME/Library/Application Support/datahub/credentials" 2>/dev/null   # one of the two is enough
```

If one is missing, build everything up to step 6, then tell the person what is missing. (The `push` skill says how to install `dh`; a person has to run `dh login`.) **Where the general skills (`init`, `structure`) and the `AGENTS.md` they copy in say something else, this wins for Core:** the build is `scripts/build.mjs`, not `build.ts`; `config.json` replaces `.datahubignore`; `status` is `monitored` for living data; the check is recorded in `FACTS.md`, not in the README, and it also counts as `structure`'s review.

In the commands below, `$S` is the folder that holds this skill. Keep scratch files in a folder of your own, not in a shared temporary folder: another agent may use the same file names.

## Core or Commons?

**Core is data we clean, host, keep current and answer for**, from an official or original source. If someone else already keeps a good, usable copy up to date, or the terms or the size (over about 100 MB) rule out our own, make a Commons entry instead: the `commons-entry` skill.

## The steps

Do them in order. Each has a check that must pass before the next.

1. **One test, then the name.** Open the source's terms and `robots.txt`, then its page and file, once each, as `DataHub (datahub.io)`. A 403, a bot check, or terms that bar scripts: look it up under "Sources we know" in [references/refresh.md](references/refresh.md), then go to the `archive` skill's first step before doing anything else. Then pick the name and see that it is free. Short, plain, what people search: `us-dams`, `norway-oil-fund`. Not the agency or the table number. `curl -s -o /dev/null -w '%{http_code}' https://datahub.io/core/<name>` must say 404: linking to a name in use overwrites that dataset. Also search [datahub.io/core](https://datahub.io/core) and `gh repo list datasets -L 1000` for the same data under another name; if it is there, improve that one. If the Commons (`gh api repos/datasets/commons-datasets/contents -q '.[].name'`) has an entry for it, go on, then link that entry to the Core page.

2. **Terms, then the raw file:** the `archive` skill. Its first step decides whether you may go on. Then read what the table counts. If it is narrower than what people will look for ("cheese" that is only cows' milk cheese), see whether the producer has a fuller table; if you keep the narrow one, put the limit in the title and say what the fuller one would change.

3. **Build:** make the folder by hand (`init` is for other datasets) and follow the `structure` skill's advice on cleaning and typing the data. Put the build in `scripts/build.mjs` (where that skill says `build.ts`; the refresh job runs this name), which takes the archived file to `data/*.csv`. Run it twice: the second run must change nothing (`git status` or `diff -r`). Keep each file in `data/` under about 10 MB (`archive/` may hold up to 50 MB): split a bigger one where a reader would (by period, by region), and put a small summary file first in `resources`, since the page lists files in that order. Leave out columns no reader would want. No file's `name` in `resources` may be the dataset's own name.

4. **Upkeep:** living (`status: "monitored"`) or frozen (`"structured"` or `"enriched"`), and the refresh job: [references/refresh.md](references/refresh.md). Then copy in what every Core repo carries:

   ```sh
   mkdir -p .github/workflows && cp "$S"/template/config.json . && cp "$S"/template/workflows/*.yml .github/workflows/
   ```

   For a frozen dataset delete `update.yml` and `keepalive.yml`. DataHub publishes every file in the repo except those listed in `config.json` under `contentExclude`; add any other working file you have. That hides a file from the page, not from GitHub: drafts of posts, private notes and promotion plans never go in the repo. (`.datahubignore` does nothing here; delete it, and any `AGENTS.md` that `init` copied in, whose rules are for other datasets.)

5. **The page:** the `dataset-page` skill, all of it: finding, words, charts, both of its scripts, and looking at the pictures.

6. **Check the package:**

   ```sh
   node "$S"/scripts/dataset-check.mjs . --new --prepublish
   ```

   No errors, and every warning fixed or explained in your report. The folder must have the dataset's name.

7. **The independent check:** [references/independent-check.md](references/independent-check.md). Someone who did not build it, before it goes public. Fix what they find; go on only from a PASS or with every must-fix fixed and rechecked.

8. **Publish.** This makes the repo and the page public:

   ```sh
   git init -b main && git add -A && git status --short   # read the list: no secrets, no scratch files
   git commit -m "<Title>"
   gh repo create datasets/<name> --public --source . --push --description "<Title>"
   dh publish --github datasets/<name> -p core -n <name>
   ```

   From now on every push to `main` updates the page, title and description included. If `gh repo create` says the repo exists, stop and look at what is in it.

9. **Look at the live page:** the `dataset-page` skill's `look.mjs live core/<name>`; open every picture (it can take three minutes). If the check on GitHub is red with a download error, run it again: `gh run rerun <id>`. Then:

   ```sh
   node "$S"/scripts/dataset-check.mjs . --live
   gh run list -R datasets/<name> -L 5        # dataset-check is green
   ```

   For a living dataset run the refresh once on GitHub ([refresh.md](references/refresh.md), "Run it once on GitHub"). If the page is still a 404 or old after ten minutes, push an empty commit once (`git commit --allow-empty`); if that doesn't help, report it.

10. **Hand over.** Tell the person: the live link, the finding, the terms and any restriction in them, living or frozen and why, what the checker found, and anything you did not check. If your team keeps a list of what is published, add the row now. If the dataset answers a request in [datasets/commons issues](https://github.com/datasets/commons/issues), comment there with the live link and close it, if you may; otherwise say which one.

## If you are about to skip something

| Thought | What happened when others did |
|---|---|
| "The checks pass, so it's done" | Two pages went live with an empty second chart. Every check had passed |
| "I built it carefully, so I can check it myself" | In December the builders' own checks missed about 20 false claims that a fresh reader caught |
| "The refresh job is simple, no need to run it" | 17 jobs had never run; two failed the first time |
| "The licence is probably fine" | A page showed CC BY for data its author had never licensed |
| "I'll fix the description after it's live" | It was the most common fault on live pages, and most stayed until someone else fixed them |

## Repairing a live Core dataset

Clone `datasets/<name>`, change it there and push to `main`; never upload to Core with `dh publish .`, because the next push overwrites it. Steps 5 to 7 and 9 apply to whatever you changed. If you can't push, open a pull request.
