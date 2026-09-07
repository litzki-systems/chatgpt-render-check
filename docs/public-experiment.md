# Public experiment plan

## Goal

Build an independent, reproducible dataset that links publicly observable ChatGPT citations with measured properties of the cited pages.

## Phase 1. Prompt set

Create a fixed set of 20 to 50 prompts across several information intents. Keep each prompt stable during a run.

Recommended groups:

* commercial comparison
* informational research
* product selection
* definition and explanation
* current events where source freshness matters

Avoid prompts whose answer is inherently tied to a single named website.

## Phase 2. Observation runs

For every prompt:

1. Run ChatGPT Search.
2. Record the exact prompt.
3. Record the observation timestamp.
4. Record every visible source URL.
5. Record source order when it is visible.
6. Record model or engine information when available.
7. Repeat the run on separate days.

The dataset should record what is visible to the researcher. It should not infer hidden retrieval events.

## Phase 3. Page snapshots

For every observed source URL:

1. Fetch the page.
2. Store the URL and fetch timestamp.
3. Run the current renderer.
4. Run the measurement layer.
5. Store the renderer configuration with the result.

Pages can change after the ChatGPT observation. Therefore the timestamp difference must remain visible in the dataset.

## Phase 4. Comparison

Compare pages that appear as visible sources against matched pages that do not appear as sources in the same topic and observation period.

Start with descriptive statistics. Do not build a score yet.

Questions to test:

* Does relevant content appear earlier on cited pages?
* Is content displacement lower on cited pages?
* Does the first three chunk coverage differ between groups?
* Do cited pages contain fewer navigation heavy structures after cleanup?
* Are the effects stable across page types?

## Phase 5. Intervention

Select a small number of pages under our control.

Create structurally different versions while preserving the substantive information. Examples include moving the value proposition, evidence, or product explanation earlier or later in the document.

Repeat the same prompt set over multiple runs.

A structural change that repeatedly changes observed citation behavior is much stronger evidence than a cross sectional correlation.

## Deliverables

The experiment should eventually produce:

1. `observations.jsonl` with raw public observations.
2. `rendered.jsonl` with deterministic renderer measurements.
3. A statistical comparison report.
4. A controlled intervention report.
5. A list of findings classified as observation, correlation, or causal evidence.

## Current stopping rule

Do not add an AI visibility score until the observational dataset shows a stable relationship worth testing. Do not claim causality until an intervention has been repeated.
