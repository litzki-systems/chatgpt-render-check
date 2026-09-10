# Public ChatGPT citation baseline

**Status: this study was built and the runner works (see `browser-automation.md`,
`README-batch1-30.md`, `README-batch2-v3-retry-diagnostic.md`) but is
deliberately not being pursued at scale — see `docs/findings-for-metehan.md`
(section 7) for why. What follows describes the design as built, not an
active plan.**

This experiment creates a reproducible dataset of publicly observable ChatGPT Search source and citation outcomes.

## Research question

Do pages that ChatGPT visibly cites show different structural characteristics in the renderer simulation than pages shown in the same Sources panel without an observed inline citation?

## Study corpus

`prompts-study-v3.jsonl` is the fixed citation-study corpus. It contains 30 neutral AI retrieval and search prompts: 10 informational, 10 commercial comparison and 10 problem oriented. It stays unmodified.

`prompts-study-v4.jsonl` is a verbatim superset of v3 — same 30 prompts, same ids — plus 10 news prompts (`v031`–`v040`), for the prompt-category rendering study (`docs/prompt-category-study.md`). Shared prompts keep their ids, so observations collected against either corpus remain comparable. Running v4 also satisfies this citation study, since v3 is contained in it.

Self referential SOVP, CERTavia and Litzki Systems prompts are excluded. Brand visibility is a separate study.

## Observation protocol

For each prompt and repetition:

1. Start a fresh ChatGPT conversation.
2. Explicitly activate Search.
3. Submit the fixed prompt.
4. Wait for response stabilization.
5. Capture answer side external links before opening Sources.
6. Open Sources and capture every visible external URL from the Sources dialog.
7. Mark a URL `cited:true` only when its exact URL was already captured on the answer side.
8. Mark a Sources URL without that evidence `cited:false` with `candidate_basis`.
9. Preserve the raw observation unchanged.

A URL absent from Sources receives no negative label.

## Primary comparison

Cited and uncited candidates are compared only within the same response. This controls the prompt and observed retrieval context more tightly than an external popularity sample.

Tranco is a separate renderer background benchmark. It is never a citation control and never a proxy for a deep cited URL.

## Renderer layer

Observed URLs are measured after collection through the frozen renderer simulation. The exact observed URL and timestamps remain part of the provenance.

Primary renderer metrics are:

1. content displacement words
2. content displacement ratio
3. first relevant chunk
4. visible coverage of the first three chunks
5. total rendered words

## Statistical gate

Do not perform the final comparison until at least 150 response observations, 100 cited URL rows and 100 uncited URL rows with candidate basis exist across at least 25 prompts, with at least three runs per prompt.

Use Mann Whitney U, rank biserial effect size and bootstrap confidence intervals. Apply Benjamini Hochberg correction across the five preregistered metrics. Report response and prompt clustering.

If the public UI cannot produce enough uncited candidates, stop the comparison and document the limitation.

## Interpretation boundary

The renderer is a simulation of an observed rendering hypothesis. Public citation outcomes do not expose internal retrieval or ranking. Association does not establish causality. Causal claims require repeated controlled intervention.
