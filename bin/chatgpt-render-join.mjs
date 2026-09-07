#!/usr/bin/env node
import fs from 'node:fs/promises';

function usage() {
  console.error('Usage: chatgpt-render-join --observations observations.jsonl --benchmark benchmark.jsonl --out joined.jsonl');
  process.exit(1);
}

const argv = process.argv.slice(2);
const arg = name => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
};
const observationsPath = arg('--observations');
const benchmarkPath = arg('--benchmark');
const outputPath = arg('--out');
if (!observationsPath || !benchmarkPath || !outputPath) usage();

const readJsonl = async path => {
  const text = await fs.readFile(path, 'utf8');
  return text.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(JSON.parse);
};

const observations = await readJsonl(observationsPath);
const benchmarkLines = await readJsonl(benchmarkPath);
const benchmark = benchmarkLines[0]?.benchmark ? benchmarkLines.slice(1) : benchmarkLines;
const byUrl = new Map();
for (const row of benchmark) {
  if (row.url) byUrl.set(row.url, row);
  if (row.domain) byUrl.set(`https://${row.domain}/`, row);
}

const joined = observations.map(obs => {
  const measurement = byUrl.get(obs.url) ?? byUrl.get(obs.url.replace(/\/$/, '/') );
  return {
    ...obs,
    renderer_measurement: measurement?.measurements ?? null,
    renderer_status: measurement?.status ?? 'not_in_benchmark',
    renderer_version: measurement?.renderer ?? null,
    benchmark_timestamp: measurement?.timestamp ?? null
  };
});

await fs.mkdir(new URL('.', `file://${process.cwd()}/`), { recursive: true }).catch(() => {});
await fs.writeFile(outputPath, joined.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
console.log(`joined=${joined.length}`);
console.log(`renderer_matched=${joined.filter(x => x.renderer_measurement).length}`);
console.log(`renderer_unmatched=${joined.filter(x => !x.renderer_measurement).length}`);
