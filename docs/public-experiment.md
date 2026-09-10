# Public experiment plan

**Status: this plan describes the retrieval-observation track, which was
built (see `scripts/chatgpt-search-runner-v2.mjs`) but deliberately not
pursued at scale — see `docs/findings-for-metehan.md` (section 7). Recorded
here as what was designed and why, not as an active plan.**

## Goal

Build an independent, reproducible dataset connecting publicly observable ChatGPT Search citation outcomes with deterministic measurements of the cited pages.

## Prompt set

Use `experiments/public-chatgpt-baseline/prompts-study-v3.jsonl` as the fixed study corpus.

The corpus contains 30 neutral AI retrieval and search prompts:

* 10 informational
* 10 commercial comparison
* 10 problem oriented

Exclude self referential SOVP, CERTavia and Litzki Systems prompts from this citation study. Keep brand visibility as a separate experiment.

## Observation runs

For every prompt:

1. Start a fresh ChatGPT conversation.
2. Explicitly activate Search.
3. Record the exact prompt and timestamp.
4. Capture answer side citation links before opening Sources.
5. Open Sources and record every visible external URL.
6. Match sources to exact answer side links captured before panel opening.
7. Label unmatched panel sources as `cited:false` only with an explicit candidate basis.
8. Repeat each prompt at least three times, preferably on separate days.

The raw observation is the authoritative record. Normalization may canonicalize URLs for processing while preserving the observed value.

## Primary comparison

The unit of comparison is a source URL within one response. Cited and uncited candidates therefore share the same prompt, response, time, product mode and retrieval context.

Never use a random Tranco URL as a negative citation example.

## Renderer measurement

Measure the exact observed source URL through the frozen renderer pipeline after observation collection. Preserve the observation timestamp and renderer measurement timestamp. Do not tune the renderer after seeing citation outcomes.

## Data gates

Before final analysis require:

* at least 150 response observations
* at least 100 cited URL rows
* at least 100 uncited URL rows with candidate basis
* both cohorts across at least 25 prompts
* at least three runs per prompt
* renderer measurements for comparison rows

If the uncited cohort is too small, stop and document the limitation.

## Statistics

Primary metrics are fixed in advance: content displacement words, content displacement ratio, first relevant chunk, visible coverage of the first three chunks and total rendered words.

Use Mann Whitney U, rank biserial effect size and confidence intervals. Apply Benjamini Hochberg correction across the five primary metrics.

Because rows within a response are clustered, treat the row level test as descriptive and report response level clustering. A secondary clustered analysis may follow if the data supports it.

## Tranco reference

Use the Tranco benchmark only as an independent renderer background distribution and reproducibility reference. Do not use it as a citation control or as an AI visibility measure.

## Intervention

Only after an association replicates across at least two independent prompt batches, test controlled structural changes on pages under our control. Preserve substantive information while changing document ordering or structural chrome.
