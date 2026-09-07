# chatgpt-render-check

A reproducible simulation and measurement toolkit for studying observed AI retrieval rendering patterns.

## What this project is

This project reconstructs an observed retrieval representation of a web page. The current pipeline is:

```text
HTML
  ↓
structural cleanup
  ↓
html2text
  ↓
paragraph based chunks
  ↓
measurements
```

It is a **simulation**, not an inside view of ChatGPT. We do not have access to ChatGPT's internal retrieval implementation.

The original renderer was built from a September 2026 Peec AI control observation by Metehan Yesilyurt. That observation suggested that `html2text` was the closest match among tested parser fingerprints, that common structural containers were removed before rendering, and that the resulting text was divided into blocks of roughly 170 words. Those observations remain hypotheses. They are deliberately exposed as configuration rather than treated as a specification.

## Why this matters

The project has two separate research layers.

### Renderer layer

The renderer asks:

> Given the current reconstruction hypothesis, what text representation and chunk structure does this URL produce?

### Observation layer

The experiment asks:

> Do measurable properties of that representation differ between pages that ChatGPT publicly cites and comparable pages that it does not cite?

The second question is the research direction. It can be investigated with public observations and does not require access to Peec's private dataset.

OpenAI documents that ChatGPT Search can return citations and that users can inspect cited sources. OpenAI also notes that search results and citations can be incomplete, outdated, or incorrect. Therefore this project treats citations as observable outcomes, not as complete evidence of internal retrieval.

## Current measurements

`chatgpt-render-measure` calculates:

* total rendered words
* total chunks
* coverage of the leading chunks
* semantic anchor positions
* first relevant anchor
* content displacement in words
* content displacement ratio
* anchor coverage in the leading chunks

The semantic anchors are heuristics. They are measurement aids, not a semantic model of ChatGPT.

No AI visibility score is produced.

No citation probability is produced.

No claim is made that the leading chunks are the only content available to a model.

## Benchmark corpus

The repository includes a fixed benchmark extracted from the **Tranco list 74V6X**, generated on **06 September 2026**. The Tranco snapshot aggregates the Crux, Farsight, Majestic, Radar, and Umbrella lists over 08 August 2026 to 06 September 2026 and combines them using the Dowdall rule. Only pay-level domains were retained by Tranco. The benchmark file contains the first 1,000 domains of that 1,000,000-domain snapshot.

The benchmark is an independent reference population for renderer measurements. Tranco rank is not treated as an AI visibility, retrieval, citation, or quality score.

Benchmark file:

`experiments/tranco-74V6X-top1000.csv`

Source: [Tranco List 74V6X](https://tranco-list.eu/list/74V6X)

Reference: Victor Le Pochat, Tom Van Goethem, Samaneh Tajalizadehkhoob, Maciej Korczyński, and Wouter Joosen. 2019. "Tranco: A Research-Oriented Top Sites Ranking Hardened Against Manipulation," Proceedings of the 26th Annual Network and Distributed System Security Symposium (NDSS 2019). https://doi.org/10.14722/ndss.2019.23386

## Public observation dataset

The repository supports a JSONL based observation workflow. A researcher records what is publicly visible in ChatGPT Search and keeps that observation separate from renderer output.

Example:

```json
{"id":"obs-0001","observed_at":"2026-09-07T20:00:00Z","prompt":"Which project management tools are best for a small team?","url":"https://example.com/page","cited":true,"engine":"ChatGPT Search","source_position":2}
```

The dataset processor fetches each URL, runs the renderer, and appends deterministic renderer measurements:

```bash
node bin/chatgpt-render-dataset.mjs \
  --file observations.jsonl \
  --out rendered.jsonl
```

See:

* `docs/methodology.md` for the evidence model and research boundaries
* `docs/data-format.md` for the observation schema
* `docs/public-experiment.md` for the public experiment protocol

## Reproducible commands

### Render one or more pages

```bash
node bin/chatgpt-render-check.mjs https://example.com/ https://example.com/about
```

### Render a URL list

```bash
node bin/chatgpt-render-check.mjs --file urls.txt --out report.md
```

### Produce measurements

```bash
node bin/chatgpt-render-measure.mjs https://example.com/
```

### Process an observation dataset

```bash
node bin/chatgpt-render-dataset.mjs \
  --file observations.jsonl \
  --out rendered.jsonl
```

## Options

| Flag | Default | Meaning |
|---|---:|---|
| `--file <path>` | none | Read URLs or observations from a file |
| `--out <path>` | stdout | Write output to a file |
| `--format <md\|json>` | `md` | Output format for the basic renderer |
| `--chunk-words <n>` | `170` | Target words per chunk |
| `--visible <n>` | `3` | Leading chunks flagged by the current hypothesis |
| `--timeout <ms>` | `10000` | Per URL fetch and render timeout |

## Requirements

* Node.js 18 or newer
* Python 3
* `html2text`
* `beautifulsoup4`

Install Python dependencies with:

```bash
pip install -r requirements.txt
```

## Research boundaries

The project distinguishes four evidence levels:

1. **Observed rendering evidence**. Output observed by Metehan's control test.
2. **Simulation**. Our reproducible reconstruction of that observation.
3. **Public outcome observation**. Sources and citations visibly returned by ChatGPT Search.
4. **Intervention evidence**. Repeated before and after observations after a controlled page change.

A renderer measurement alone cannot establish retrieval probability, citation probability, ranking impact, or causality.

## Roadmap

### Stage 1. Renderer fidelity

Keep the current reconstruction reproducible and document every hypothesis.

### Stage 2. Public ground truth

Collect repeated ChatGPT Search observations for a fixed prompt set and link them to source URLs.

### Stage 3. Comparative analysis

Compare renderer measurements between observed citation groups. Start with descriptive statistics and matched comparisons.

### Stage 4. Controlled intervention

Change document structure on pages under our control while preserving substantive information. Repeat the same prompt set over multiple runs.

### Stage 5. Predictive model

Only consider a predictive score after the observational and intervention stages produce stable evidence.

## What this is not

This repository does not claim to reproduce ChatGPT's proprietary retrieval pipeline.

It does not claim that `html2text` is the parser used by ChatGPT.

It does not claim that 170 words is a hard chunk boundary.

It does not claim that the first three chunks are the complete model input.

It does not claim that document position causes citation.

Those are hypotheses to test.
