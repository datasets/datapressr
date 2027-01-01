# Writing the prose: sentence and structure rules

Packaged with the `story` skill. Use it in step 4, after the outline and charts are fixed. They come from a blind comparison (Factory `projects/story-remakes`, round 0, 2026-11-12) in which top published stories (Our World in Data, Carbon Brief, Reuters, FT) beat ours on writing in 12 of 12 judgements and on structure in 8 of 12, while ours won on accuracy and sourcing. The judges' words: the originals "read in one go"; ours "pack many figures into each sentence" and end "in methods". Diagnosis with quoted contrasts: Factory `projects/story-remakes/rounds/r1-diagnosis.md`.

**Wording and order only.** These rules never add a claim or drop a caveat. A new comparison, ratio, yardstick or "what to watch next" that is not in the approved outline is an outline change (step 2), not a wording change. Moving a beat to a different place from the outline is also an outline change: note it for the reviewer. Every caveat and attribution in the outline must still be traceable to a sentence. The voice guide and the claim checks in `editorial-review.md` still apply; if a rule here conflicts with a claim check, the claim check wins and you shorten something else.

The examples are invented (a fictional city's bicycle counters), not real figures. In each, the After states nothing the Before doesn't support (except the dataset description in rule 17 and rule 18, where the After supplies what the Before left out).

## 1. Open on what changed, in plain words

The opening summary (SKILL.md contract: first paragraph after chart 1, at most 80 words, with the key number) starts with a sentence that says what changed and where, with no bracket, code or definition in it. The number can share that sentence or follow in the next one, but stays inside the summary. Don't repeat the description (dek) word for word.

**Check:** Does the first sentence contain a bracket, a code or a definition? Is it the dek verbatim? Is the key number inside the first 80 words?

> **Before.** In 2025, 41,280 trips (sensor-logged weekday crossings before 9 am, network v3.2) were recorded by the city's 64 counters, up from 18,950 in 2015.

> **After.** Weekday morning bike trips in the city have more than doubled in ten years. The 64 roadside counters logged about 41,000 trips before 9 am in 2025, against 19,000 in 2015.

## 2. One or two numbers per sentence

Give each sentence one number, two if it states a comparison. Round the values as rule 15 says, the same in prose and chart labels so they agree, and drop values the point doesn't need: they stay on the chart and in the alt text. If a sentence lists three or more values, split it, or state the pattern and give the one value that makes it. Ranges, slope sweeps and tie thresholds that a claim check requires are exempt from the count; split them across sentences rather than cut them.

**Check:** Count numbers per reader-facing sentence, ignoring years and the exempt kinds above. Do fewer than one in six sentences have three or more?

> **Before.** Weekday morning trips rose 118.4%, weekend trips 12.7%, evening trips 31.2% and night trips 4.9%.

> **After.** Weekday morning trips rose 118%, far faster than any other time of day. The next fastest, evening trips, rose 31%.

## 3. Define a term in one clause, where the reader first needs it

No definitions section between the opening and the first finding. Define each term once, inside the sentence that first uses it, in everyday words. Source codes, version labels and sampling terms (week numbers, release IDs, "balanced panel") go to "How this was made" unless a claim can't be read without them.

**Check:** Is there a definitions or method section before the first finding? Does the body contain a code or label a non-specialist would have to look up?

> **Before.** ## What these numbers are
> The data is counter-level hourly totals (dataset v3.2) from the 64-site automatic network, by ISO week.

> **After.** The counters, 64 roadside sensors that log each passing bicycle, show the morning rise at 58 of the 64 sites.

## 4. Make each heading a claim

A section heading states what the section shows, so a reader skimming the headings gets the argument. Labels such as "What the data says", "What these numbers are", "Context" or "Why it matters" carry nothing. "How this was made" stays as the last heading: it is a signpost. A heading for attributed explanations names that they are others' ("What transport planners say").

**Check:** Read the headings alone, in order. Is each one a sentence-like claim (except "How this was made")?

> **Before.** ## What the data says / ## Context / ## Why, according to others

> **After.** ## The growth is on weekday mornings / ## Weekend trips barely moved / ## Planners credit the new lanes; the counts can't test that

## 5. Open each paragraph with its link to the last

Each paragraph after the first starts by saying how it changes, qualifies or explains the one before: a link word ("But", "So", "That is partly because", "The exception is") or a back-reference to the last paragraph's subject. Don't open on a fresh number with no link. The middle should read as a question carried forward, not as findings in the order the data came.

**Check:** Read only the first sentence of each paragraph. Does each open with a link word or name the previous paragraph's subject?

> **Before.** Weekend trips were 87,300 in 2025. Evening trips were 52,100 in 2025.

> **After.** Weekends are the exception to the morning surge. Weekend trips rose 13%, about a tenth of the weekday-morning increase in percentage terms.

(Only if that ratio is in the outline; otherwise stop after "rose 13%".)

## 6. Introduce each chart in one sentence, then say what follows

Before every chart after the first, one sentence tells the reader what the chart compares and what to look for. After it, say what follows from it. Place each chart directly after the sentence that uses it. This is not narrating the chart (the voice guide still bans "then it rises, then it dips"): it is where to look, plus the conclusion. Chart 1 is exempt: it comes first and the opening summary interprets it. A lead-in names what the chart compares, never what drives it: "the chart shows what that gap does to births" turned a descriptive comparison into a causal claim in round 1 and cost a D2 point.

**Check:** Is every chart after the first preceded by a sentence naming what it compares? Is each chart next to the paragraph that cites it?

> **Before.** [chart] Hourly trips peaked at 8 am at 6,420.

> **After.** The change is concentrated in two hours: the chart below compares each hour of the day in 2015 and 2025. [chart] At 8 am trips reached about 6,400; outside 7 to 9 am, the two years' lines almost overlap.

## 7. Give each caveat once, in plain words, where the doubt arises

Keep every caveat the outline requires. Say each one once, in the reader's terms, beside the claim it limits, and merge stacked qualifiers into one sentence. A caveat that limits the headline itself (what a benchmark like "replacement" means and how much it varies) stays in the body, in one clause beside the headline. Measurement mechanics (rounding, weighting, version comparisons, sensor uptime) move to "How this was made", with a short pointer in the body when a claim depends on them. Don't say a figure "may be revised" unless the source says so.

**Check:** Does any paragraph carry two or more hedges in a row? Can each outline caveat be traced to a sentence, in the body or in the method section?

> **Before.** These are counter totals, not unique riders; the figures are not adjusted for sensor downtime, which varies by site; the 2025 series is provisional according to the city; comparisons across years reflect the network as configured.

> **After (body).** The counters log trips, not riders, and the city calls the 2025 figures provisional (more in "How this was made").
> **After (method section).** Totals are not adjusted for sensor downtime, which varies by site, and year-on-year comparisons use the network as configured in each year.

## 8. Give the headline number a yardstick, from numbers already in the story

When a number is the point, set it against something the reader can picture: another number already in the story or outline, a ratio of two such numbers, or an attributed source. Choose a comparison the reader already knows and measured the same way: a headline that set betting against "movies, music, and museums together" made a big number mean something, but it put amounts staked (most of it paid back) beside spending, which is not like for like (rule 12). Let the comparison carry the weight and leave out hype words ("whopping"); our register is The Economist or the FT, not clickbait. A metaphor may label a real mechanism ("works like a savings account") but may not replace the number or imply a cause the data doesn't show. A yardstick the outline doesn't contain is an outline change.

**Check:** Does the headline number have a comparison next to it? Is it something the reader already knows, measured the same way? Is every comparison computed only from numbers already in the story, or attributed? Is there a hype word doing the comparison's job?

> **Before.** Weekday morning trips rose by 22,330 between 2015 and 2025.

> **After.** Weekday morning trips rose by about 22,000 between 2015 and 2025, more than in all other times of day combined (about 15,000).

(Both numbers are already on the chart.)

## 9. Close by answering the opening question, then the method

The last section before "How this was made" returns to the question the title raises and answers it from the findings already given, with its main caveat in a clause, not as a separate closing hedge. If the outline puts others' explanations last, flag to the outline reviewer that they read better beside the finding they explain; don't move them without that approval.

**Check:** Does the last reader-facing paragraph answer the title's question in its first sentence? Does it add any claim not made earlier? (It must not.)

> **Before.** ## Why, according to others
> Planners credit the new lanes. Not every count is complete.
> ## How this was made

> **After.** ## The boom is a weekday-morning boom
> Weekday morning trips more than doubled while weekend trips rose 13%: on these counts, the growth in cycling is a weekday-morning story, though the counters log trips rather than riders.
> ## How this was made

## 10. Write the prose fresh from the finding, and let the charts carry the numbers

Draft from the one-sentence finding, the charts and the statistics, not by editing an earlier draft: edits keep the old draft's density (round 1 cut 0–4 numbers per story; writing still lost 12/12). Before writing, pick the few numbers the argument needs, usually one per beat; every other value stays on the chart, in the alt text and in the data. In the opening paragraph, at most one number per sentence. Aim for under one number per sentence overall. Fractions in words ("a fifth", "three times") count as numbers and must match the chart.

**Check:** Numbers per reader-facing sentence (figures and number-words)? Any opening sentence with two?

## 11. Start with who or what changed, as subject and verb

Sentence 1 has a concrete subject (people, a country, a power source) and an active verb, and says why a reader should care. The precise count comes second. Use plain words for every technical term; the formal name belongs in "How this was made".

> **Before.** In 2025, 41,280 trips were logged by the city's counters, a 118% rise on 2015.
> **After.** The city's commuters have taken to bikes. On weekday mornings, counters now log more than twice as many trips as ten years ago.

## 12. Every sentence of colour must trace to the data or a linked source

Fresh prose invites background "everyone knows" facts. Each one is a claim: compute it from the package data, attribute it to a source you have opened (check the source page, not review notes), or cut it. A yardstick compares like with like (same measure, same period length, same baseline) and must hold across the whole series, not just the cases you remember: "records are usually broken by hundredths" was false for 3 of 16 cases when checked.

**Check:** For each sentence without a number, could a reviewer ask "says who?" Is every yardstick computed from the package data?

## 13. Keep "How this was made" under about 150 words

Sources linked, data vintage, definitions with denominators, the data and code links; everything else is one link to DATA.md. Caveats that limit a claim stay beside the claim in the body, not here.

## 14. Plain words must keep the measure's meaning

Translating a technical measure into everyday words is where fresh prose loses accuracy (round 2: two of six stories fell below the accuracy gate this way). Keep the threshold, the category and the denominator exactly: a fertility rate below 2.1 is not "families with fewer than two children" (a period rate is not a family size, and 2.0–2.1 is not "fewer than two"); "unvaccinated or unknown status" is not "unvaccinated"; "49 reporting jurisdictions (48 states and DC)" is not "49 states plus DC". A trend word in a heading or close ("has not slowed", "the second half of the year") must match the window the number covers.

**Check:** For each plain-words phrase that stands for a measure, does it still mean the same threshold, category and denominator as the chart? Does each trend word name or match its window?

## 15. Round numbers the way a person says them, and say the point plainly

A reader hears "250,000", not "249,740". In prose and in chart labels, round to the precision a person would say aloud, usually two significant figures (250,000; 47,000; 8,000; 13%), and keep the exact values in the data, tables and "How this was made". Calculate changes, ratios and claim checks from full-precision data and round only the displayed result, once (`charting.md`). Keep more digits where the point depends on them (a record broken by a hundredth, a threshold like 2.1, a ranking) or a claim check requires them. Then cut scaffolding that announces a point instead of making it: "Both halves are real, but they answer different questions", "It's worth noting", "The story here is". Say the point itself. Source: owner feedback, Factory `raw/writing-feedback.md`, 2026-11-29.

**Check:** Does any reader-facing number carry more digits than a person would say, other than where the extra precision keeps the claim true or a claim check requires it? Does any sentence talk about the argument instead of stating it?

> **Before.** The fall in night trips from 41,280 to 23,140 (2015 to 2020) is about four times the later fall from 23,140 to 18,950. Both halves are real, but they answer different questions.

> **After.** Night trips had already fallen from about 41,000 to 23,000 by 2020; the later fall, to 19,000, was about a quarter the size.

## 16. Raise the question in the title and leave the answer for the story; give a reason to care in the opening

Readers scan the title, the headings and the charts, and the title carries most of the verdict. The post title (only the title: section headings stay claims, rule 4) raises the question the story answers and does not give the answer away, so the reader has to read on to get it: "Have tariffs brought a boom in American drug making?" (the owner: "I want to read it. I want to find out the answer"). Frame it big and plain rather than as the research question, and keep it short: of two titles, the shorter question wins. Where the title is a statement, it is a claim that leaves the why for the story, never a topic label. A title that states a flat or negative finding ("AI hasn't changed which industries drive growth") reads as "who cares?". Chart 1 shows the answer to the title's question. The opening summary still starts with what changed (rule 1) and stays within 80 words, but alongside or right after that first sentence it says why the reader should care: what they might have expected, or a concrete comparison they can picture ("Milan now needs as much cooling as Crete did in the 1980s"), so the finding lands as news. Source: owner blind-pair review, Factory `raw/writing-feedback.md`, 2026-11-29 and 2026-12-11.

Name the thing in plain words, with no wordplay and no "data" or "analysis": the same page was posted to Hacker News as "AI and the Fall? of the Creative Class" (2 points) and as "America has lost 200k of jobs in media, film and the arts. How much is AI?" (547). Use the words a person would type into a search box where that costs nothing. A question mark is optional: how, why, a yes-or-no question and a statement did about equally well across some 5,600 pages once each site's own average was allowed for, and yes-or-no perhaps slightly worse. One form worth trying is the odd fact followed by the question it raises, as in the 547-point title above; it runs longer, and naming the thing is worth the words. A yes-or-no title is fine when the question itself grips (the tariffs example); when it reads flat, try this form or a how or why. Evidence and its limits: the DataHub library's `lessons/shared-stories.md`.

**Check:** Would a friend open this from the title alone? Does the title leave the answer for the story? Could it be shorter? Would a stranger know what it is about? Does the opening summary say why the finding matters or surprises? Is the comparison something the reader can picture (a place, a person, a familiar year)?

> **Before.** Title: Weekday morning bike trips rose 118.4% between 2015 and 2025 at 64 counter sites
> Opening: Weekday morning trips before 9 am rose from 18,950 in 2015 to 41,280 in 2025, while weekend trips rose 12.7%.

> **After.** Title: Has the city taken to cycling?
> Opening: On weekday mornings, it has: the roadside counters log more than twice as many trips before 9 am as ten years ago. Weekend trips rose far less, so the growth is on weekday mornings.

## 17. Cut detail the reader doesn't need to follow the point

Base periods, exact date spans, sample sizes and averaging rules ("against the 1981–2010 average", "every day from 1 January to 24 September", "the average of 45 cities") move from titles, headings and the opening to chart subtitles and "How this was made", unless the claim's meaning needs them there. Say what a person would say, keeping the window: "so far this year", "in big US cities". Rule 14 still holds: the plain phrase must keep the measure's meaning, so "below the 1981–2010 average" does not become "lowest in 50 years". The same goes for a dataset's description and the opening lines of its README: say what the data is and the striking fact. Source table and line numbers, release dates and coverage edge cases (which series starts earlier, which years a line is missing) go in the method section. Source: owner feedback, Factory `raw/writing-feedback.md`, 2026-11-29 and 2026-12-05.

**Check:** Does any title, heading or opening sentence carry a base period, date span or sample definition that the claim doesn't need there? Does the plainer phrase keep the window and the measure? Does a description or lede carry a table or line number, a release date or a coverage exception?

> **Before.** Weekday morning trips across all 64 counters, measured every weekday from 6 January to 19 December, were the highest since counting began in 2015.

> **After.** Weekday morning trips so far this year are the highest since counting began in 2015. (The counters and the exact dates go in the chart subtitle and "How this was made".)

> **Before (dataset description).** Hourly totals as in network table v3.2, lines 1 to 64. Sites 12 and 40 start in 2017; the table itself starts in 2015. Release of 3 March.

> **After.** Hourly bicycle counts from the city's 64 roadside counters since 2015. Weekday morning trips have more than doubled in ten years. (Table and line numbers, the release date and the two late-starting sites go in the method section.)

## 18. In asks and summary tables, say the thing in plain words, never a label coined in the document

This rule covers everything the owner reads, not only stories: asks, summary tables, reports, replies. A label the document made up ("gate A", "Part A", "option (b)") means nothing to someone who has not read the section that defines it, and the ask or the summary table is often all they read. Say what the thing is instead. Each ask must make sense read on its own: what you want decided, in words a person outside the document would use. Source: owner feedback, Factory `raw/writing-feedback.md`, 2026-12-06 ("You say approve gate A. I don't know what that is.").

**Check:** Read each ask and each summary-table cell alone, without the rest of the document. Does any of them use a letter, number or name coined in the document? Would the owner know what they are approving?

> **Before.** Approve Part A. For the counters, go with option (b).

> **After.** Approve publishing the weekday-morning story this week. Replace the six oldest counters this year rather than waiting for the full refit.

## Before handing off

Run these on the finished prose, together with the claim checks in `editorial-review.md`:

1. Under one number per reader-facing sentence on average, one at most per opening sentence, and fewer than one in six sentences with three or more (years and claim-check-required ranges excluded). Round 0 originals: median 0.8 per sentence, 11% with three or more; ours: 2.1 and 33%.
2. No definitions or method section before the first finding.
3. Every heading except "How this was made" is a claim.
4. Every chart after the first has a one-sentence lead-in.
5. Every paragraph after the first opens with a link word or a back-reference.
6. The last reader-facing paragraph answers the title's question and adds no new claim.
7. Every outline caveat and attribution is traceable to a sentence; every prose number is on a chart or on the exempt list, rounded the same way as the chart label.
8. Every plain-words phrase for a measure keeps its threshold, category, denominator and window (rule 14).
9. Every sentence of background or yardstick traces to the package data or an opened, linked source (rule 12); the headline number's comparison is familiar and like for like, with no hype word (rule 8); the method section is about 150 words or fewer.
10. Reader-facing numbers, in prose and chart labels, are rounded the way a person says them (except where extra precision keeps the claim true or a claim check requires it), with exact values in the data and method; no sentence talks about the argument instead of stating it (rule 15).
11. The title raises the question and leaves the answer for the story, is short, and would make a friend open it; the opening summary says why the finding matters or surprises; titles, headings and the opening carry no base period, date span or sample definition unless the claim needs it, and a description or lede carries no table or line number, release date or coverage exception (rules 16 and 17).
12. No ask or summary-table cell uses a label coined in the document; each ask makes sense read on its own (rule 18).
