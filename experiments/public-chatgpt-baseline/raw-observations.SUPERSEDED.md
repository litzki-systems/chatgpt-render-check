# raw-observations.jsonl — superseded

This file combines two separate runs that were pushed to Git under the same
commit message ("Record ChatGPT Search observations: batch 1-30"), because
the runner always appends to this filename and auto-commits/pushes without
checking whether the existing tail came from a different run:

- lines 1–92: batch 1, v3 catalog, no crash retry (commit `bc4807d`)
- lines 93–182: batch 2, v3-content diagnostic run with the crash-retry fix
  applied (commit `8e3ce5c`, landed from a different machine)

The two batches are split, verified lossless against this file (diff-clean),
into:

- `raw-observations-batch1-v3-noretry.jsonl` — see `README-batch1-30.md`
- `raw-observations-batch2-v3-retry-diagnostic.jsonl` — see
  `README-batch2-v3-retry-diagnostic.md`

Use the split files for analysis. This combined file is kept only as the
original archival record of what was actually committed.
