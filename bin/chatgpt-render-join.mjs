#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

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

const readJsonl = async filePath => {
  const text = await fs.readFile(filePath, 'utf8');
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

const normalize = url => {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return url.replace(/\/$/, '');
  }
};

const normalized = new Map([...byUrl.entries()].map(([url, row]) => [normalize(url), row]));
const joined = observations.map(obs => {
  const measurement = normalized.get(normalize(obs.url));
  return {
    ...obs,
    renderer_measurement: measurement?.measurements ?? null,
    renderer_status: measurement?.status ?? 'not_in_benchmark',
    renderer_version: measurement?.renderer ?? null,
    benchmark_timestamp: measurement?.timestamp ?? null
  };
});

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, joined.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
console.log(`joined=${joined.length}`);
console.log(`renderer_matched=${joined.filter(x => x.renderer_measurement).length}`);
console.log(`renderer_unmatched=${joined.filter(x => !x.renderer_measurement).length}`);
