# ChatGPT Search Observation Capture

## Purpose

Collect a small, repeatable set of public ChatGPT Search observations that can later be joined to the renderer benchmark.

OpenAI documents that ChatGPT Search can reformulate a prompt into one or more targeted search queries and that responses may expose citations and a Sources panel. Search results and citations can be incomplete, outdated, or incorrect. This protocol therefore records visible outcomes rather than treating them as ground truth for the internal retrieval pipeline.

## Capture procedure

For each prompt in `prompts.jsonl`:

1. Start a fresh ChatGPT conversation.
2. Select Search explicitly when available.
3. Record the exact prompt.
4. Record the UTC timestamp.
5. Record the exact product or search mode visible in the UI.
6. Record locale when relevant.
7. Record every source URL visibly presented in the answer or Sources panel.
8. Record source position when the UI provides a stable order.
9. Preserve the exact URL shown by the UI.
10. Repeat the same prompt at least three times under the same conditions.

For every URL marked `cited: false`, record `candidate_basis`. This field states how the URL became an explicit comparison candidate. Examples include a URL visible in the Sources panel, a search result exposed by the UI, or another independently recorded result set. Simple absence of a citation is insufficient.

## Observation record

Minimal valid record:

```json
{"id":"obs-0001","observed_at":"2026-09-07T20:00:00Z","prompt":"...","url":"https://example.com/page","cited":true}
```

Recommended record:

```json
{"id":"obs-0001","prompt_id":"p001","observed_at":"2026-09-07T20:00:00Z","prompt":"...","product":"ChatGPT","mode":"search","observation_run":"run-001","locale":"en-US","url":"https://example.com/page","cited":true,"source_position":2,"notes":"URL shown in Sources panel"}
```

Example uncited comparison candidate:

```json
{"id":"obs-0002","prompt_id":"p001","observed_at":"2026-09-07T20:00:00Z","prompt":"...","product":"ChatGPT","mode":"search","observation_run":"run-001","url":"https://example.com/other-page","cited":false,"candidate_basis":"URL appeared in the visible Sources panel as a relevant link but was not cited in the answer."}
```

Validate observations before joining:

```bash
node bin/chatgpt-render-observation-validate.mjs \
  --file experiments/public-chatgpt-baseline/observations.jsonl
```

## Sampling strategy

Start with the 50 prompts in `prompts.jsonl`. Prioritize prompts that can produce multiple independent sources and that map to stable page types:

* informational
* commercial
* comparative
* navigational
* problem-oriented

The initial target is 50 prompts × 3 repetitions. More observations can be added without changing the schema.

## Reproducibility

Keep raw observations immutable. If an observation is corrected, append a new record and explain the correction in `notes`.

Store observation runs separately. Do not merge repeated answers into a single synthetic result.

## Privacy and security

Do not store account identifiers, cookies, session tokens, private exports, or personal conversation content in this repository.

## Renderer join and analysis

After capture, use the benchmark JSONL as the deterministic renderer side of the experiment:

```bash
node bin/chatgpt-render-join.mjs \
  --observations experiments/public-chatgpt-baseline/observations.jsonl \
  --benchmark experiments/results/tranco-74V6X-render.jsonl \
  --out experiments/public-chatgpt-baseline/joined.jsonl

node bin/chatgpt-render-observation-analysis.mjs \
  --file experiments/public-chatgpt-baseline/joined.jsonl \
  --out experiments/public-chatgpt-baseline/analysis.md
```

The joined file contains the original observation plus the renderer measurements available for the exact URL. It does not modify the raw observation file. The analysis compares only explicit cited and explicitly established uncited candidates.
