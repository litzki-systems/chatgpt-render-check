# Note on raw-observations.jsonl (Commit 301e330)

This observation batch (92 runs, 84 with usable sources, 8 empty due to isolated browser crashes during the run) was produced against the following state:

- Prompt catalog: v3 (30 prompts, 3 categories: informational, commercial, problem). The News category from v4 is NOT included.
- `search_activated` was hardcoded to `true` in the runner at the time of this run (fix landed later in commit a86cbca). The value in this dataset should not be treated as a reliable observation, only as a placeholder.
- Ran entirely without a ChatGPT login (public, unauthenticated access).

A full evaluation including the News category and a reliable `search_activated` value requires a new run on the current code (post a86cbca) with the v4 catalog.
