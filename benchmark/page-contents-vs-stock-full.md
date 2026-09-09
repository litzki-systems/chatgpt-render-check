# stock vs. page_contents: full Tranco-74V6X-top1000 comparison

Status: full-width analysis of the dry run's question
(`dry-run/findings.md`). No decision is made here; the numbers stand on
their own for Thorsten to act on.

## Coverage

| | Domains |
|---|---:|
| Full Tranco-74V6X-top1000 list | 1,000 |
| ok in the original stock-mode benchmark (34161247425, 2026-09-07) | 572 |
| still ok when re-scanned for the dry run (two days later) | 486 |
| re-fetched for this run (never-ok originally + dry-run's 86 failures) | 514 |
| newly ok out of those 514 | 16 |
| **total ok, this dataset** | **502** |
| **total permanent failure, this dataset** | **498** |

486 of the 502 ok domains were reused directly from the dry-run cache — not
re-fetched. Only the 514-domain gap was fetched, once each, in this run.

### Permanent failures (both original attempt and this run's retry failed)

498 domains, by error category:

| Category | Count |
|---|---:|
| `dns` | 219 |
| `http_403` | 99 |
| `timeout` | 50 |
| `robots_disallowed` | 47 |
| `other` | 23 |
| `tls` | 23 |
| `http_404` | 21 |
| `empty_body` | 3 |
| `http_429` | 3 |
| `http_400` | 2 |
| `http_498` | 2 |
| `http_5xx` | 2 |
| `http_402` | 2 |
| `http_418` | 1 |
| `http_401` | 1 |

`dns` (219) dominates — most of the original 428 stock-benchmark failures
were domains that do not resolve as bare `https://domain/`, not sites that
reject this fetcher specifically. Full per-domain list with error category
and timestamp: `benchmark/full-scan-cache.jsonl`, rows with
`status: 'error'`.

## Boundary-shift result, full 502-domain population

| | n | boundary_shift | cosmetic | identical | multi-chunk reassignment |
|---|---:|---:|---:|---:|---:|
| **Overall** | 502 | 438 (87%) | 25 (5%) | 39 (8%) | 371 (74%) |

By link-density quartile (each quartile = 25% of the 502 domains, ranked by
`<a href>` count / stock-rendered character length):

| Quartile | n | density range | boundary_shift | cosmetic | identical |
|---|---:|---|---:|---:|---:|
| Q1 (lowest) | 125 | 0 – 0.00516 | 80 (64%) | 8 | 37 |
| Q2 | 125 | 0.00516 – 0.00913 | 121 (97%) | 4 | 0 |
| Q3 | 125 | 0.00915 – 0.01614 | 119 (95%) | 6 | 0 |
| Q4 (highest) | 127 | 0.01627 – 4.0 | 118 (93%) | 7 | 2 |

## This refines, and partly overturns, the dry run's quartile-correlation framing

The 40-domain dry-run sample showed a clean gradient — 80% boundary-shift
in its top-density quartile, 10% in its bottom. At full width, quartiles
Q2–Q4 all sit at 93–97%, and even Q1 is at 64%, not 10%.

The reason is visible in Q1 itself. It is not uniformly zero-density: only
50 of its 125 domains have exactly zero links, the rest have some (up to
0.00516). Splitting Q1 on that line is decisive:

| | n | boundary_shift | cosmetic | identical |
|---|---:|---:|---:|---:|
| Exactly zero `<a href>` count | 50 | 7 (14%) | 6 (12%) | 37 (74%) |
| Nonzero but low density (rest of Q1) | 74 | 73 (99%) | 1 | 0 |

**The predictor is not link density as a graded quantity — it is closer to
binary: whether the page has any links (or images, or non-empty form
controls) at all.** A single link is enough, on this data, to make a
boundary shift near-certain (99% at the low end of nonzero density). The
dry run's bottom-quartile sample happened to be drawn almost entirely from
the exactly-zero group (18 of 20 domains had density 0.0 — see
`dry-run/sample.json`), which is why it looked like a smooth quartile
gradient rather than the sharp zero/nonzero split the full population
shows.

74% of the full ok population (371/502) shows `multi_chunk_reassignment` —
a chunk boundary moving where at least one of the two modes produces more
than one chunk, i.e. content genuinely reassigned between chunks, not just
a single-chunk word-count change.

## The form-placeholder effect (dry-run side finding), full width

Among the 50 exactly-zero-link domains, 7 (14%) still show a boundary
shift: `live.com`, `outlook.com`, `paypal.com`, `ack.de`, `tinyurl.com`,
`agoda.com`, `starlink.com`. All 7 are single-chunk in both modes — none
involve multi-chunk reassignment. Character deltas vary in both
directions (`paypal.com`: +431 chars in `page_contents`; `live.com`: −65),
consistent with `page_contents`'s `[Input: ...]`/`[Button: ...]`
placeholders sometimes adding substantial text where `stock` renders an
empty or JS-driven form control as nothing at all — the same mechanism the
dry run identified on 2 domains, now confirmed on 7/50 (14%) of the
zero-link population it generalizes to.

## Files

* `01-fetch-remaining.mjs` — fetches the 514-domain gap, dual-renders each.
* `remaining-scan-cache.jsonl` — raw result for those 514 (16 ok, 498 error).
* `02-build-full-benchmark.mjs` — merges dry-run cache (486) + remaining (16)
  into the full dataset.
* `full-scan-cache.jsonl` — all 1000 domains, ok/error, both modes' metrics
  for the 502 ok rows.
* `page-contents-benchmark.jsonl` — page_contents-mode-only benchmark, same
  header+rows shape as the original stock artifact
  (`dry-run/source-tranco-74V6X-render.jsonl`). **Schema scope:** carries
  chunk count, chunk boundaries, word count (markdown/plain), and character
  count — the fields this task asked for — but not `anchorCoverage`,
  `meta_tags`, or `html_sha256`/`markdown_sha256`. Those come from
  `measureChunks()`/`extractMetaTags()` in the production pipeline
  (`bin/chatgpt-render-benchmark.mjs`), which this run did not re-invoke;
  doing so would have meant a third full fetch pass rather than reusing the
  dry-run cache as instructed. If a `measureChunks`-complete page_contents
  benchmark is wanted later, that is a `bin/chatgpt-render-benchmark.mjs
  --mode page_contents` run (the script does not currently take a `--mode`
  flag — out of scope here, not added).
* `03-full-width-diff.mjs` — computes the classification above.
* `full-comparison.jsonl` — per-domain diff detail for all 502 ok domains.
