---
date: 2026-12-26
title: Take a source all the way to a live DataHub page
promote: false
---

Three new skills (instructions an AI agent follows) cover the last stretch, from a clean dataset to a live page on DataHub. `publish-core` takes a source to a page on [DataHub Core](https://datahub.io/core), the datasets we clean and look after ourselves, and sets up the job that keeps it up to date if the source is still publishing. `commons-entry` makes a page on the [DataHub Commons](https://datahub.io/commons) for good data that someone else maintains. `dataset-page` covers what a reader sees: the title, the description, the charts and the README. It comes with a checker and a preview that draws each chart as DataHub will, on a desktop and on a phone.

Install them, with the other DataPressr skills they rely on, with `npx skills add datasets/datapressr`. Publishing to Core or the Commons needs write access to [github.com/datasets](https://github.com/datasets). Without it, you can still use `dataset-page` on your own data, and the `push` skill uploads to a DataHub publication of your own. [The guide](https://datapressr.datahub.io/docs/publish-to-datahub) covers what to set up, what to say to your agent and what to look at afterwards.

We tested them on fresh AI agents, each given only the installed skills and one source, and a separate agent checked every page against its source. Many of the early pages needed a fix, and what we learned went back into the skills. Three to look at: [every lunar eclipse from 2000 BCE to 3000 CE](https://datahub.io/core/lunar-eclipses), [baby names in Canada](https://datahub.io/core/baby-names-canada) and [overqualified graduates in Europe](https://datahub.io/core/europe-overqualified-graduates), pictured here.

![One in three working graduates in Spain and Türkiye is overqualified: the first chart on the new page](images/2026-12-26-overqualified-graduates.png)
