# Findings, consolidated

Internal reference document. Facts and exact numbers only, each traceable
to a specific script/commit in this repository. No claims beyond what is
directly measured here. Not a message to anyone — communication about any
of this happens outside this repository.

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

Overall: 438/502 (87%) of successfully-rendered domains show at least one
chunk-boundary word-offset difference between `stock` and `page_contents`
rendering of the same page. 371/502 (74%) show multi-chunk reassignment —
a chunk boundary moves where at least one mode produces more than one
chunk (content genuinely reassigned between chunks, not only a
single-chunk word-count change). 25/502 (5%) differ only in character
count with identical chunk boundaries. 39/502 (8%) are identical in both
respects.

The predictor is closer to binary than gradual. Splitting the lowest
link-density quartile (125 domains, `<a href>` count / stock-rendered
character length ≤0.00516) at exactly zero links:

| | n | boundary-shift |
|---|---:|---:|
| Exactly 0 links | 50 | 7 (14%) |
| >0 but ≤0.00516 density | 74 | 73 (99%) |

A single link is associated with near-certain (99%) boundary shift on this
population; the presence/absence of any link matters far more than its
density.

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

7 of 50 (14%) domains with exactly zero links still show a boundary shift.
All 7 are single-chunk in both modes (no multi-chunk reassignment):
`live.com`, `outlook.com`, `paypal.com`, `ack.de`, `tinyurl.com`,
`agoda.com`, `starlink.com`. Character-count deltas run in both directions
(`paypal.com`: +431 characters under `page_contents`; `live.com`: −65),
consistent with `page_contents`'s `[Input: ...]`/`[Button: ...]`
placeholder text sometimes exceeding, sometimes falling short of, what
`stock` renders for the same (often empty or JS-driven) form controls.
