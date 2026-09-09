# Automated ChatGPT Search observation

The runner uses Playwright against the public ChatGPT web interface. It records visible UI evidence and keeps raw browser observations separate from normalized source rows.

## Authentication scope

The study uses the public ChatGPT web interface without loading an authenticated storage state. The legacy authentication helper is retained only as historical code and is outside the study runner.

## Observation logic

1. Open a fresh ChatGPT page.
2. Explicitly activate Search, and record which UI path did it.
3. Submit one fixed prompt.
4. Wait for the response to stabilize.
5. Capture external answer side links before opening Sources.
6. Open the Sources panel using the current locale labels `Sources` or `Quellen`.
7. Capture external URLs from the Sources dialog only.
8. Mark a source cited only when its exact URL was already captured on the answer side.
9. Mark a panel source without such evidence as an explicit candidate control with `candidate_basis`.

This ordering prevents links introduced by the Sources panel from being mistaken for inline citation evidence.

## Search activation is recorded as evidence, not asserted

Step 2 can only establish that a search control was found and clicked. It cannot establish that the answer was then produced with web search on: the control is a toggle, so a click on an already-active search turns it *off* while still reporting a successful click.

The runner therefore records a `search_evidence` object rather than a `search_activated` flag:

| Field | Meaning |
|---|---|
| `activation_method` | which UI path clicked the control (`direct-control`, `add-menu`, `slash-command`) |
| `sources_panel_present` | whether a Sources panel existed and opened |
| `external_source_count` | external URLs captured from that panel |
| `inline_citation_count` | external links captured from the answer body |

Whether a run counts as searched is decided in `chatgpt-search-normalize.mjs` from those observations, and runs failing that test are counted in its `skipped_no_search_evidence` output rather than dropped silently. A run with no such evidence is not evidence of an unsearched answer either — it is simply unusable for a cited-vs-uncited comparison.

This matters before collection, not after: raw observations are immutable (see Data handling), so a flag asserting more than was observed would be permanent in the dataset.

## Repetition and concurrency

The runner supports multiple workers and independent persistent browser profiles. Each job uses its own page. Concurrency is a collection parameter and must be recorded with the study run.

For the final study, use at least three repetitions per prompt. Prefer separate observation days for independent repetitions.

## Data handling

Raw observations are authoritative and immutable. Normalization creates derived source rows. Screenshots are diagnostic evidence and remain outside the committed dataset unless explicitly selected for publication.

## Methodological boundary

The automation observes the public ChatGPT UI. It does not inspect private backend traffic and does not claim access to internal retrieval, ranking or rendering logic.
