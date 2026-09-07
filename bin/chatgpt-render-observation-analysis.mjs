#!/usr/bin/env node
import fs from 'node:fs/promises';

function usage() {
  console.error('Usage: chatgpt-render-observation-analysis --file joined.jsonl [--out report.md]');
  process.exit(1);
}

const argv = process.argv.slice(2);
const arg = name => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
};
const inputPath = arg('--file');
const outputPath = arg('--out');
if (!inputPath) usage();

const rows = (await fs.readFile(inputPath, 'utf8'))
  .split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(JSON.parse);

const eligible = rows.filter(r => r.renderer_measurement && typeof r.cited === 'boolean');
const cited = eligible.filter(r => r.cited === true);
const uncited = eligible.filter(r => r.cited === false && typeof r.candidate_basis === 'string' && r.candidate_basis.trim());

const quantile = (values, q) => {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) * q)] : null;
};
const fmt = value => value == null ? 'n/a' : Number.isInteger(value) ? String(value) : value.toFixed(2);
const metric = (rows, key, scale = 1) => rows.map(r => r.renderer_measurement?.[key] * scale).filter(Number.isFinite);
const statLine = (label, rows, key, scale = 1) => {
  const values = metric(rows, key, scale);
  return `| ${label} | ${values.length} | ${fmt(quantile(values,.5))} | ${fmt(quantile(values,.75))} | ${fmt(quantile(values,.9))} |`;
};

const grouped = new Map();
for (const row of eligible) {
  const key = row.url;
  if (!grouped.has(key)) grouped.set(key, []);
  grouped.get(key).push(row);
}

const repeatRows = [...grouped.entries()].filter(([, values]) => values.length >= 2);
const repeatStability = repeatRows.map(([url, values]) => {
  const citedRuns = values.filter(v => v.cited).length;
  return { url, runs: values.length, citedRuns, stable: citedRuns === 0 || citedRuns === values.length };
});
const stableShare = repeatStability.length ? repeatStability.filter(x => x.stable).length / repeatStability.length * 100 : null;

const report = [
  '# Public ChatGPT Observation Analysis',
  '',
  `Input: \`${inputPath}\``,
  '',
  '## Cohorts',
  '',
  '| Cohort | Rows |',
  '| --- | ---: |',
  `| Eligible with renderer measurement | ${eligible.length} |`,
  `| Cited | ${cited.length} |`,
  `| Explicitly established candidate, uncited | ${uncited.length} |`,
  '',
  'The uncited cohort includes only observations with an explicit `candidate_basis`. Simple absence of a citation is excluded from the comparison.',
  '',
  '## Renderer measurements',
  '',
  '| Metric | N | Median | P75 | P90 |',
  '| --- | ---: | ---: | ---: | ---: |',
  statLine('Content displacement, words. Cited', cited, 'contentDisplacementWords'),
  statLine('Content displacement, words. Uncited', uncited, 'contentDisplacementWords'),
  statLine('Content displacement ratio %. Cited', cited, 'contentDisplacementRatio', 100),
  statLine('Content displacement ratio %. Uncited', uncited, 'contentDisplacementRatio', 100),
  statLine('First relevant chunk. Cited', cited, 'firstRelevantChunk'),
  statLine('First relevant chunk. Uncited', uncited, 'firstRelevantChunk'),
  statLine('Visible coverage %. Cited', cited, 'visibleCoverage', 100),
  statLine('Visible coverage %. Uncited', uncited, 'visibleCoverage', 100),
  '',
  '## Repeated observations',
  '',
  `URLs with at least two eligible observations: ${repeatRows.length}.`,
  `URLs with stable cited state across those observations: ${fmt(stableShare)}%.`,
  '',
  '## Interpretation boundary',
  '',
  'This is a descriptive comparison of public outcomes against the current renderer simulation. It does not establish retrieval probability, citation causality, or an internal ChatGPT pipeline.',
  ''
].join('\n');

if (outputPath) await fs.writeFile(outputPath, report, 'utf8');
else process.stdout.write(report);
