# The independent check

Someone who did not build the dataset checks it before it goes public. Use a fresh agent (a subagent, or a new session) or a colleague. They get the folder, the source and the brief below, and nothing about what you concluded. Don't check it yourself: the writer's own review passes the writer's own mistakes.

If you can't start a subagent, open a new session in the folder and paste the brief there.

## The brief (fill in the brackets)

> You are checking a dataset before it goes public. You did not make it. Folder: [path]. Source: [URL of the data] and [URL of the terms]. Change nothing; report what is wrong. Keep your scripts in [a folder of the checker's own], not a shared temporary folder. In web requests identify yourself as "DataHub (datahub.io)" and never by a person's name.
>
> 1. **Data against source.** Take at least 10 values from each CSV, including the first and last rows, the largest and smallest, and two odd-looking ones. Find each in the raw file in `archive/`, or at the source. Check the row count, the years covered, missing values, units, and that totals are in their own file or marked (`is_aggregate`), not mixed in with parts.
> 2. **Every number in the text.** List each number in `title`, `description`, chart titles, descriptions and labels in `datapackage.json`, and in `README.md`. Recompute each from the CSVs with a script. Give the text, your number, and right or wrong.
> 3. **Every claim about the whole.** For each "since", "every", "all", "first", "highest", "never", "stayed", "record" and "because", test it against the whole series, place by place. Then read what the producer says about how the data was made and its limits (documentation, readme, notes, the original post). Say what the text leaves out that would change how a reader takes it.
> 4. **Terms.** Open the terms page. Is the licence recorded what the source says? Is any restriction left out? Is the credit line there? Open every other link in the README.
> 5. **As a reader.** Look at the pictures of the charts: [paths from `look.mjs`]. For each, before you read its description: write down what you take from it, then check that against the data. Is something drawn, does it show what the title says, can every label be read, are the axes in plain words with units? Does the description open with the finding? What would you skip, and what did you not understand?
>
> Finish with a list of must-fix (wrong, misleading, unreadable, terms) and could-improve, then one line: PASS (no must-fix) or FAIL.

## Afterwards

- Fix every must-fix, and look at each could-improve. If a must-fix changed a number, a chart or the build, have the changed parts checked again. The same goes for any sentence you reword after a PASS that states a number or a claim. Pure wording needs no recheck, and nor does the checker's own suggested sentence used word for word. The same checker can do the recheck.
- Write the result in `FACTS.md` in the dataset folder (in the public repo, but not on the page; no private notes): date, who checked, how many values and numbers, what they found, what you changed.
