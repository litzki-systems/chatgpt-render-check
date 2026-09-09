# Prompt-category rendering study

Status: **module built, no observations collected.** Nothing in this
document reports a result. It describes what the study measures, what it
deliberately does not attempt, and what is out of reach entirely.

Implementation: `bin/chatgpt-render-category-study.mjs`.
Corpus: `experiments/public-chatgpt-baseline/prompts-study-v4.jsonl`.

## Question

Do the pages ChatGPT surfaces for different prompt categories —
informational, commercial, problem, news — differ in their rendered
structure, measured through the frozen renderer pipeline?

## What this does not attempt: retrieval simulation

The obvious-looking version of this study would be to model which domains
a prompt category "would" retrieve, and measure those. That is not
possible here and is not attempted. Reconstructing ChatGPT's retrieval
requires a search index and ground truth this project does not have, and
inventing a plausible-looking domain set would produce a result that reads
like an answer while being an artifact of our own assumptions.

The alternative that was considered and rejected: hand-curating topical
domain sets (comparison portals vs. news sites vs. forums) and comparing
their rendering. That is buildable, but it replaces *observed* domain
selection with *our* assumption about which domains represent a topic —
which is the same failure in a smaller package.

So this study measures only URLs that were actually observed in a real
ChatGPT response and recorded by the observation runner
(`scripts/chatgpt-search-runner-v2.mjs`). With no observations, the tool
reports that and exits; there is no fallback path, by design.

## Out of reach: pre-indexed vs. fresh fetch

The open question in the source discussion — whether retrieval takes a
pre-indexed ("labrador") or a fresh-fetch path, and whether that varies by
prompt type — **cannot be answered by this study, or by any tool currently
in this repository.**

The distinguishing signature, per the secondary source's part 2, is
whether raw chunk scores from the search-result record (`snippet::scores`)
are carried into the fetched-page record and rescaled. Those scores exist
only in the debug SSE stream. They are not present in the public UI this
study observes: the UI shows which sources were used, not how they were
scored or whether they were already indexed.

Reaching them would require `bin/sse-capture.mjs`, which:

* has never been run, not once — `.auth/` is empty, `captures/` does not
  exist, and `sse-extract.mjs`'s `FIELD_PATHS` is deliberately still empty
  pending a first real capture;
* depends on a debug header reported in a third-party comment, which
  `docs/fidelity-protocol.md` itself flags as possibly no longer working;
* needs a visible browser and a signed-in account.

That path is a deliberate non-goal for now. This is a structural limit of
the method, recorded as such rather than worked around.

## Why news is the fourth category

Not because it tests the 0.5 news scaling target. That target lives in the
chunk scores (`docs/score-normalization.md`), which are unobservable
here — the same reason the pre-indexed question is out of reach. This
study cannot check it, and adding the category does not change that.

News earns its place for two other reasons:

1. **Structural contrast.** News pages sit at the far end of the axis the
   renderer work has already shown to matter: heavy navigation chrome,
   high link density, paywall interstitials, frequent republishing. The
   full benchmark found link presence to be a near-binary predictor of
   chunk-boundary movement (`benchmark/page-contents-vs-stock-full.md`);
   news is where that property is most concentrated.
2. **It frames the fresh-fetch question without claiming it.** Current
   events are the content least likely to be pre-indexed. If a category
   difference shows up here, it is a lead worth recording — explicitly as
   a lead, never as evidence of a retrieval path, which this method cannot
   establish.

## Corpus versioning

`prompts-study-v3.jsonl` is declared the fixed citation-study corpus and is
left **unmodified**. `prompts-study-v4.jsonl` is a verbatim superset: the
same 30 prompts with the same ids, plus 10 news prompts (`v031`–`v040`).
Shared prompts keep their ids, so observations remain comparable across
both corpora.

News prompts are phrased time-relative ("latest", "recently", "currently")
rather than pinned to a named event. The tradeoff is deliberate: an
event-specific prompt would trigger news retrieval more reliably but go
stale within weeks, which a fixed corpus cannot afford. All 10 stay inside
the corpus's existing theme (AI retrieval and search), preserving the
single-topic constraint the 2026-09-08 audit asked for.

## Gate

No cross-category comparison is reported until a category has **≥30
distinct observed URLs across ≥5 distinct prompts**. Below that, the tool
prints the counts and withholds the metrics. A category built from two
prompts describes those two prompts, not the category.

This is a coverage gate only. It is weaker than the citation study's gate
(`experiments/public-chatgpt-baseline/README.md`), which additionally
prescribes the significance testing and multiple-comparison correction for
its preregistered metrics. If this study ever reaches the point of
claiming a category difference is real rather than descriptive, it needs
an equivalent statistical treatment specified before the data is looked
at, not after.

## Metrics

Per category, over the distinct observed URLs, rendered in
`page_contents` mode (the representation the model reads) at
`targetWords: 170`:

* median total rendered words
* median chunk count
* median visible coverage of the first three chunks
* median content displacement words / ratio
* median first relevant chunk

The last three are anchor-derived and English-only (`lib/measure.mjs`), so
they are computed over the language-covered subset and the report carries
`anchor_metric_basis` — the size of that subset — alongside them. A
category dominated by non-English pages therefore cannot quietly look
sparse instead of uncovered.

`stock` vs. `page_contents` is not re-opened per category: that comparison
is already answered at population scale in
`benchmark/page-contents-vs-stock-full.md`. One fetch per URL, one mode.

## Running it

```bash
node bin/chatgpt-render-category-study.mjs \
  --observations experiments/public-chatgpt-baseline/observations.jsonl \
  --out experiments/results/category-study.json
```

Observations must be collected first, and **not on this server**: both
`scripts/chatgpt-search-runner-v2.mjs` and `scripts/chatgpt-search-auth.mjs`
require a visible browser (`headless: false`, and the runner additionally
`channel: 'chrome'`) plus a signed-in profile. The Hetzner box is headless
with no `DISPLAY` and no Playwright install. Collection is a workstation
task.

A synthetic smoke fixture (`experiments/fixtures/category-study-smoke.jsonl`)
exercises the rig end to end without observations. Its prompt-to-URL
pairings are invented, it is far below the gate by design, and it is
marked `_synthetic: true`. It is not observation data and must never be
reported as such.

## Interpretation boundary

A category difference found here describes the pages that were surfaced
for those prompts, at that time, in that UI configuration. It does not
establish why they were surfaced, that the renderer metric influenced
their selection, or anything about ChatGPT's internal retrieval. The
source material is explicit that the retrieval configuration is dynamic
(A/B assignment, model choice, reasoning-effort setting), so a later run
disagreeing with an earlier one is an expected outcome, not a
contradiction.
