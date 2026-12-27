---
name: archive
description: "Use this skill when a captured source has been decided worth pursuing: to read its licence and terms of use, and save its raw form safely before wrangling starts — moving a dataset from stub to status: archived. Downloads/saves the raw source into archive/ with provenance (source URL, retrieval date, license if known), separate from data/ which holds the cleaned output. Precedes structure — use the structure skill next once this is done."
---

# Archive: get the raw bytes safely stored, with provenance

The step between "worth pursuing" and "worth cleaning." Once this is done, the raw source can't disappear out from under the wrangling work — the live URL going away, the file being edited upstream, the page changing — because a snapshot exists.

## Steps

1. **Read the source's terms before fetching anything** beyond the page itself: its licence or terms-of-use page, `robots.txt`, and any note beside the download. Copy the sentence that matters, word for word, with its link and the date. Then:

   | The source says | Do |
   |---|---|
   | A standard open licence (CC BY, CC0, OGL, public domain) | Go ahead. Record it under its SPDX name (public domain has none: `US-PD` for US government work, `other-pd` for the rest) |
   | Its own terms, which allow reuse with credit | Go ahead. Record the terms under their own short name with a link, and the credit line they ask for |
   | Non-commercial, or no licence stated | Go ahead with facts and figures: numbers, names, titles, dates, codes. Leave out prose someone wrote (abstracts, descriptions, reviews), in the archived file too. Record exactly that ("CC-BY-NC-4.0", "No licence stated" with the page where you looked); never upgrade it to an open licence. A licence of our own covers only our arrangement of the data: if you add one, the README says so and gives the source's terms first |
   | No redistribution, no derived versions, or no automated download | Don't fetch it and don't host it. Look for another official source; failing that, a Commons entry that only links (the `commons-entry` skill) |
   | A login, a CAPTCHA, a bot check or a 403 to scripts | Stop. Don't disguise the script or work round it. Look for a documented API or download that the publisher links to from an open page (don't guess addresses on its other hosts; a Google Sheet it links openly may be read at `/export?format=csv&gid=<tab>`). Failing that, ask a person: name the page, the exact files and the folder to put them in (`archive/`), and have them save the terms page too. Record who fetched it as "downloaded by hand" with the date, never a name. Such a dataset is frozen, unless a script can fetch the updates. No person to ask: pick another source |
   | The data is open to scripts but its terms page is not | Go on only if the terms can be read somewhere the publisher itself put them (the API's documentation, the file, a licence field in the metadata). Record them with a link to the blocked page, claim no more than you read, and tell the person that nobody has opened that page |

   **Two questions, and the stricter answer wins: may we reuse it, and may a script fetch it?** An open licence settles the first only. If the terms bar automated access (scripts, API clients, scraping), don't fetch it by script or schedule a job, whatever the licence says: ask a person to download it (then it is frozen), or pick another source. `robots.txt` speaks to crawlers: a `Disallow` on ordinary pages means don't script them, but a data service the publisher documents for programs may be used if the terms don't bar it.

   **Source down?** Don't build a public dataset from Internet Archive copies of a source that will be back: note the date it returns and pick another. Archived copies are for sources that are gone for good, and the README says so.

   Fetch from the original producer. A republisher (Our World in Data, Kaggle, a Wikipedia table) shows what people want; follow its citation back to the source. If only the republisher can be fetched, use it and say so in the README, but not if its copy lacks half the subject or an edition the source has since published.

   Every request says who we are and never names a person: `User-Agent: DataHub (datahub.io)`.

2. **Check scale before downloading anything.** Same rule as `structure`: comfortably fits in memory in a single Node process, well under ~1GB. If the source is bigger, say so now rather than after downloading it — this workflow assumes small data. What counts is the file you need, not the whole source: one file can be read out of a big zip without unpacking the rest (`unzip -p big.zip path/in/zip.json`). Give sizes in MB of a million bytes, whatever the source's page says.

3. **If the dataset directory doesn't exist yet**, make it. For Core or Commons, a plain folder (skip `init`, and wherever this skill says `fetch.ts` or `build.ts` it is `scripts/build.mjs`). Otherwise scaffold it — `/init <name>` (creates `datapackage.json` with `status: "stub"`, `data/`, `AGENTS.md`, `scripts/validate-datapackage.mjs`).

4. **Save the raw file(s) into `archive/`** at the dataset root, sibling to `data/` — not inside it. This is real precedent from [`millennium-macroeconomic-data-uk`](https://github.com/datasets/economic-history/tree/main/millennium-macroeconomic-data-uk), in the sibling `datasets/economic-history` repo, not an invented convention. For a live URL:

   ```ts
   import { writeFile } from "node:fs/promises";

   const res = await fetch(SRC_URL, { headers: { "user-agent": "DataHub (datahub.io)" } });
   if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
   await writeFile("archive/<filename>", Buffer.from(await res.arrayBuffer()));
   ```

   **Is it all there?** Compare the size with the one the source gives (its page, the `content-length`, GitHub's file listing), and look at the last rows. A download cut off by a timeout still opens as a CSV.

   **Read what the producer says about the data before building:** the readme, the notes, and the open issues if it is on GitHub. Swapped columns, known errors and "not updated since" are usually written there.

   **People's details stay out.** The repo is public and git keeps every version. If the raw file holds private people's names, emails, phone numbers or home addresses (contacts in comments, submitters, owners), have the script strip them in memory and save only the stripped file, and say so in the README. Names that are the subject of the data (authors, office holders) stay. Private people also turn up in other columns (the "maker" of a home-built aircraft is whoever built it): read the values that occur only once or twice, publish a name only when ten or more rows share it, and blank the rest. A company word is no proof: people put their own name before "LLC". Where the column is a private person by definition (that builder), leave it empty. Look for `@` in the file before the first commit.

   Saved web pages can carry the publisher's own API keys: search them for `key`, `token` and `pk.` and blank any out before committing.

   Keep in `archive/` only what the build reads, plus the terms page. A web page saved whole can be megabytes: keep the table you need from it.

   For a file the user already has locally, just copy it in.

   For a **paginated API** or anything needing more than one request, use a separate `fetch.ts` that saves each raw response and writes a hashed `archive/manifest.json` — see `structure` → "JSON / REST API sources".

5. **Record provenance right away** — this is the step most likely to get skipped and regretted later (see the rigor pass in [`docs/plans/skills-vision.md`](https://github.com/datasets/datapressr/blob/main/docs/plans/skills-vision.md): shipping a dataset with no recorded source/license is a real liability, not a nice-to-have). At minimum, a comment at the top of wherever `build.ts` will live:

   ```ts
   // Source: <url>
   // Retrieved: <YYYY-MM-DD>
   // Terms: "<the sentence, word for word>" <link to the terms page> (or: none stated; looked at <pages>)
   ```

   This becomes `datapackage.json`'s `sources`/`licenses` fields in the `structure` step — capturing it now means not having to go back and re-find the source page later.

6. **Set `"status": "archived"`** in `datapackage.json`.

7. **Hand off to `structure`** (the `structure` skill) to turn the raw snapshot into a clean, typed dataset. Don't do both in one undifferentiated pass if the source is at all messy — archiving first means there's always a stable raw copy to re-run the build script against, even if the live source later changes or disappears.

## What this doesn't cover

Re-fetching a source that updates on a schedule is the refresh job, covered in the `publish-core` skill. This skill is a one-time snapshot.
