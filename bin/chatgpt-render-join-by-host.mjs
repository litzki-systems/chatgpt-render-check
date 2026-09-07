#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = name => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
};

const observationsPath = arg('--observations');
const benchmarkPath = arg('--benchmark');
const outputPath = arg('--out');
if (!observationsPath || !benchmarkPath || !outputPath) {
  console.error('Usage: chatgpt-render-join-by-host --observations observations.jsonl --benchmark benchmark.jsonl --out joined.jsonl');
  process.exit(1);
}

const readJsonl = async filePath => {
  const text = await fs.readFile(filePath, 'utf8');
  return text.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(JSON.parse);
};

const normalizeHost = value => {
  if (!value) return null;
  try {
    const input = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
    return new URL(input).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
};

const observations = await readJsonl(observationsPath);
const benchmarkLines = await readJsonl(benchmarkPath);
const benchmark = benchmarkLines[0]?.benchmark ? benchmarkLines.slice(1) : benchmarkLines;

const byHost = new Map();
for (const row of benchmark) {
  const host = normalizeHost(row.url ?? row.domain);
  if (host && !byHost.has(host)) byHost.set(host, row);
}

const joined = observations.map(obs => {
  const host = normalizeHost(obs.url);
  const measurement = host ? byHost.get(host) : null;
  return {
    ...obs,
    renderer_measurement: measurement?.measurements ?? null,
    renderer_status: measurement?.status ?? 'not_in_benchmark',
    renderer_version: measurement?.renderer ?? null,
    benchmark_timestamp: measurement?.timestamp ?? null,
    renderer_match_key: host,
  };
});

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, joined.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');

console.log(`joined=${joined.length}`);
console.log(`renderer_matched=${joined.filter(x => x.renderer_measurement).length}`);
console.log(`renderer_unmatched=${joined.filter(x => !x.renderer_measurement).length}`);
