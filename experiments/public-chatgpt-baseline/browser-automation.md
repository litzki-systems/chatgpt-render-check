# Automated ChatGPT Search observation

The runner uses Playwright against the public ChatGPT web interface. It records visible UI evidence and keeps raw browser observations separate from normalized source rows.

## Authentication scope

The study uses the public ChatGPT web interface without loading an authenticated storage state. The legacy authentication helper is retained only as historical code and is outside the study runner.

## Observation logic

1. Open a fresh ChatGPT page.
2. Explicitly activate Search.
3. Submit one fixed prompt.
4. Wait for the response to stabilize.
5. Capture external answer side links before opening Sources.
6. Open the Sources panel using the current locale labels `Sources` or `Quellen`.
7. Capture external URLs from the Sources dialog only.
8. Mark a source cited only when its exact URL was already captured on the answer side.
9. Mark a panel source without such evidence as an explicit candidate control with `candidate_basis`.

This ordering prevents links introduced by the Sources panel from being mistaken for inline citation evidence.

## Repetition and concurrency

The runner supports multiple workers and independent persistent browser profiles. Each job uses its own page. Concurrency is a collection parameter and must be recorded with the study run.

For the final study, use at least three repetitions per prompt. Prefer separate observation days for independent repetitions.

## Data handling

Raw observations are authoritative and immutable. Normalization creates derived source rows. Screenshots are diagnostic evidence and remain outside the committed dataset unless explicitly selected for publication.

## Methodological boundary

The automation observes the public ChatGPT UI. It does not inspect private backend traffic and does not claim access to internal retrieval, ranking or rendering logic.
