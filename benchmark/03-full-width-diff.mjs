#!/usr/bin/env node
// Full-benchmark step 4: apply the dry run's boundary-shift/cosmetic/
// identical classification to every domain with both stock and
// page_contents metrics (not just the 40-domain sample), split by
// link-density quartile, and separately flag the form-placeholder effect
// noted in the dry run (agoda.com/starlink.com: zero links, but a boundary
// shift from `page_contents`'s `[Input: ...]`/`[Button: ...]` placeholders
// where `stock` renders empty form controls as nothing).
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FULL_CACHE = join(__dirname, 'full-scan-cache.jsonl');
const OUT = join(__dirname, 'full-comparison.jsonl');

function arraysEqual(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

const rows = (await fs.readFile(FULL_CACHE, 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l));
const ok = rows.filter(r => r.status === 'ok' && r.stock.char_length > 0);
const byDomain = new Map(ok.map(r => [r.domain, r]));

const comparisons = ok.map(r => {
  const { stock, page_contents } = r;
  const charDelta = page_contents.char_length - stock.char_length;
  const boundaryShiftMarkdown = !arraysEqual(stock.boundaries_markdown, page_contents.boundaries_markdown);
  const boundaryShiftPlain = !arraysEqual(stock.boundaries_plain, page_contents.boundaries_plain);
  const anyBoundaryShift = boundaryShiftMarkdown || boundaryShiftPlain;
  const multiChunkReassignment = anyBoundaryShift && (stock.total_chunks > 1 || page_contents.total_chunks > 1);

  let category;
  if (anyBoundaryShift) category = 'boundary_shift';
  else if (charDelta !== 0) category = 'cosmetic';
  else category = 'identical';

  return {
    rank: r.rank, domain: r.domain, url: r.url,
    link_count: r.link_count, link_density: r.link_density,
    stock_char_length: stock.char_length,
    page_contents_char_length: page_contents.char_length,
    char_delta: charDelta,
    stock_chunks: stock.total_chunks,
    page_contents_chunks: page_contents.total_chunks,
    boundary_shift_markdown: boundaryShiftMarkdown,
    boundary_shift_plain: boundaryShiftPlain,
    multi_chunk_reassignment: multiChunkReassignment,
    category,
  };
});

await fs.writeFile(OUT, comparisons.map(c => JSON.stringify(c)).join('\n') + '\n', 'utf8');

// Quartiles over the full ok population, by link density.
const sorted = [...comparisons].sort((a, b) => a.link_density - b.link_density);
const n = sorted.length;
const q = Math.floor(n / 4);
const quartiles = {
  q1_lowest: sorted.slice(0, q),
  q2: sorted.slice(q, 2 * q),
  q3: sorted.slice(2 * q, 3 * q),
  q4_highest: sorted.slice(3 * q),
};

function summarize(list) {
  const counts = { boundary_shift: 0, cosmetic: 0, identical: 0 };
  let multiChunk = 0;
  for (const c of list) {
    counts[c.category] += 1;
    if (c.multi_chunk_reassignment) multiChunk += 1;
  }
  return { n: list.length, ...counts, multi_chunk_reassignment: multiChunk };
}

const report = {
  total_ok_domains: n,
  overall: summarize(comparisons),
  by_link_density_quartile: Object.fromEntries(Object.entries(quartiles).map(([k, v]) => [k, summarize(v)])),
};

// Non-empty cohort (correction, 2026-09-26). The `ok && char_length > 0` filter
// above is weaker than this project's own cohort definition in
// docs/data-quality-audit.md, which excludes a rendering of zero WORDS as an
// "empty render". 28 rows pass the character filter while producing zero chunks
// (char_length === 1, total_chunks === 0) — genuinely empty renderings that
// nonetheless sit in the denominator, 27 of them counted as `identical`. They
// are kept in full-comparison.jsonl (they are real measurements of real fetches,
// nothing is discarded), but a boundary-shift rate stated over them understates
// the effect. Both figures are reported so either can be cited knowingly.
const emptyRender = c => {
  const row = byDomain.get(c.domain);
  return row ? row.stock.total_chunks === 0 && row.page_contents.total_chunks === 0 : false;
};
const nonEmpty = comparisons.filter(c => !emptyRender(c));
report.non_empty_cohort = {
  ...summarize(nonEmpty),
  excluded_empty_renders: comparisons.length - nonEmpty.length,
  note: 'zero-chunk renderings excluded, matching docs/data-quality-audit.md',
};

// Zero vs. nonzero links inside the lowest density quartile. Stated explicitly
// because the split is the actual finding (presence, not density) and because
// the boundary domain must be counted somewhere: adobe.io sits exactly on the
// Q1 upper bound and belongs to the nonzero group.
const q1 = quartiles.q1_lowest;
report.q1_zero_vs_nonzero_links = {
  exactly_zero_links: summarize(q1.filter(c => c.link_count === 0)),
  nonzero_links: summarize(q1.filter(c => c.link_count > 0)),
};

// Form-placeholder effect: boundary shift with zero links (link_density === 0).
const zeroLinkShifts = comparisons.filter(c => c.link_density === 0 && c.category === 'boundary_shift');
report.zero_link_boundary_shifts = {
  count: zeroLinkShifts.length,
  of_zero_link_domains: comparisons.filter(c => c.link_density === 0).length,
  domains: zeroLinkShifts.map(c => c.domain),
};

console.log(JSON.stringify(report, null, 2));
console.error(`\nwritten: ${OUT}`);
