# Findings, consolidated

Sections 1–6 are an internal reference record: facts and exact numbers
only, each traceable to a specific script/commit in this repository, no
claims beyond what is directly measured here. Section 7 is different in
kind — it records a project-scope decision that is meant to be shared with
Metehan directly, not just kept as an internal note; see that section for
why.

In order: (1)–(2) check the two worked examples from the secondary source's
own multiplier description against this project's reconstruction — one
resolves, one doesn't; (3) confirms the two-representation renderer doesn't
break chunk boundaries; (4) is the main result, run across the full
1,000-domain benchmark population; (5) records a hard limit of the
observation channel, not a gap in effort; (6) is a secondary effect found
while investigating (4); (7) explains why the companion retrieval-
observation track (a separate piece of this project) is not being
pursued further, and closes with an open research direction that Metehan
can pursue independently if he finds it useful.

Source posts: [part 1](https://www.linkedin.com/posts/metehanyesilyurt_chatgpt-retrieval-system-leak-alert-ugcPost-7502755977935478784-xcpd/)
(chunking/html2text observation, referenced in findings 3–4, 6) and
[part 2](https://www.linkedin.com/posts/metehanyesilyurt_chatgpt-retrieval-system-leak-alert-part-ugcPost-7503484262952693760-SvQf/)
(chunk scoring/normalization observation, referenced in findings 1–2, 5).

## 1. The web-example multiplier "drift" resolves to one reading of the source, not the formula

Source: `lib/normalize-scores.mjs`, `docs/score-normalization.md`,
`tests/normalize-scores.test.mjs`. Commit `62014aa`.

The secondary source quotes its own worked web example (SoundGuys article,
raw scores `0.9816903471946716, 0.9936593174934387, 0.9983865022659302`)
twice, with two different sets of scaled values:

| Reading | Scaled values quoted | Worst deviation from `raw_i / max(raw) * 1.0` | Within 6-decimal rounding |
|---|---|---:|---|
| A | 0.983294, 0.995270, 1.000000 | 1.7e-5 | no |
| B | 0.983277, 0.995265, 1.000000 | 1.8e-7 | yes |

Reading B is reproduced by a single constant multiplier
(`1.001616105316` = `1.0 / 0.9983865022659302`) to within the rounding
implied by its own six quoted decimal places.

Reading A cannot be produced by any single multiplier. Its per-element
implied multipliers are `1.001633563`, `1.001620961`, `1.001616105` —
exactly the three values the source describes as unresolved "drift".

## 2. The news-example multiplier target (0.5) is not reproduced

Source: same files as (1).

| Chunk | Raw | Predicted (`raw / max(raw) * 0.5`) | Observed | Deviation |
|---|---|---|---|---:|
| 0 | 0.949978 | 0.500000 | 0.500000 | 0 |
| 1 | 0.940083 | 0.494792 | 0.494797 | 5.0e-6 |
| 2 | 0.855529 | 0.450289 | 0.450341 | 5.2e-5 |

Given the raw values are quoted to 6 decimal places, the maximum deviation
that input-rounding alone can explain is ~1.0e-6. The observed deviations
are ~5x and ~52x that bound. `raw / max(raw) * 0.5` alone does not describe
this example.

A 2-parameter affine fit (`observed ≈ 0.525774 · raw + 5.263e-4`) matches
all three points to ≤2.5e-7, but 3 points against 2 free parameters is not
a meaningful confirmation of anything; recorded as an open lead, not a
result.

## 3. Two distinct text representations of one passage, both reconstructed

Source: `scripts/html2text_render.py`, `lib/render.mjs`. Commit `62014aa`.

The renderer now produces three modes: `stock` (unmodified html2text),
`snippet` (search-result representation — links as `【n†text】` citation
anchors), and `page_contents` (fetched-page representation — same as
`snippet` with the anchor wrapper stripped, anchor text kept as plain
text).

Stripping the anchor wrapper changes character count but not word count —
the wrapper carries no surrounding whitespace — and therefore does not move
chunk boundaries. Verified directly: a 40-link synthetic fixture produces
identical chunk boundaries with and without the anchor wrapper, under both
word-counting modes (`markdown` and `plain`). Asserted in
`tests/render.test.mjs`.

## 4. stock vs. page_contents: chunk-boundary impact across the Tranco-74V6X-top1000 population

Source: `dry-run/findings.md` (40-domain sample), `benchmark/page-contents-vs-stock-full.md` (full 502-domain population).

Population: 502 of the 1000 Tranco-74V6X domains rendered successfully
(486 reused from a same-day re-scan of the original stock benchmark's 572
ok domains; 16 newly fetched from the 514-domain gap; 498 domains failed
both the original attempt and a retry — `dns` 219, `http_403` 99,
`timeout` 50, `robots_disallowed` 47, others smaller).

Chunking: `targetWords: 170`, paragraph-preferring, matching the original
benchmark's `chunk_words: 170`.

Overall: 365/502 (73%) of successfully-rendered domains show at least one
*inner* chunk-boundary word-offset difference between `stock` and
`page_contents` rendering of the same page. 98/502 (20%) differ only in
character count or total word count with every inner boundary intact, 73 of
those in total word count. 39/502 (8%) are identical in both respects.

**Correction, 2026-09-27 — what counts as a boundary shift (this supersedes
the 87%/92% figures below).** `boundaries_markdown` and `boundaries_plain` are
arrays of *cumulative* word offsets, one entry per chunk, so the **final entry
is the page's total word count, not a boundary between two chunks**. The
classification in `benchmark/03-full-width-diff.mjs` compared the arrays in
full. A page whose total rendered word count changed by a single word was
therefore counted as a chunk-boundary shift — including pages rendered as one
single chunk, where the array contains nothing *but* the total and no inner
boundary exists at all. 65 of the 438 were single-chunk in both modes.

Comparing `boundaries_*.slice(0, -1)` instead: **365/475 (77%)** of the
non-empty cohort, 365/502 (73%) of the full ok population. 73 rows move from
`boundary_shift` to `cosmetic`; they are counted separately as
`total_words_shift_only` so the earlier reading stays reproducible rather than
vanishing. `multi_chunk_reassignment` now coincides with `boundary_shift` by
construction (an inner boundary presupposes more than one chunk), and the
script asserts that identity.

**The sharper statement, and the one worth citing.** A single-chunk page cannot
exhibit the effect at all, so the unconditional rate mixes two different
things. Restricted to domains with more than one chunk in at least one
representation:

| | n | inner shift | share |
|---|---:|---:|---:|
| `countMode: 'markdown'` | 376 | 363 | **96.5%** |
| `countMode: 'plain'` | 373 | 362 | **97.1%** |

Both denominators are identical for the full ok population and the non-empty
cohort, since a zero-chunk rendering is never multi-chunk. Together with the
22.4% of pages that render below 170 words (`zahlenblatt.md` figure 8), the
finding reads: *once a page is long enough to be chunked at all, the two
representations almost never agree on where the cuts fall.* That is a stronger
claim than the 92% ever was, and it does not depend on the total-word-count
artifact. Emitted as `inner_shift_among_multi_chunk`.

**Correction, 2026-09-26 — 87% is a floor, not the cleanest figure.** The
502-domain population is defined by `status === 'ok' && stock.char_length > 0`,
which is weaker than this project's own cohort definition in
`docs/data-quality-audit.md`: that document excludes a rendering of zero
*words* as an "empty render". 27 of the 502 rows render to zero chunks in
**both** modes (`char_length === 1`, `total_chunks === 0`) — `dzen.ru`,
`tiktok.com`, `roblox.com`, `spotify.com`, `msn.com`, `yandex.ru` and 21
others. There is nothing to compare on those pages, yet they sit in the
denominator, and all 27 count as `identical`. On the 475 domains that render
non-empty in at least one mode, the boundary-shift figure rises. As
originally published that read **438/475 (92%)**; under the corrected
inner-boundary definition above it is **365/475 (77%)**, with `cosmetic` at 98
and `identical` at 12. The cohort point stands independently of the definition
point: both are emitted by `benchmark/03-full-width-diff.mjs` (`overall` and
`non_empty_cohort`), so either population can be cited knowingly. The 27 rows are **not** deleted from
`full-comparison.jsonl` — they are real measurements of real fetches.

Two domains render empty in exactly one mode and are deliberately kept in the
cohort, because a mode producing text where the other produces none is a
finding rather than a missing measurement: `agoda.com` (stock 1 character /
0 chunks, `page_contents` 249 characters / 1 chunk — its `[Input: …]`
placeholders are the only text, see finding 6) and `youku.com` (the reverse:
stock 241 characters, `page_contents` empty).

The predictor is closer to binary than gradual. Splitting the lowest
link-density quartile (125 domains, `<a href>` count / stock-rendered
character length ≤0.00516) at exactly zero links:

| | n | inner boundary shift | total-words-only |
|---|---:|---:|---:|
| Exactly 0 links | 50 | **0 (0%)** | 7 |
| >0 but ≤0.00516 density | 75 | 60 (80%) | 13 |

Corrected 2026-09-27: the table previously read `50 | 7 (14%)` and
`75 | 73 (97%)`. The correction sharpens this split rather than softening it —
**zero links now means zero inner boundary shifts**, while a single link takes
the rate to 80% at the very bottom of nonzero density. All 7 zero-link cases
were total-word-count-only (see finding 6), as were 13 of the 73 nonzero-link
cases. The presence/absence of any link matters far more than its density.
`adobe.io` (rank 175, density 0.005160684963640629 — exactly the Q1 upper
bound) and `cloudflareinsights.com` are among the nonzero-link `cosmetic` rows;
an earlier version of this table stated `74 | 73 (99%)`, which dropped
`adobe.io` and left the two halves summing to 124 against a stated quartile
size of 125. The split is reproducible from `q1_zero_vs_nonzero_links` in
`benchmark/03-full-width-diff.mjs`.

## 5. Structural limit: pre-indexed vs. fresh fetch is not reachable with this method

Source: `docs/prompt-category-study.md`.

The open question of whether retrieval follows a pre-indexed ("labrador")
or fresh-fetch path, and whether that varies by prompt type, **cannot be
answered by anything in this repository**, and this is recorded rather
than worked around.

The distinguishing signature is whether raw chunk scores from the
search-result record are carried into the fetched-page record and
rescaled. Those scores appear only in the debug SSE stream. The public
ChatGPT UI — the only source this project observes — shows which sources
were used, not how they were scored or whether they were already indexed.
No amount of prompt-catalog or renderer work changes that: it is a limit
of the observation channel, not of effort spent.

The same limit applies to the news scaling target in (2). Confirming or
refuting the 0.5 value requires the same unreachable scores, so the news
prompt category added to the study corpus does **not** test it.

The debug-SSE path that would reach these values exists in the repository
(`bin/sse-capture.mjs`) but has never been run, is not validated, and
depends on a header that may no longer work. It is a deliberate non-goal
at present, not a pending task.

## 6. Form-placeholder effect on zero-link pages

Source: `dry-run/findings.md`, `benchmark/page-contents-vs-stock-full.md`.

**Reinterpreted, 2026-09-27: the effect is real, but it moves no chunk
boundary.** 7 of 50 (14%) domains with exactly zero links differ in total
rendered word count: `live.com`, `outlook.com`, `paypal.com`, `ack.de`,
`tinyurl.com`, `agoda.com`, `starlink.com`. Under the corrected
inner-boundary definition **none of them is a boundary shift** —
`zero_link_boundary_shifts.count` is 0 and all 7 sit under
`total_words_shift_only_domains`. The word-offset arrays show why:

```
live.com      [1]   → [2]        outlook.com  [1]   → [2]
paypal.com    [24]  → [37]       ack.de       [160] → [161]
tinyurl.com   [2]   → [3]        starlink.com [18]  → [19]
agoda.com     []    → [4]
```

Six are single-chunk on both sides in both countModes, so the array holds
nothing but the total word count. `agoda.com` is a rendering appearing where
the other mode produced none (0 chunks → 1). None of the seven is multi-chunk
in either representation.

Character-count deltas still run in both directions (`paypal.com`: +431
characters under `page_contents`; `live.com`: −65), consistent with
`page_contents`'s `[Input: ...]`/`[Button: ...]` placeholder text sometimes
exceeding, sometimes falling short of, what `stock` renders for the same
(often empty or JS-driven) form controls. That mechanism holds. What cannot be
claimed for it any more is chunk-boundary impact: these pages are far short of
the 170-word chunk threshold (`ack.de` comes closest at 160 → 161), so
placeholder text has no boundary to move. If form-control rendering matters
for retrieval, it matters through the *text* a chunk contains, not through
where chunks are cut.

## 7. Closing the retrieval-observation track

This project has two layers (see the main `README.md`): a **rendering
layer** (findings 1–6 above — how a page's text and chunk structure change
once it's reconstructed the way ChatGPT is reported to hold it) and a
**retrieval-observation layer** (a browser-automation runner recording
which domains get cited for a fixed prompt set, at small scale, without
authentication). Both were built. Only the first is being carried forward
from here.

### Why the retrieval-observation track stops

The retrieval-observation layer was meant to answer "which domains get
cited for which prompt type." That question is already answered, at a scale
this project cannot approach, by Peec AI's own dataset — Metehan's
employer has analyzed roughly **30 million citations** across ChatGPT,
Google AI Mode, Gemini, and Perplexity (March 2026 snapshot), and
comparable scale exists elsewhere (Profound, 680M+ citations; Semrush,
230,000 prompts; Ahrefs and others). This project's observation runner,
even with the crash-retry fix working, tops out around 40–90 unauthenticated
runs per batch with a still-high failure rate (see
`experiments/public-chatgpt-baseline/README-batch2-v3-retry-diagnostic.md`
— 46/90 automation failures even after retry). No realistic amount of
further work on that runner closes a gap measured in orders of magnitude
against Peec AI's own numbers. It's a slightly self-deprecating point to
put in writing, but it's the honest one: this repository's retrieval-
observation approach cannot out-produce data his own company already has.

The v4 prompt catalog run (`experiments/public-chatgpt-baseline/prompts-study-v4.jsonl`), the prompt-category rendering study module
(`bin/chatgpt-render-category-study.mjs`, `docs/prompt-category-study.md`),
and any further scaling of `scripts/chatgpt-search-runner-v2.mjs` stay in
the repository as documented, functional research history. They are not
being scaled further.

### What remains distinct

Findings 1–6 remain unaffected. They concern what happens to a page's
content *after* it has already been selected as a source: chunk boundaries,
score normalization, citation-anchor handling, and the rendering mechanics
that the large citation-frequency datasets do not expose. That's the
project's distinct contribution as currently supported by its evidence.

### This repository is a research gift, with no return requested

The repository is offered to Metehan as a standalone research gift. It
carries **no request for SSE data, access, collaboration, feedback,
attribution, reciprocal work, or any other return**.

Everything needed to continue the research independently is already in the
repository: the renderer, measurement code, benchmark, tests, methodology,
results, and the documented evidence boundaries. Metehan can fork it, run
it against his own data if he has data that makes the question testable, or
ignore this line of research entirely. The project remains useful as a
standalone reproducible artifact either way.

### Optional independent validation

The current simulation produces a specific open question: do the
**boundary-shift finding** (73% of the full ok population, 77% of the
non-empty cohort — see finding 4) and the link-presence effect also appear in
real ChatGPT retrieval records?

A future researcher with access to real SSE captures could test that
independently by comparing the captured `snippet::parts` and
`page_contents` records against the renderer in this repository. The
repository contains the code required for that comparison. No data needs
to leave the researcher's environment, and no response or collaboration is
expected from the repository author.

That validation would establish whether the observed boundary shift and
link-presence effect survive contact with real captures or instead reflect
an artifact of the simulation. It remains an open research question, not a
request for assistance.
