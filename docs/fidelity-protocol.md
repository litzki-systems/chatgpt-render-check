# Renderer fidelity protocol

Renderer fidelity — how closely this project's HTML → markdown → chunks
reconstruction matches what ChatGPT's retrieval pipeline actually produces —
is **open and unverified**. Nothing in this repository, including the
fingerprint-conformance check below, establishes that match. This document
describes the one test rig that measures it, and how to run it.

## What the fidelity rig checks, and what it does not

`bin/chatgpt-render-fidelity.mjs` compares this project's reconstruction
against a real ChatGPT-observed sample, if and only if you supply one. It
does **not**:

* confirm the fingerprint hypotheses from the secondary source (Peec AI
  infographic, attributed to Metehan Yesilyurt, posted 2026-09-07; no
  primary-source link is recorded in this repository — see README);
* establish citation probability or ranking impact;
* work at all without a real sample — its bundled fixtures are synthetic
  and exist only so the rig itself is exercised and testable, never as a
  substitute for real fidelity evidence.

For the narrower "do our fingerprint modes hit the eight infographic
markers on a synthetic fixture" check, use
`bin/chatgpt-render-fingerprint-conformance.mjs` instead (see README). That
tool compares output against **our own transcription** of the claimed
feature list — not against a real ChatGPT rendering. Its 8/8 for `mode:
'snippet'` and `mode: 'page_contents'`, and 4/8 for `mode: 'stock'`, says
the modes differ exactly where they were designed to (italic, image, link,
form input/button); it says nothing about whether any mode matches real
ChatGPT output.

**Which representation a sample belongs to matters here.** A sample
captured from a search-result record carries `【n†text】` citation anchors;
one captured from a fetched page does not (see README, "Two
representations of the same passage"). Comparing a reconstruction against
the wrong one produces a character-similarity penalty that is an artifact
of the representation mismatch, not a fidelity signal. Record which
representation a sample came from, and use `stripCitationAnchors()` from
`lib/render.mjs` to normalize when the two must be compared directly. Note
that the rig itself still reconstructs with `RECONSTRUCTION_MODE = 'stock'`
— neither fingerprint mode is wired into it yet.

## Building a sample

A sample is one JSON file:

```json
{
  "url": "https://example.com/page",
  "rendered_body": "<the text ChatGPT actually showed for this page, exactly as observed>",
  "chunks": [
    { "text": "<first chunk of that observed text>" },
    { "text": "<second chunk>" }
  ]
}
```

* `rendered_body` and `chunks[].text` must come from an actual ChatGPT
  Search observation of that URL (see
  `experiments/public-chatgpt-baseline/observation-capture.md` for the
  capture procedure) — not from this project's own renderer.
* Either add `"html_path": "/path/to/raw-page.html"` pointing at the raw
  HTML you captured alongside the observation, or omit it and the rig
  fetches `url` itself at run time (subject to the same fetch layer and
  robots.txt handling as the rest of the project — see README).

## Running it

```bash
node bin/chatgpt-render-fidelity.mjs --file sample.json
```

With no `--file`, the rig runs its two bundled **synthetic** fixtures
instead (clearly labeled as synthetic in their output) so the tool itself
stays exercised and testable without a real sample on hand:

```bash
node bin/chatgpt-render-fidelity.mjs
```

## Expected output

For each combination of `targetWords` (140/155/170/185/200) and
`countMode` (`markdown`/`plain`), the rig reports:

* normalized character similarity, reconstructed body vs. observed body;
* fraction of chunk boundaries that land at exactly the same position;
* median boundary-position deviation, in words;
* chunk count, this reconstruction vs. the observation.

The best-scoring combination is printed first, the full table of all ten
combinations below it. A single run is a single data point — it says
"this is how close the reconstruction came on this one sample", not "this
is the fidelity of the renderer" in general.

## Debug-header capture

`bin/sse-capture.mjs` and `bin/sse-extract.mjs` produce the real
ChatGPT-observed samples this rig compares against, instead of building
them by hand. This is the source of any fidelity number quoted for this
project: without it, "fidelity" would mean similarity to this project's
own synthetic fixtures, which is not a claim about real ChatGPT output.

**Source:** the technique — sending
`x-web-mobile-stream-debug-recording: 1` on the
`/backend-api/conversation` request — comes from a public LinkedIn
comment by Gokhan Yanar, posted on Metehan Yeşilyurt's post of
7 September 2026:
<https://www.linkedin.com/feed/update/urn:li:ugcPost:7502755977935478784/?dashCommentUrn=urn%3Ali%3Afsd_comment%3A%287502863821783453697%2Curn%3Ali%3AugcPost%3A7502755977935478784%29>.
It is documented here, not credited implicitly, because Yanar posted it
publicly and the origin belongs with the method.

**How it works:** `sse-capture.mjs` installs a `window.fetch` wrapper via
`page.addInitScript()` (not `page.route()`, which breaks the live
stream). The wrapper adds the debug header to conversation requests, then
`tee()`s the response body — one branch goes back to the page unchanged,
the other is read chunk-by-chunk and passed to Node through
`exposeBinding()`, which writes it raw to `captures/<timestamp>.sse`. It
also watches for a `data-web-mobile-stream-debug-upstream` DOM attribute,
which the source report did not manage to trigger; this project only
observes for it, it is not relied on.

`sse-extract.mjs` turns a raw `.sse` file into the sample shape this
rig's `--file` expects (see above). Field names in the debug stream are
not assumed — deliberately: `--inspect` mode parses the raw file's JSON
fragments and prints their structure so the field mapping is read off a
real capture, not guessed. Only after that does `--out` build the sample
JSON, using the mapping filled in from what `--inspect` showed.

**Retention scope:** this repository is private. This section documents
the method — with source and date — so that a quoted fidelity number
stays checkable: without it, nobody, including a reviewer such as
Metehan, could verify what the number is based on. That is a
documentation decision, separate from publication. If this repository is
ever made public, whether this section (and the header technique itself)
still belongs in it is a decision to make at that point, not one this
document makes in advance — the header may by then no longer work, and
wider circulation is exactly what would shorten that window while the
repo is private.

**Restraint:** at most one prompt every few minutes, no unattended
looping. `captures/` and `.auth/` are gitignored; nothing captured here
is committed.
