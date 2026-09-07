# Observation Study

## Current state

The renderer baseline is complete for the Tranco 74V6X top 1,000 sample. The next evidence layer is direct observation of public ChatGPT Search responses.

The study deliberately separates three layers:

```text
ChatGPT Search observation
        ↓
visible source / citation outcome
        ↓
exact URL
        ↓
renderer measurement
        ↓
comparative analysis
```

OpenAI states that ChatGPT Search may rewrite a user prompt into one or more targeted queries, retrieve web results, and expose citations or a Sources panel. OpenAI also states that search results and citations can be incomplete, outdated, or incorrect. The study therefore treats a citation as an observed product outcome, not as proof of an internal ranking or retrieval decision.

## Initial sample

* 50 prompts
* 3 repetitions per prompt
* 150 minimum response observations
* exact URL preservation
* timestamped records
* source position where available

The prompt corpus is stored in `experiments/public-chatgpt-baseline/prompts.jsonl`.

## Primary dependent variable

`cited: true` means that the exact URL was visibly presented as a citation or source for the observed response.

A missing URL is not automatically a negative observation. Negative comparison requires an independently established candidate URL.

## Renderer variables

The first analysis uses only measurements defined before citation observations are interpreted:

1. content displacement words
2. content displacement ratio
3. first relevant chunk
4. visible coverage of the first three chunks
5. total rendered words

The analysis starts with distributions and medians. Predictive modelling comes later, if the observation sample supports it.

## Controls

The first comparison should use pages serving similar purposes where possible. Domain, page type, language, and query intent are potential confounders.

Tranco rank remains a sampling frame variable. It is not interpreted as a quality or AI visibility score.

## Leakage control

Renderer configuration is frozen for the initial observation set. Any change to parser, structural cleanup, chunking, anchor definitions, or measurement logic creates a new renderer measurement version and requires re-rendering the derived dataset.

## Repetition

Repeated observations remain separate. Stability across repetitions is itself a result. A source that appears once and disappears twice must not be treated as equivalent to a source appearing three times.

## Next analysis gate

Do not claim an association until:

* at least 150 response observations exist,
* exact source URLs are preserved,
* repeated runs are represented separately,
* renderer measurements exist for the relevant URLs,
* citation and renderer data can be joined without changing the raw observations.

After that gate, compare cited and candidate-control distributions and inspect effect sizes before any predictive model.
