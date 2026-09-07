# Observation dataset format

The dataset keeps public ChatGPT observations separate from renderer measurements.

Use JSON Lines. One observation per line.

## Required fields

```json
{
  "id": "obs-0001",
  "observed_at": "2026-09-07T20:00:00Z",
  "prompt": "Which project management tools are best for a small team?",
  "url": "https://example.com/page",
  "cited": true
}
```

## Recommended fields

```json
{
  "id": "obs-0001",
  "observed_at": "2026-09-07T20:00:00Z",
  "prompt": "Which project management tools are best for a small team?",
  "url": "https://example.com/page",
  "cited": true,
  "engine": "ChatGPT Search",
  "model": "unknown",
  "locale": "en-US",
  "observation_run": "run-001",
  "source_position": 2,
  "notes": "URL shown in Sources panel"
}
```

## Meaning of `cited`

`cited: true` means the URL was visibly presented as a citation or source for the observed answer.

`cited: false` can be used for a comparison URL only when the observation process establishes that the URL was considered as part of the same comparison. Do not create negative labels merely because a URL was absent from an answer.

## Provenance

Every observation should preserve enough information to reproduce the observation later. At minimum keep the prompt, date, URL, and a reference to the observation run.

Do not put private Peec exports, API credentials, cookies, or session tokens into this repository.

## Derived fields

The dataset processing command can add renderer measurements such as:

* total rendered words
* total chunks
* first relevant chunk
* content displacement
* content displacement ratio
* anchor coverage

These are measurements of the simulation. They are not ChatGPT visibility scores.

## Suggested file layout

```text
experiments/
  observations.jsonl
  rendered.jsonl
  README.md
```

Raw observations should remain immutable. Derived files should record the renderer configuration used to create them.
