---
title: Publish a dataset on DataHub
description: How to get from "this data should be on DataHub" to a live, checked page, with an AI agent doing the work.
---

# Publish a dataset on DataHub

You name a source. An AI agent with the DataPressr skills (written instructions it follows) reads the source's terms, builds the data, writes the page, has a second agent check it against the source, and publishes it. The six runs we timed took 21 to 34 minutes, once everything was set up.

## Core or Commons?

| | [Core](https://datahub.io/core) | [Commons](https://datahub.io/commons) |
|---|---|---|
| Use it for | data we clean and host ourselves, and keep up to date while the source does | a good dataset that someone else looks after |
| What is on the page | the whole dataset, charts, and a job that refreshes it if the source is still updated | a description, a screenshot, links, and often a small table and a chart |
| Example | [every RFC since 1969](https://datahub.io/core/rfcs) | [the Global Coal Plant Tracker](https://datahub.io/commons/global-coal-plant-tracker) |

Not sure? Ask the agent. The skill starts with that question.

## Before you start

- **Write access to [github.com/datasets](https://github.com/datasets)**, with the GitHub command line tool signed in (`gh auth status` shows it).
- **The DataHub command line tool, `dh`**, signed in once with `dh login` in a terminal. [How to install it](https://github.com/datasets/datapressr/blob/main/docs/install-dh.md). It is in a private repository for now, so you need to be given access.
- **A DataHub account that may publish to Core or Commons.** Missing any of this access? Ask in [an issue](https://github.com/datasets/datapressr/issues).
- **Node 22.20 or later**, and Chrome for the pictures.
- **The skills.** In a terminal, make a folder, go into it and run `npx skills add datasets/datapressr`. Choose all the skills and your agent when it asks, then start your agent in that folder.

No write access to Core or Commons? The agent can still build the dataset and stop there. If you have `dh`, make a publication of your own with `dh publication create`, then ask the agent to publish to it by name with the `push` skill.

## What to say

Type a request like one of these to your agent. Both pages now exist, so put in your own source.

> Put every RFC since 1969 on DataHub Core, with its title, date, status and authors, from the RFC Editor's index (https://www.rfc-editor.org/rfc-index.xml). Take it all the way to a live page that keeps itself up to date.

> Add the Global Coal Plant Tracker to the DataHub Commons. Its home is https://globalenergymonitor.org/projects/global-coal-plant-tracker/.

Name the original source, not a site that copies it. If you know what people would look for in the data, say so.

Publishing makes the page and its GitHub repository public. To see it first, add: "Stop and show me before you publish." Otherwise the agent publishes once the checks pass.

## What happens

1. **Terms first.** The agent reads the licence, and whether scripts may fetch the data. If the source refuses, it looks for another official route, asks you to download the file, or stops and tells you why. Stopping is the right result then, not a failure.
2. **Data.** One script turns the source file into clean CSV files.
3. **The page.** A finding in the first sentence, charts whose titles say something, and the limits of the data under Caveats.
4. **The check.** A second agent, which did not make the page, compares a sample of the data with the source, recomputes every number in the text and tests the claims.
5. **Live.** The agent publishes, opens the live page and looks at every chart, on a desktop and on a phone.

If it stops halfway, ask what is missing, fix that, and tell it to carry on.

## What to look at yourself

Open the live page and give it five minutes:

- **Is the first sentence worth reading?** Would you tell a friend?
- **Does each chart show what its title says?** Look on your phone too.
- **Does the source name private people?** Then ask for "stop and show me", and look for names before it goes out.
- **Is anything claimed that sounds wrong to someone who knows the subject?** Agents check numbers well. They are weaker at knowing what an expert would object to.
- **If the dataset refreshes itself, is the job green** under Actions in its GitHub repository?

Then read the agent's report: it lists what it did not check and what it had to guess.

## How well it works

In December 2026, fresh agents with nothing but the skills made 20 pages, and a separate agent checked each one against its source. Four of the first eight needed a fix. After we worked what we learned into the skills, one of the next twelve did as first made: private people's names were still in a column of the US aircraft register, and the check caught them before it was published. (Another needed a fix later, when we added data and a chart to it.) So far only AI agents have tried it, not people, so [tell us](https://github.com/datasets/datapressr/issues) where it goes wrong for you.

## Afterwards

When new data arrives, the refresh job usually opens an issue in the dataset's repository, because numbers quoted on the page may be out of date. Whoever looks after the dataset can hand that issue to an agent: "Update the page for the new data, using the `dataset-page` skill."
