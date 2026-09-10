# Note on raw-observations-batch2-v3-retry-diagnostic.jsonl

This batch (90 runs) is a diagnostic test of the crash-retry fix landed in
commit `0ce8fd7` (`MAX_ATTEMPTS=2` in `scripts/chatgpt-search-runner-v2.mjs`).
It was run afterward, from a different machine (not this server), and pushed
by the runner's auto-sync directly onto `raw-observations.jsonl` under the
same commit message batch 1 used ("Record ChatGPT Search observations: batch
1-30", commit `8e3ce5c`) — appending to, rather than replacing or
distinguishing from, the existing 92-line batch 1. The runner does not check
whether it's appending to a dataset from a different run before committing;
see the "Runner fix" section below.

## Catalog: v3 content, not a v4 run

The terminal output for this run used v3-style IDs (`v030-run006`, etc.),
which was the first sign this wasn't a real v4 run despite the runner's
`--prompts` default now sitting next to a `prompts-study-v4.jsonl` file.
Checked directly against both catalog files:

- This batch covers only prompt IDs `v001`–`v030`, 3 runs each (90 total,
  numbered as runs 4–6, plus 2 of run 7 continuing on from batch 1's runs
  1–3).
- `prompts-study-v4.jsonl`'s first 30 entries (`v001`–`v030`) are
  **byte-identical** to `prompts-study-v3.jsonl` in full — same `id`,
  `category`, and `prompt` text for every entry. `v4` adds 10 new prompts
  (`v031`–`v040`) on top.
- None of those 10 new v4-only prompts appear anywhere in this batch.

Because the two catalogs are identical over the ID range this batch actually
used, and the runner's own default (`experiments/public-chatgpt-baseline/
prompts-study-v3.jsonl`, unless overridden with `--prompts`) points at v3,
there is no evidence — from the data or from the runner's default — that
this run drew from the v4 file, and even if it did, it never exercised any
v4-only content. **This was a v3-catalog run with the retry fix applied,
not a v4 run.** A full v4 evaluation (covering the News category and the new
prompts) is still outstanding.

## Crash-retry outcome

Every record either carries no attempt/error metadata (succeeded, on
whichever attempt) or, for a run that still failed after both attempts,
carries `automation_error: true`, `attempts: 2`, and the final `error`
message — this is how `scripts/chatgpt-search-runner-v2.mjs` records
outcomes (success path has no attempt-count field at all; only the
exhausted-retries failure path does, see `runObservation()`). That means a
run's attempt count is only visible in the data when it failed outright —
**whether a given success happened on the first try or was rescued by the
retry can't be reconstructed from this file**, since successes carry no
such marker.

What the data does show directly:

| | Count |
|---|---:|
| `automation_error: true` after 2 attempts (still failing after retry) | 46 |
| Succeeded, `source_count > 0` | 32 |
| Succeeded, `source_count: 0` (no error) | 12 |

This is a real improvement over batch 1, not a separate, worse result: batch
1 (no retry) had 75/92 (≈82%) failing with `automation_error`; batch 2 (with
the retry) has 46/90 (≈51%) still failing even after a second attempt. The
underlying crash rate was likely always this high — batch 1's original
README undercounted it (see the correction in `README-batch1-30.md` /
commit `0ce8fd7`) before the true 75/92 figure was established. What changed
between the two batches is the retry fix, which recovers some fraction of
crashes but still leaves a majority-adjacent failure rate; it did not make
the underlying crash rate worse. 51% is still high enough that a page-load
or context-level fix (not just a same-attempt retry) is likely needed before
a real v4 run.

**This corrects the figures given in the original task brief for this
batch** ("46/90 hit at least one crash, 40 rescued, 6 failed permanently").
The data shows 46/90 permanently failing even after the retry — not 6 — and
does not contain the information needed to say how many of the remaining 44
successes were first-try versus rescued, since the runner doesn't record
that distinction on success. Either the brief's numbers came from a
different source (e.g. the live terminal log of the run, not yet found on
this server) or they don't hold against this file as committed; flagging
rather than adjusting the file to match.

## The 12 zero-source, non-error runs

Cross-checked against the same criteria used for batch 1's 8 zero-source
runs (see `README-batch1-30.md` / commit `0ce8fd7`'s message: mid-stream
capture (`"läuft"`), a second failed turn (`"Verbindung nicht möglich"`),
boilerplate-only capture with no answer, or a genuine complete answer):

- **9 are genuine complete answers with zero sources** — legitimate
  observations, matching the pattern of batch 1's 4 legitimate cases (long,
  substantive answer text, including inline citation markers such as
  "W WebAIM" or a closing "Quellen" section — batch 1 already established
  that this pattern counts as a complete, legitimate answer, not an
  extraction failure).
- **2 are unresolved failures**: `v002-run005` and `v029-run006` both
  captured only the UI's fixed disclaimer/footer text ("ChatGPT ist KI und
  kann Fehler machen. / Websuche / Mit ChatGPT chatten") with no actual
  answer body — the same boilerplate-only pattern as batch 1's 1 case
  (`v018-run002`).
- **1 is ambiguous and not classified**: `v021-run004` has substantial,
  real answer content with inline citation markers, but the captured text
  cuts off mid-sentence ("Reranker/context builder: 'Documents" ...) before
  reaching a source list or the closing disclaimer content batch 1's
  "genuine" cases show. It doesn't match any of batch 1's established
  categories (not `"läuft"`, not `"Verbindung nicht möglich"`, not
  boilerplate-only, not clearly complete). Rather than force it into one of
  those buckets, or invent a new one from a single example, it's left
  unclassified here.

None of batch 1's `"läuft"` mid-stream or `"Verbindung nicht möglich"`
second-turn-failure patterns appear in this batch's 12 zero-source records.

## Runner fix landed with this batch

The retry logic itself (commit `0ce8fd7`) is the reason this batch exists as
a diagnostic. It retries a crashed run once, opening a fresh page in the
same worker context per attempt, and records `attempts: 2` +
`automation_error: true` only if both attempts fail. See that commit's
message for the full rationale, including why the pre-existing (non-crash)
zero-source failure modes are out of scope for that fix.
