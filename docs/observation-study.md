# Observation Study

**Status: this protocol describes the retrieval-observation track, which
was built (see `scripts/chatgpt-search-runner-v2.mjs`) but deliberately not
pursued at scale — see `docs/findings-for-metehan.md` (section 7). Recorded
here as what was designed and why, not as an active plan.**

## Purpose

The public study measures a visible ChatGPT Search outcome and connects it to deterministic renderer measurements. The primary unit is a source URL observed within one response.

## Primary design

Use a within response contrast. Every cited and uncited comparison URL must come from the same Sources panel in the same response.

The study corpus is 30 neutral AI retrieval and search prompts: 10 informational, 10 commercial comparison and 10 problem oriented. Self referential SOVP, CERTavia and Litzki Systems prompts are excluded and belong to a separate brand visibility study.

Tranco is a separate renderer background benchmark. It is not a citation control and is never joined to deep cited URLs as a proxy measurement.

## Citation observation

The runner explicitly activates Search, waits for the response to stabilize, captures answer side external links, then opens the Sources panel and captures panel URLs. A source receives `cited:true` only when its exact URL was captured as an answer side external link before panel opening.

A source shown in the panel without that exact evidence receives `cited:false` and an explicit `candidate_basis`. Sources absent from the panel receive no negative label.

This is a conservative observable definition. It does not claim to reproduce hidden retrieval, ranking or citation logic.

## Repetition

Run each prompt at least three times. Keep every run separate and prefer separate days for independent repetitions.

## Data gate

The final comparison requires at least 150 response observations, 100 cited URL rows and 100 uncited URL rows with candidate basis. Both cohorts must span at least 25 distinct prompts. Renderer measurements must exist for the comparison rows and the renderer configuration must remain frozen.

If the public UI cannot supply the uncited cohort, stop the comparison and report the limitation. Do not substitute Tranco or absent URLs.

## Renderer variables

The preregistered primary metrics are content displacement words, content displacement ratio, first relevant chunk, visible coverage of the first three chunks and total rendered words.

The renderer remains a simulation of an observed rendering hypothesis. Its output is not a ChatGPT visibility score.

## Statistical analysis

Use Mann Whitney U for the initial row level comparison. Report rank biserial effect size and confidence intervals. Apply Benjamini Hochberg correction across the five primary metrics.

Because sources within one response share retrieval context, report response and prompt structure and treat the row level test as descriptive unless a secondary clustered analysis is performed.

## Evidence sequence

1. Public observation
2. Same response citation contrast
3. Renderer measurement
4. Descriptive and nonparametric comparison
5. Replication in an independent prompt batch
6. Controlled intervention on pages under our control

Only intervention evidence supports a causal interpretation.
