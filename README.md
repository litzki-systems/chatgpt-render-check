# chatgpt-render-check

This repository is an independent attempt to reproduce and verify how ChatGPT restructures a web page's text once that page has been selected as a retrieval source — chunk boundaries, text representation, citation-anchor handling. It was built in direct response to Metehan Yesilyurt's (Peec AI) two-part "ChatGPT retrieval system LEAK" series on LinkedIn: [part 1](https://www.linkedin.com/posts/metehanyesilyurt_chatgpt-retrieval-system-leak-alert-ugcPost-7502755977935478784-xcpd/) (chunking/html2text observation) and [part 2](https://www.linkedin.com/posts/metehanyesilyurt_chatgpt-retrieval-system-leak-alert-part-ugcPost-7503484262952693760-SvQf/) (chunk scoring/normalization observation). Nobody here has access to ChatGPT's internal implementation, so everything below is a **simulation** built from that secondary source and tested against it, not a verified specification. A separate, smaller track attempted to observe real ChatGPT citation outcomes directly; it produced working code but is currently paused (see "What's in here" below).

## Start here

**The best place to start is [`docs/findings-for-metehan.md`](docs/findings-for-metehan.md).** It's the primary deliverable of this project: a consolidated, numbered account of every finding, each traceable to a specific script and commit, closing with the reasoning behind pausing the retrieval-observation track and an open suggestion for Metehan.

### The core result, in short

Rendering the same page two different ways — as the fetched-page representation ChatGPT is reported to read (`page_contents`) versus a plain unmodified baseline (`stock`) — changes where chunk boundaries fall for most pages long enough to be chunked. Across the 502 domains that rendered successfully from the 1,000-domain Tranco-74V6X benchmark, 365 (73%) show at least one inner chunk-boundary shift between the two representations; over the 475 that render non-empty in at least one mode, 365 (77%). The sharpest form of the finding is conditional, since a page that fits in a single chunk has no boundary to move: among the domains with more than one chunk in at least one representation, **363 of 376 (96.5%) shift in `markdown` counting mode and 362 of 373 (97.1%) in `plain`**. The strongest predictor found isn't link *density* but simple link *presence*: pages with zero links never shift (0 of 50), while pages with even one link usually do (60 of 75, 80%) at the very bottom of nonzero density. Full breakdown, methodology, and caveats in `docs/findings-for-metehan.md`, section 4 — including a dated correction (2026-09-27) to an earlier, higher figure of 87%/92%, which counted a change in a page's total word count as a chunk-boundary shift.

## What's in here

- **Renderer & normalization** — `lib/render.mjs`, `lib/normalize-scores.mjs`, `docs/score-normalization.md`. Reconstructs the three text representations (`stock`, `snippet`, `page_contents`) and the chunk-score rescaling described by the secondary source. This is the active, complete part of the project.
- **Full benchmark** — `benchmark/`, `experiments/tranco-74V6X-top1000.csv`. The 1,000-domain Tranco population the core result above is measured against.
- **Observation-runner track** — `scripts/chatgpt-search-runner-v2.mjs`, `experiments/public-chatgpt-baseline/`. Browser automation that records real, public ChatGPT Search citations for a fixed prompt set. It works (crash-retry fix included), but scaling it up further is **paused**: the question it targets — which domains get cited for which prompt type — is already answered at a scale this project can't approach by Peec AI's own ~30M-citation dataset. The full reasoning is in `docs/findings-for-metehan.md`, section 7; status notes are also left in place throughout `docs/observation-study.md`, `docs/public-experiment.md`, and `experiments/public-chatgpt-baseline/README.md`.

## What this project is

This project reconstructs an observed retrieval representation of a web page. The current pipeline is:

```text
HTML
  ↓
structural cleanup
  ↓
html2text
  ↓
paragraph based chunks
  ↓
measurements
```

It is a **simulation**, not an inside view of ChatGPT. We do not have access to ChatGPT's internal retrieval implementation.

The original renderer was built from a **secondary source**: a Peec AI infographic/control observation attributed to Metehan Yesilyurt, posted 2026-09-07 ([part 1](https://www.linkedin.com/posts/metehanyesilyurt_chatgpt-retrieval-system-leak-alert-ugcPost-7502755977935478784-xcpd/)). That observation suggested that `html2text` was the closest match among tested parser fingerprints, that common structural containers were removed before rendering, that the resulting text was divided into blocks of roughly 170 words, and eight further fingerprint markers (bullet, rule, table separator, heading, italic, image, link, form input/button — see the renderer modes below). Those observations remain hypotheses, not a verified ChatGPT specification. They are deliberately exposed as configuration rather than treated as a specification.

## Two representations of the same passage

A follow-up report from the same source ([part 2](https://www.linkedin.com/posts/metehanyesilyurt_chatgpt-retrieval-system-leak-alert-part-ugcPost-7503484262952693760-SvQf/), 2026-09-09, also second-hand and also unverified here) describes ChatGPT holding **two different text representations of one passage**, and the renderer models both:

| Mode | Represents | Links appear as |
|---|---|---|
| `stock` | neither; unmodified html2text baseline | `[text](url)` |
| `snippet` | the search-result record (`snippet::parts`) | `【n†text】` |
| `page_contents` | the fetched page the model reads (`page_contents`) | `text` |

Seven of the eight fingerprint markers belong to the html2text step and are shared by both representations. Only the link differs: the report describes the `【n†...】` citation-anchor wrapper as present in the search-result record and stripped in the fetched-page record, leaving the anchor text as plain prose.

The wrapper carries no surrounding whitespace, so removing it changes the character count but not the word count. One shared chunker is therefore correct for both representations, and `tests/render.test.mjs` asserts that chunk boundaries do not move when anchors are stripped. This is consistent with the report's observation that chunk order and count matched between the two records for all 76 pre-indexed pages it examined, though that consistency is not evidence that the reconstruction is correct.

Note that the measurement chain (`chatgpt-render-benchmark`, `-measure`, `-dataset`) and the fidelity rig currently run on `stock`, not on either fingerprint mode. Existing benchmark figures therefore describe the `stock` reconstruction.

Links to both posts are given above (in "What this project is"). Attribution is stated as given in those posts; the posts' content has not been independently verified against ChatGPT's actual implementation, and no claim is made beyond "this is what the secondary source is reported to say."

**Renderer fidelity (how closely the reconstruction matches real ChatGPT output) is open and unverified.** Two different, non-interchangeable tools exist:

* `bin/chatgpt-render-fingerprint-conformance.mjs` checks whether the fingerprint modes' output matches **our own transcription** of the eight-feature list above, on a synthetic fixture. It reports `snippet` and `page_contents` at 8/8 and `stock` at 4/8 — stock genuinely fails italic, image, link, and form-input/button, which is exactly the gap the fingerprint modes were built to close. The link feature is scored against the target for the representation each mode produces; the other seven use one shared pattern across both. **This is a self-consistency check against our transcription of the secondary source's claims, not a comparison against real ChatGPT output** — no actual ChatGPT rendering is involved in this tool.
* `bin/chatgpt-render-fidelity.mjs` (see `docs/fidelity-protocol.md`) is the tool that compares reconstructed output against a **real observed ChatGPT sample**, when one is supplied. Only this second tool speaks to actual fidelity; its bundled fixtures are synthetic and exist solely to keep the rig itself exercised, not as fidelity evidence.

Do not read the 8/8 conformance score as a fidelity number.

## Why this matters

The project has two separate research layers.

### Renderer layer

The renderer asks:

> Given the current reconstruction hypothesis, what text representation and chunk structure does this URL produce?

### Observation layer

The experiment asks:

> Do measurable properties of that representation differ between pages that ChatGPT publicly cites and comparable pages that it does not cite?

The second question is the research direction. It can be investigated with public observations and does not require access to Peec's private dataset.

OpenAI documents that ChatGPT Search can return citations and that users can inspect cited sources. OpenAI also notes that search results and citations can be incomplete, outdated, or incorrect. Therefore this project treats citations as observable outcomes, not as complete evidence of internal retrieval.

## Current measurements

`chatgpt-render-measure` calculates:

* total rendered words
* total chunks
* coverage of the leading chunks
* semantic anchor positions
* first relevant anchor
* content displacement in words
* content displacement ratio
* anchor coverage in the leading chunks

The semantic anchors are heuristics. They are measurement aids, not a semantic model of ChatGPT. The Evidence anchor requires explicit evidence language or a constrained measured quantity pattern. Years and version numbers alone do not count as evidence.

**Anchor coverage is English-only.** All anchor patterns in `lib/measure.mjs` are English phrases. Pages in other languages are not meaningfully measured by this heuristic — they are reported as "language not covered", not as a genuine zero/absence result. Do not read a non-English page's low anchor coverage as evidence of anything.

No AI visibility score is produced.

No citation probability is produced.

No claim is made that the leading chunks are the only content available to a model.

### meta_tags layer

Every render also extracts the page's raw `<meta>` tags, in document order, as `{name, value}` pairs (`lib/render.mjs#extractMetaTags`). `bin/chatgpt-render-meta-tags.mjs` aggregates per-field frequency across a benchmark run. Where the Peec AI infographic gives a comparison number for a field, it is placed alongside; where it does not, the column reads "not available" rather than a guess — see the secondary-source caveat above.

## Benchmark corpus

The benchmark uses the fixed **Tranco list 74V6X**, generated on **06 September 2026**. The snapshot aggregates the Crux, Farsight, Majestic, Radar, and Umbrella lists over 08 August 2026 to 06 September 2026 and combines them using the Dowdall rule. Only pay-level domains were retained by Tranco. Our benchmark is the first 1,000 domains of that 1,000,000-domain snapshot.

The source snapshot remains a local benchmark artifact rather than a repository copy. The repository contains the deterministic extraction script and records the exact permanent source. The supplied full snapshot used for this benchmark has SHA-256 `f759ed99b859b05f098ec5e281bd4a993e6223fd79920af92febb3c9709eef28`.

Generate the benchmark CSV from the full snapshot with:

```bash
python3 scripts/extract-tranco-top1000.py /path/to/tranco-74V6X.csv experiments/tranco-74V6X-top1000.csv
```

Then run the renderer benchmark with:

```bash
node bin/chatgpt-render-benchmark.mjs \
  --file experiments/tranco-74V6X-top1000.csv \
  --out experiments/results/tranco-74V6X-render.jsonl \
  --concurrency 4 \
  --timeout 10000
```

The benchmark is an independent reference population for renderer measurements. Tranco rank is not treated as an AI visibility, retrieval, citation, or quality score.

Source: [Tranco List 74V6X](https://tranco-list.eu/list/74V6X)

Reference: Victor Le Pochat, Tom Van Goethem, Samaneh Tajalizadehkhoob, Maciej Korczyński, and Wouter Joosen. 2019. "Tranco: A Research-Oriented Top Sites Ranking Hardened Against Manipulation," Proceedings of the 26th Annual Network and Distributed System Security Symposium (NDSS 2019). https://doi.org/10.14722/ndss.2019.23386

## Fetch layer

Requests use a contactable, project-identifying User-Agent (`ChatGPTRenderCheckBot/1.3 (+https://github.com/litzki-systems/chatgpt-render-check)`), so a site operator can tell what is hitting them and why. `robots.txt` is fetched and its Disallow rules honored before any page fetch (absence of a `robots.txt` is treated as "allowed", not as a disallow signal).

Fetch failures are counted by category rather than lumped together: `dns`, `tls`, `timeout`, `http_403`, `http_429`, `http_5xx`, `empty_body`, plus a residual `other`. `chatgpt-render-benchmark.mjs`'s JSONL header carries an `error_counts` object with these tallies.

## Reproducibility

Every successful render records `html_sha256` and `markdown_sha256` (SHA-256 of the exact bytes fetched/produced) alongside the measurement row, and the raw fetched HTML is gzip-stored under `artifacts/<sha256>.html.gz` (configurable with `--artifacts-dir`; git-ignored by default — these accumulate quickly across a benchmark run). A result four weeks old can be traced back to the exact HTML it came from.

## Public observation dataset

The repository supports a JSONL based observation workflow. A researcher records what is publicly visible in ChatGPT Search and keeps that observation separate from renderer output.

Example:

```json
{"id":"obs-0001","observed_at":"2026-09-07T20:00:00Z","prompt":"Which project management tools are best for a small team?","url":"https://example.com/page","cited":true,"engine":"ChatGPT Search","source_position":2}
```

The dataset processor fetches each URL, runs the renderer, and appends deterministic renderer measurements.

## Reproducible commands

```bash
node bin/chatgpt-render-check.mjs --file urls.txt --out report.md
node bin/chatgpt-render-measure.mjs https://example.com/
node bin/chatgpt-render-dataset.mjs --file observations.jsonl --out rendered.jsonl
node bin/chatgpt-render-fingerprint-conformance.mjs
node bin/chatgpt-render-meta-tags.mjs --file experiments/results/tranco-74V6X-render.jsonl
npm test
```

See `docs/fidelity-protocol.md` for the renderer-fidelity test rig (`bin/chatgpt-render-fidelity.mjs`).

See `docs/score-normalization.md` for the chunk-score rescaling described by the same source (`lib/normalize-scores.mjs`). The web case is reproduced to within 1.8e-7 on the one quoted example; the news case is **not** reproduced and is flagged as unconfirmed at the call site.

## Research boundaries

The project distinguishes four evidence levels:

1. **Observed rendering evidence**. Output observed by Metehan's control test.
2. **Simulation**. Our reproducible reconstruction of that observation.
3. **Public outcome observation**. Sources and citations visibly returned by ChatGPT Search.
4. **Intervention evidence**. Repeated before and after observations after a controlled page change.

A renderer measurement alone cannot establish retrieval probability, citation probability, ranking impact, or causality.

## Roadmap

**Status note:** Stage 1 is the project's active and complete focus.
Stages 2–4 (public ground truth, comparative analysis, controlled
intervention) describe the retrieval-observation track that was built —
prompt catalogs, the search runner, the prompt-category study module — but
deliberately not pursued at scale; see
`docs/findings-for-metehan.md` (section 7) for why. The code for stages 2–4
remains in the repository and works, it's just not being scaled up further
right now.

### Stage 1. Renderer fidelity

Keep the current reconstruction reproducible and document every hypothesis.

### Stage 2. Public ground truth

Collect repeated ChatGPT Search observations for a fixed prompt set and link them to source URLs.

### Stage 3. Comparative analysis

Compare renderer measurements between observed citation groups. Start with descriptive statistics and matched comparisons.

### Stage 4. Controlled intervention

Change document structure on pages under our control while preserving substantive information. Repeat the same prompt set over multiple runs.

### Stage 5. Predictive model

Only consider a predictive score after the observational and intervention stages produce stable evidence.

## What this is not

This repository does not claim to reproduce ChatGPT's proprietary retrieval pipeline.

It does not claim that `html2text` is the parser used by ChatGPT.

It does not claim that 170 words is a hard chunk boundary.

It does not claim that the first three chunks are the complete model input.

It does not claim that document position causes citation.

Those are hypotheses to test.
