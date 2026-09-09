#!/usr/bin/env node
// Prompt-category rendering study.
//
// QUESTION
// --------
// Do the pages ChatGPT surfaces for different prompt categories
// (informational / commercial / problem / news) differ in their rendered
// structure, as measured by the frozen renderer pipeline?
//
// WHAT THIS DOES NOT DO
// ---------------------
// It does not simulate retrieval. It never decides, guesses or models which
// URLs a prompt "would" fetch — it only measures URLs that were actually
// observed in a real ChatGPT response and recorded by the observation
// runner (scripts/chatgpt-search-runner-v2.mjs). With no observations, it
// reports that and stops; it never substitutes a curated or assumed domain
// set for observed ones.
//
// It also cannot distinguish pre-indexed ("labrador") from fresh fetches.
// That distinction lives in the chunk scores carried from the search-result
// record into the fetched-page record, which are visible only in the debug
// SSE stream, not in the public UI this study observes. See
// docs/prompt-category-study.md, "Out of reach".
//
// A category difference found here describes the pages that were surfaced.
// It does not establish why they were surfaced, or that the renderer
// metric had anything to do with it.
import fs from 'node:fs/promises';
import { fetchChatgptPreview } from '../lib/render.mjs';
import { measureChunks } from '../lib/measure.mjs';

// Rendering mode: page_contents is the representation the model reads
// (README, "Two representations of the same passage"). The stock vs.
// page_contents difference is a separate, already-answered question
// (benchmark/page-contents-vs-stock-full.md) and is deliberately not
// re-opened per category here — one fetch per URL, one mode.
const MODE = 'page_contents';
const CHUNK_WORDS = 170;
const CONCURRENCY = 4;

// Gate before any cross-category comparison is printed. Mirrors the
// discipline of the citation study's gate (experiments/public-chatgpt-baseline/README.md):
// a category with too few distinct pages, or pages from too few distinct
// prompts, describes those prompts rather than the category.
const MIN_URLS_PER_CATEGORY = 30;
const MIN_PROMPTS_PER_CATEGORY = 5;

function usage() {
  console.error('Usage: chatgpt-render-category-study --observations <file.jsonl> [--catalog <file.jsonl>] [--out <report.json>]');
  console.error('');
  console.error('  --observations  Observation rows produced by the runner. Each row needs');
  console.error('                  prompt_id and url (or a sources[] array carrying url).');
  console.error('  --catalog       Prompt catalog mapping prompt_id -> category.');
  console.error('                  Default: experiments/public-chatgpt-baseline/prompts-study-v4.jsonl');
  console.error('  --out           Write the full report as JSON in addition to stdout.');
  process.exit(1);
}

const argv = process.argv.slice(2);
function arg(name) {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
}

const observationsPath = arg('--observations');
if (!observationsPath) usage();
const catalogPath = arg('--catalog') ?? 'experiments/public-chatgpt-baseline/prompts-study-v4.jsonl';
const outPath = arg('--out');

async function readJsonl(path) {
  const raw = await fs.readFile(path, 'utf8');
  return raw.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
}

/** Pull every observed URL out of a row, whichever shape the row uses:
 * a flat {prompt_id, url} row (normalize output) or a nested
 * {prompt_id, sources:[{url}]} row (raw runner output). */
function urlsOf(row) {
  if (typeof row.url === 'string' && row.url) return [row.url];
  if (Array.isArray(row.sources)) return row.sources.map(s => s.url).filter(u => typeof u === 'string' && u);
  return [];
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function main() {
  const catalog = await readJsonl(catalogPath);
  const categoryOf = new Map(catalog.map(p => [p.id, p.category]));

  let observations;
  try {
    observations = await readJsonl(observationsPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`No observation file at ${observationsPath}.`);
      console.error('');
      console.error('This study measures URLs that ChatGPT actually surfaced. It has no');
      console.error('fallback: without observations there is nothing to measure, and a');
      console.error('curated stand-in domain set would answer a different question while');
      console.error('looking like an answer to this one.');
      console.error('');
      console.error('Produce observations first:');
      console.error(`  node scripts/chatgpt-search-runner-v2.mjs   (prompts: ${catalogPath})`);
      console.error('Note the runner needs a visible browser and a signed-in profile; it');
      console.error('does not run on a headless server. See docs/prompt-category-study.md.');
      process.exit(2);
    }
    throw error;
  }

  // Collect distinct URLs per category, tracking which prompts contributed.
  const byCategory = new Map();
  const unknownPromptIds = new Set();
  for (const row of observations) {
    const category = categoryOf.get(row.prompt_id);
    if (!category) {
      if (row.prompt_id) unknownPromptIds.add(row.prompt_id);
      continue;
    }
    if (!byCategory.has(category)) byCategory.set(category, { urls: new Map(), prompts: new Set() });
    const bucket = byCategory.get(category);
    for (const url of urlsOf(row)) {
      if (!bucket.urls.has(url)) bucket.urls.set(url, new Set());
      bucket.urls.get(url).add(row.prompt_id);
      bucket.prompts.add(row.prompt_id);
    }
  }

  if (unknownPromptIds.size) {
    console.error(`Warning: ${unknownPromptIds.size} prompt_id(s) in the observations are not in ${catalogPath}; those rows were skipped.`);
  }

  if (byCategory.size === 0) {
    console.error('No observation row matched a prompt in the catalog. Nothing to measure.');
    process.exit(2);
  }

  // Render every distinct URL once, in prompt-category-independent order,
  // so renderer processing stays independent of the category label
  // (docs/methodology.md: keep renderer processing independent of labels).
  const allUrls = [...new Set([...byCategory.values()].flatMap(b => [...b.urls.keys()]))];
  console.error(`Rendering ${allUrls.length} distinct observed URL(s) in mode '${MODE}' ...`);

  const rendered = new Map();
  let next = 0;
  let done = 0;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= allUrls.length) return;
      const url = allUrls[i];
      const result = await fetchChatgptPreview(url, { mode: MODE, chunkWords: CHUNK_WORDS });
      if (result.error) {
        rendered.set(url, { status: 'error', error: result.error, errorCategory: result.errorCategory });
      } else {
        const m = measureChunks(result.allChunks, { language: result.language });
        rendered.set(url, { status: 'ok', language: result.language, totalChunks: result.totalChunks, measurements: m });
      }
      done += 1;
      process.stderr.write(`\r${done}/${allUrls.length} rendered`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, allUrls.length) }, () => worker()));
  process.stderr.write('\n');

  const report = { mode: MODE, chunk_words: CHUNK_WORDS, catalog: catalogPath, observations: observationsPath, generated_at: new Date().toISOString(), categories: {} };

  for (const [category, bucket] of byCategory) {
    const urls = [...bucket.urls.keys()];
    const ok = urls.map(u => rendered.get(u)).filter(r => r.status === 'ok');
    const languageCovered = ok.filter(r => r.measurements.languageCovered);

    const gatePassed = urls.length >= MIN_URLS_PER_CATEGORY && bucket.prompts.size >= MIN_PROMPTS_PER_CATEGORY;

    report.categories[category] = {
      distinct_urls: urls.length,
      distinct_prompts: bucket.prompts.size,
      rendered_ok: ok.length,
      rendered_error: urls.length - ok.length,
      language_covered: languageCovered.length,
      gate_passed: gatePassed,
      gate_requirement: `>=${MIN_URLS_PER_CATEGORY} distinct URLs across >=${MIN_PROMPTS_PER_CATEGORY} distinct prompts`,
      metrics: gatePassed ? {
        median_total_words: median(ok.map(r => r.measurements.totalWords)),
        median_total_chunks: median(ok.map(r => r.totalChunks)),
        median_visible_coverage: median(ok.map(r => r.measurements.visibleCoverage).filter(v => v != null)),
        // Anchor-derived metrics are English-only (lib/measure.mjs); they are
        // computed over the language-covered subset and report its size, so a
        // category dominated by non-English pages cannot silently look sparse.
        median_content_displacement_words: median(languageCovered.map(r => r.measurements.contentDisplacementWords).filter(v => v != null)),
        median_content_displacement_ratio: median(languageCovered.map(r => r.measurements.contentDisplacementRatio).filter(v => v != null)),
        median_first_relevant_chunk: median(languageCovered.map(r => r.measurements.firstRelevantChunk).filter(v => v != null)),
        anchor_metric_basis: languageCovered.length,
      } : null,
    };
  }

  console.log(JSON.stringify(report, null, 2));

  const belowGate = Object.entries(report.categories).filter(([, c]) => !c.gate_passed);
  if (belowGate.length) {
    console.error('');
    console.error(`Below gate, no cross-category comparison reported for: ${belowGate.map(([k]) => k).join(', ')}`);
    console.error(`Gate: >=${MIN_URLS_PER_CATEGORY} distinct URLs across >=${MIN_PROMPTS_PER_CATEGORY} distinct prompts per category.`);
  }

  if (outPath) {
    await fs.writeFile(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.error(`written: ${outPath}`);
  }
}

main();
