# Public ChatGPT citation baseline

This experiment creates a small, reproducible prompt corpus for observing publicly visible ChatGPT Search sources.

## Research question

Do pages that ChatGPT visibly cites show different structural characteristics in our renderer simulation than comparable pages that appear in the search result set but are not cited?

## Important boundary

The prompt corpus is experimental input. A prompt alone does not produce ground truth. Each observation must record the exact date, model or product mode when known, prompt, visible source URLs, citation state, and the observation context.

The renderer output remains a simulation. A correlation between renderer measurements and citation outcomes does not prove that the renderer represents ChatGPT's internal retrieval pipeline. Causal claims require controlled intervention.

## Observation protocol

For each prompt:

1. Run the prompt in a fresh ChatGPT conversation with web search enabled.
2. Record the exact prompt and observation timestamp.
3. Record every visible source URL available in the response's Sources or citation UI.
4. Record the cited or visibly referenced URLs separately from other search results.
5. Record the product mode or model when the interface exposes it.
6. Preserve the source URL exactly as displayed before normalization.
7. Feed observed URLs into `chatgpt-render-check`.
8. Store the renderer measurements beside the observation.

Repeat each prompt on at least three separate runs before drawing a prompt-level conclusion. Keep runs separated in time so that transient result changes become visible.

## Suggested observation record

```json
{
  "prompt_id": "p001",
  "prompt": "What is the difference between retrieval augmented generation and fine tuning?",
  "observed_at": "2026-09-07T00:00:00Z",
  "product": "ChatGPT",
  "mode": "search",
  "run": 1,
  "sources": [
    {
      "url": "https://example.com/page",
      "cited": true,
      "position": 1
    }
  ]
}
```

## Analysis stages

### Stage A: citation association

Compare renderer measurements for visibly cited URLs against observed source URLs that were present but not cited, where such a control set is available.

### Stage B: structural displacement

Test whether cited pages place relevant semantic anchors earlier in the simulated representation.

### Stage C: repeated observations

Measure whether the same page remains cited across repeated runs and whether renderer measurements remain stable.

### Stage D: intervention

Change the structure of a controlled page while preserving its substantive content. Repeat the same prompt set and compare citation outcomes before and after the change.

## External research context

Several public 2026 studies already separate retrieval from citation and report that most retrieved pages are not ultimately cited. These studies provide hypotheses and methodological context. They do not provide the raw observations used by this repository.

A recent public study reports 15,000 prompts, 43,233 fan-out queries and 548,534 retrieved pages, with cited and seen-but-not-cited URLs captured separately. Its authors explicitly distinguish retrieval from citation and state that causal claims require intervention. See the research source cited in the project notes.

OpenAI's current documentation confirms that ChatGPT Search may rewrite a user prompt into one or more targeted searches and that responses can include citations and a Sources view. Search results can change and may be incomplete or incorrect.
