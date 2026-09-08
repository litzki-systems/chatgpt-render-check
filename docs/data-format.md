# Observation dataset format

The dataset separates raw public ChatGPT observations from normalized source rows and renderer measurements.

Use JSON Lines. One normalized source observation per line.

## Required fields

```json
{
  "id": "obs-0001-source001",
  "observed_at": "2026-09-07T20:00:00Z",
  "prompt": "How does semantic search work?",
  "url": "https://example.com/page",
  "cited": true
}
```

## Citation states

`cited:true` requires positive answer side evidence captured before the Sources panel opened.

`cited:false` is valid only for a URL explicitly shown in the same Sources panel and carries `candidate_basis`.

A URL absent from the Sources panel is never assigned `cited:false`.

## Provenance

Preserve prompt identifier, category, timestamp, exact observed URL, observation run, source position, citation evidence and product mode when available.

The raw browser dataset remains immutable. Normalization can remove URL fragments and derive a canonical processing URL, while retaining the observed source URL in the raw record.

Never commit private account state, API credentials, cookies or session tokens.

## Derived renderer fields

Renderer measurements can add:

* total rendered words
* total chunks
* first relevant chunk
* content displacement words
* content displacement ratio
* visible coverage

These measurements describe the renderer simulation. They are not ChatGPT visibility scores.

## Primary statistical fields

The preregistered primary metrics are content displacement words, content displacement ratio, first relevant chunk, visible coverage of the first three chunks and total rendered words.
