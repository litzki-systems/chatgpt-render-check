# Note on raw-observations-batch1-v3-noretry.jsonl (Commit 301e330)

This document covers **batch 1 only** (92 runs, v3 catalog, no crash retry). It
was originally written against `raw-observations.jsonl` when that file held
only this batch; a second, unrelated diagnostic batch was later appended to
that same file under the same commit message by the runner's auto-sync
(no per-run output separation, no catalog-version check). The two batches
have since been split into separate files — this one is
`raw-observations-batch1-v3-noretry.jsonl`; the second is
`raw-observations-batch2-v3-retry-diagnostic.jsonl`, documented in
`README-batch2-v3-retry-diagnostic.md`. `raw-observations.jsonl` is kept as
the original combined file, superseded by the two split files above.

**Correction:** this batch's quality was originally described here as "84 with usable sources, 8 empty due to isolated browser crashes." That understated the failure rate roughly ninefold and mischaracterized it as isolated. The actual breakdown of the 92 runs:

| | Count |
|---|---:|
| `automation_error: true` (almost all `Target crashed`) | 75 |
| Completed without a thrown error, but `source_count: 0` | 8 |
| Produced at least one source | **9** |

Only 9 of 92 runs produced any source data. The 75 crashes are the dominant outcome, not an isolated one, and this run's data is not usable as a citation dataset in its current form. This was found while investigating a crash-retry fix for `scripts/chatgpt-search-runner-v2.mjs` — see that commit's message for the full breakdown, including why the 8 non-crashed empty runs are not one failure mode (some are genuine zero-source answers, not failures) and why no automated fix was attempted for them.

This batch was produced against the following state:

- Prompt catalog: v3 (30 prompts, 3 categories: informational, commercial, problem). The News category from v4 is NOT included.
- `search_activated` was hardcoded to `true` in the runner at the time of this run (fix landed later in commit a86cbca). The value in this dataset should not be treated as a reliable observation, only as a placeholder.
- Ran entirely without a ChatGPT login (public, unauthenticated access).
- Crash retry (see above) was not yet implemented at the time of this run.

A full evaluation including the News category, a reliable `search_activated` value, and the crash retry requires a new run on the current code with the v4 catalog.
