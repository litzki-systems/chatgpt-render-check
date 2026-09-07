# chatgpt-render-check

A reproducible **simulation** of ChatGPT's observed retrieval rendering for a
page — not what a browser renders, not what a generic HTML-to-text converter
produces, and not a verified inside view of ChatGPT's actual pipeline (we have
no access to that). It's a best-effort reconstruction, tuned against observed
output, of what ChatGPT's retrieval step *appears* to produce.

## Why html2text, and why strip nav/header/footer/aside

Parser choice based on a Peec AI control test (Metehan Yesilyurt, September
2026): comparing candidate parsers' output against samples of actual ChatGPT
retrieval output, `html2text` was the closest match on several fingerprints
(bullet format, heading format, table separators). Turndown, markdownify and
Trafilatura each matched only 1–2 of those in that comparison, so none of the
three are used here, not even for comparison — this is a working hypothesis
from one control test, not a confirmed spec of ChatGPT's internals.

The same control test's observation was that ChatGPT's retrieval step appears
to strip `<nav>`/`<header>`/`<footer>`/`<aside>` before rendering. This tool
reproduces that stripping step. Without it, most pages produce a first chunk
that's pure navigation — an artifact of the simulation, not resembling the
observed real output.

The rendered markdown is then split into ~170-word chunks, matching the chunk
size observed in that control test. The first 1–3 chunks are flagged as
"visible to the model" as a hypothesis based on that same observation, not as
a guaranteed or documented ChatGPT behavior — treat it as the best current
approximation, to be revised if further testing contradicts it.

**This is diagnostic only** — it does not rank or score a page, and it is not
a claim about ChatGPT's actual internal retrieval implementation. It answers
a narrower, testable question: *given our current best simulation of that
retrieval step, what text would this URL produce?* Metehan's Peec AI
observations are the evidence base; this tool is a reproducible simulation of
that observation, useful for spotting whether content you want surfaced (an
AI summary block, key claims, structured facts) lands early in that simulated
output or is buried further down — not for asserting what ChatGPT will do.

## Requirements

- Node.js ≥ 18 (uses the built-in `fetch`)
- Python 3 with `html2text` and `beautifulsoup4`:

  ```bash
  pip install -r requirements.txt
  ```

## Usage

```bash
# One or more URLs directly
node bin/chatgpt-render-check.mjs https://example.com/ https://example.com/about

# From a file (one URL per line, # comments allowed)
node bin/chatgpt-render-check.mjs --file urls.txt --out report.md

# JSON instead of markdown
node bin/chatgpt-render-check.mjs https://example.com/ --format json --out report.json
```

### Options

| Flag | Default | Meaning |
|---|---|---|
| `--file <path>` | — | Read URLs from a file instead of/in addition to argv |
| `--out <path>` | stdout | Write the report here |
| `--format <md\|json>` | `md` | Output format |
| `--chunk-words <n>` | `170` | Words per chunk |
| `--visible <n>` | `3` | How many leading chunks count as "visible to the model" |
| `--timeout <ms>` | `10000` | Per-URL fetch/render timeout |

### As a library

```js
import { fetchChatgptPreview } from './lib/render.mjs';

const preview = await fetchChatgptPreview('https://example.com/');
// { url, renderer, chunkWords, totalChunks, visibleToModel: [...], allChunks: [...] }
// or { url, error } on failure — never throws
```

## Output

A markdown (or JSON) report with, per URL: total chunk count, which chunks
this simulation flags as visible to the model (a hypothesis, see above), and
the full chunked content.
