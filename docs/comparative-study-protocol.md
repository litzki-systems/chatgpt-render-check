# Comparative Study Protocol

## Objective

Test whether measurable properties of the reconstructed renderer representation differ between URLs that ChatGPT visibly cites and URLs that appear in the same Sources panel without an observed inline citation.

This study tests an association. It does not assume that renderer position causes citation.

## Primary design

The primary comparison is within response. Every compared URL must come from the same ChatGPT Search response. Prompt, observation time, product mode, locale and retrieval context are shared as far as the public interface exposes them.

Tranco is excluded from the primary citation comparison. It remains a separate renderer background benchmark.

## Prompt corpus

The study uses a fixed, topic coherent corpus of 30 neutral AI retrieval and search prompts:

* 10 informational
* 10 commercial comparison
* 10 problem oriented

Self referential SOVP, CERTavia and Litzki Systems prompts belong to a separate brand visibility study and are excluded here.

## Citation definition

`cited: true` requires positive visible evidence from the answer side of the response. The runner captures external links before opening the Sources panel and matches them against panel URLs by exact URL.

`cited: false` is valid only for a URL explicitly shown in the same Sources panel with no exact inline citation link captured before panel opening. The dataset records the candidate basis.

A URL absent from the Sources panel is never converted into `cited: false`.

## Repetition

Run every prompt at least three times. Keep repetitions separate. Prefer observations on separate days when the study window permits.

## Renderer measurement

After observation collection, fetch every observed URL through the frozen renderer pipeline and append deterministic measurements. The exact observed URL remains preserved. Tracking parameters are removed only in a derived canonical URL where required for deterministic identity.

Renderer processing remains independent of citation state.

## Primary comparisons

Compare:

1. content displacement words
2. content displacement ratio
3. first relevant chunk
4. visible coverage of the first three chunks
5. total rendered words

Use medians, distributions, effect sizes and confidence intervals. Do not introduce a visibility score.

## Statistical plan

Use Mann Whitney U as the initial two group comparison and report rank biserial effect size with confidence intervals. Apply Benjamini Hochberg correction across the five preregistered primary renderer metrics.

Observations within one response share retrieval context. Row level results are descriptive unless a secondary analysis accounts for response clustering and prompt category.

Do not tune anchors, preprocessing or chunking after inspecting outcomes.

## Data gates

Do not run the final analysis until all conditions are met:

* at least 150 response observations
* at least 100 cited URL rows
* at least 100 uncited URL rows with candidate basis
* both cohorts represented across at least 25 distinct prompts
* exact URLs preserved
* at least three runs per prompt
* renderer measurements available for comparison rows
* no post outcome renderer changes

If the public UI produces too few uncited candidates, stop the citation comparison and document the limitation. Never manufacture a negative control.

## Tranco role

Tranco provides an independent background distribution for renderer metrics and renderer reproducibility. It is never an uncited citation control, never a join target for deep cited URLs, and never an AI visibility score.

## Intervention stage

Only after a stable observational association survives at least two independent prompt batches may a controlled structural intervention begin.

For pages under our control, preserve substantive information and alter document ordering or structural chrome. Repeat the observation protocol before and after the intervention.

Only repeated intervention evidence supports a causal interpretation.
