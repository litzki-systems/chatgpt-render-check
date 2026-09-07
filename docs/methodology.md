# Experimental methodology

## Purpose

This repository started as a reproducible simulation of a retrieval rendering observation reported by Metehan Yesilyurt. The next phase treats the renderer as an experimental instrument.

The instrument measures properties of the reconstructed text representation of a page. It does not claim access to ChatGPT internals.

OpenAI publicly documents that ChatGPT Search can return citations and that source lists can be inspected. OpenAI also warns that search results and citations can be incomplete, outdated, or incorrect. The public experiment therefore treats citations as an observable outcome, not as a complete record of internal retrieval.

## Research questions

1. Which structural properties of a rendered page occur more often on pages that ChatGPT cites?
2. Which properties distinguish cited pages from pages that are visible in the same search context but are not cited?
3. Does moving relevant content within an otherwise equivalent page change the observed citation outcome?
4. How stable are these measurements across prompts, dates, engines, and page types?

## Evidence levels

### Level 0. Renderer observation

HTML is fetched and transformed using the current renderer hypothesis:

HTML → structural cleanup → html2text → paragraph based chunks

The current parser and chunk assumptions come from the Peec AI control observation. They remain hypotheses.

### Level 1. Public citation observation

For a controlled prompt set, record the URLs shown as ChatGPT sources. Each observation should include the prompt, date, URL, engine or model when known, and citation status.

A citation is an observable output. It does not prove that the URL was the only source used internally.

### Level 2. Comparative analysis

Run the renderer against observed source URLs and compare measurements between cited and non cited observations.

Useful variables include:

* first relevant chunk
* content displacement in words
* content displacement ratio
* anchor coverage in the leading chunks
* total rendered words
* total chunk count
* semantic anchor positions

### Level 3. Intervention

For pages under our control, create structurally different versions with equivalent information. Change the order or placement of relevant content while keeping the substantive information as stable as practical.

Repeat the same prompt set before and after the change. Treat changes in citation behavior as experimental observations. A single before and after observation is insufficient for causal claims.

## Controls

Use matched page groups where possible. Examples:

* same domain, different page types
* same topic, different domains
* same page before and after a structural change
* pages with similar content volume and different navigation density

Keep prompt wording, observation window, locale, and other available search settings stable within a comparison.

## What the tool must not claim

The following conclusions require evidence beyond renderer measurements:

* that a specific chunk is actually the only content seen by ChatGPT
* that chunk 1 is always weighted more strongly than later chunks
* that a renderer metric causes citation
* that a measured value predicts AI visibility
* that the current simulation reproduces ChatGPT's internal pipeline

The repository must keep simulation output, public observations, correlations, and causal claims clearly separated.

## Why public data is sufficient for the first experiment

Peec access is useful but not required for the first research stage. ChatGPT Search exposes citations publicly, and OpenAI documents how users can inspect them. This makes it possible to construct a small independent ground truth dataset from controlled prompts.

Peec data would add richer information, especially the distinction between retrieved sources and visible citations. Peec currently describes those as separate concepts. The public experiment deliberately does not assume access to that private dataset.

## Recommended experiment sequence

1. Collect a fixed prompt set and repeated ChatGPT citation observations.
2. Snapshot every observed source URL.
3. Run `chatgpt-render-check` and `chatgpt-render-measure` on those sources.
4. Store the observation metadata separately from renderer output.
5. Compare cited and non cited pages without assigning a visibility score.
6. Identify robust structural patterns.
7. Run controlled page interventions only for patterns that survive the observational stage.

The first meaningful milestone is a reproducible difference between observed citation groups. The second is a repeatable intervention effect. Only after those milestones should predictive scoring be considered.
