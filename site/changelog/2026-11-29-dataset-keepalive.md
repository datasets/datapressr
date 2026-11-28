---
date: 2026-11-29
title: Living Commons datasets keep their refresh jobs running
---

GitHub switches off scheduled jobs in a repo after 60 days without a commit, which had silently stopped the refresh jobs of 35 Commons datasets. Living datasets now carry a small monthly keepalive workflow that re-enables their jobs without adding commits to the data history; it is in the Commons dataset template and on all 20 living datasets, and the nightly check now flags a living dataset without one and any workflow GitHub has disabled. Template: https://github.com/datasets/datapressr/blob/main/templates/commons-dataset/.github/workflows/keepalive.yml
