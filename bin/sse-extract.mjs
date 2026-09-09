#!/usr/bin/env node
// Private, unpublished tool. See docs/fidelity-protocol.md ("Debug-header
// capture") for context.
//
// This extractor is intentionally built in two stages, per the capture
// protocol: field names in the debug stream are unknown until a real
// capture has been inspected, so this script does not guess a page/url/
// rendered_body schema. Run it in --inspect mode first against a real
// captures/<timestamp>.sse file, read the structural summary, then fill in
// FIELD_PATHS below before using --out.
import fs from 'node:fs/promises';

function usage() {
  console.error('Usage:');
  console.error('  node bin/sse-extract.mjs <captures/FILE.sse> --inspect');
  console.error('      Parse JSON fragments out of the raw capture and print a');
  console.error('      structural summary (top-level keys, nesting, samples).');
  console.error('      Run this first, on a real capture, before anything else.');
  console.error('');
  console.error('  node bin/sse-extract.mjs <captures/FILE.sse> --out <sample.json>');
  console.error('      Build a chatgpt-render-fidelity.mjs input sample. Requires');
  console.error('      FIELD_PATHS below to be filled in from a real --inspect run');
  console.error('      first; refuses to guess field names otherwise.');
  process.exit(1);
}

const args = process.argv.slice(2);
const file = args[0];
if (!file || file.startsWith('--')) usage();
const mode = args.includes('--inspect') ? 'inspect' : args.includes('--out') ? 'out' : null;
if (!mode) usage();
const outIdx = args.indexOf('--out');
const outFile = outIdx >= 0 ? args[outIdx + 1] : null;
if (mode === 'out' && !outFile) usage();

// Filled in only after inspecting a real capture (see docs/fidelity-protocol.md).
// Each value is a dot/bracket path into a parsed JSON fragment, evaluated
// against every fragment collected from the file; the first fragment where
// the path resolves wins, per field, per page.
//
// Names reported by the secondary source (Metehan Yesilyurt, part 2,
// 2026-09-09) — CANDIDATES TO LOOK FOR in --inspect output, deliberately
// not filled in below, because a name quoted second-hand is still a guess
// until it is seen in a real capture:
//
//   snippet::parts   per-passage text in the search-result record, WITH
//                    【n†text】 citation anchors
//   snippet::scores  raw per-chunk scores in that same record
//   page_contents    the fetched-page record the model reads, anchors
//                    stripped, scores rescaled (docs/score-normalization.md)
//
// Which of the two a captured sample came from determines the renderer mode
// it should be compared against (`snippet` vs `page_contents`) — record it
// on the sample rather than inferring it later from whether anchors happen
// to be present.
const FIELD_PATHS = {
  // url: 'result.url',
  // rendered_body: 'result.content',
  // chunks: 'result.chunks',
  // num_tokens: 'result.num_tokens',
  // meta_tags: 'result.metadata.meta_tags',
  // crawl_date: 'result.metadata.crawl_date',
};

/** Extract JSON object/array fragments from raw SSE-ish text.
 * Handles both `data: {...}` SSE framing and bare JSON lines, without
 * assuming which one the real capture uses. Recovers one fragment per
 * top-level JSON value found, scanning brace/bracket depth so embedded
 * newlines inside a fragment don't split it. */
function extractJsonFragments(raw) {
  const fragments = [];
  let i = 0;
  const n = raw.length;
  while (i < n) {
    const ch = raw[i];
    if (ch === '{' || ch === '[') {
      const open = ch;
      const close = open === '{' ? '}' : ']';
      let depth = 0;
      let inString = false;
      let escape = false;
      let j = i;
      for (; j < n; j++) {
        const c = raw[j];
        if (inString) {
          if (escape) {
            escape = false;
          } else if (c === '\\') {
            escape = true;
          } else if (c === '"') {
            inString = false;
          }
          continue;
        }
        if (c === '"') {
          inString = true;
        } else if (c === open) {
          depth += 1;
        } else if (c === close) {
          depth -= 1;
          if (depth === 0) {
            j += 1;
            break;
          }
        }
      }
      const candidate = raw.slice(i, j);
      try {
        fragments.push(JSON.parse(candidate));
        i = j;
        continue;
      } catch {
        // Not valid JSON from this position (e.g. a stray brace inside
        // prose text). Fall through and advance by one character.
      }
    }
    i += 1;
  }
  return fragments;
}

function typeSummary(value, depth = 0, maxDepth = 2) {
  if (value === null) return 'null';
  if (Array.isArray(value)) {
    if (depth >= maxDepth) return `array(${value.length})`;
    return `array(${value.length})[${value.length ? typeSummary(value[0], depth + 1, maxDepth) : ''}]`;
  }
  if (typeof value === 'object') {
    if (depth >= maxDepth) return 'object{...}';
    const keys = Object.keys(value);
    return `object{${keys.map((k) => `${k}:${typeSummary(value[k], depth + 1, maxDepth)}`).join(', ')}}`;
  }
  if (typeof value === 'string') return `string(${value.length})`;
  return typeof value;
}

function resolvePath(obj, path) {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  let cur = obj;
  for (const part of parts) {
    if (cur == null) return undefined;
    cur = cur[part];
  }
  return cur;
}

const raw = await fs.readFile(file, 'utf8');
const fragments = extractJsonFragments(raw);

if (fragments.length === 0) {
  console.error(`No JSON fragments found in ${file}. The header may not have taken effect, or the`);
  console.error('stream used a framing this scanner does not recognize. Document the result in');
  console.error('docs/fidelity-protocol.md per the retention clause and stop (no further workarounds).');
  process.exit(1);
}

if (mode === 'inspect') {
  console.log(`${file}: ${fragments.length} JSON fragment(s) found.\n`);
  fragments.forEach((frag, idx) => {
    console.log(`--- fragment ${idx} ---`);
    console.log(typeSummary(frag));
  });
  console.log('\nNext: identify which fragment(s) carry per-page url/rendered body/chunks/');
  console.log('num_tokens/meta_tags/crawl_date, fill in FIELD_PATHS at the top of this file,');
  console.log('then re-run with --out.');
  process.exit(0);
}

// mode === 'out'
const configuredFields = Object.keys(FIELD_PATHS);
if (configuredFields.length === 0) {
  console.error('FIELD_PATHS is empty. Run --inspect against a real capture first, read the');
  console.error('structure, then fill in FIELD_PATHS before using --out. Not guessing field names.');
  process.exit(1);
}

const result = {};
for (const [field, path] of Object.entries(FIELD_PATHS)) {
  for (const frag of fragments) {
    const value = resolvePath(frag, path);
    if (value !== undefined) {
      result[field] = value;
      break;
    }
  }
}

if (Array.isArray(result.chunks)) {
  result.chunks = result.chunks.map((c) => (typeof c === 'string' ? { text: c } : c));
}

const missing = configuredFields.filter((f) => !(f in result));
if (missing.length) {
  console.error(`Warning: no fragment matched the configured path for: ${missing.join(', ')}`);
}

await fs.writeFile(outFile, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(`Wrote ${outFile} (chatgpt-render-fidelity.mjs input shape).`);
