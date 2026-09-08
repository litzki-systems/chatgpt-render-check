#!/usr/bin/env node
import fs from 'node:fs/promises';
import { fetchChatgptPreview } from '../lib/render.mjs';
import { measureChunks } from '../lib/measure.mjs';

function usage() {
  console.error('Usage: chatgpt-render-dataset --file observations.jsonl [--out rendered.jsonl]');
  process.exit(1);
}

const argv = process.argv.slice(2);
const fileIndex = argv.indexOf('--file');
const outIndex = argv.indexOf('--out');
if (fileIndex === -1 || !argv[fileIndex + 1]) usage();

const inputPath = argv[fileIndex + 1];
const outputPath = outIndex === -1 ? null : argv[outIndex + 1];
if (outIndex !== -1 && !outputPath) usage();

const raw = await fs.readFile(inputPath, 'utf8');
const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const output = [];

for (const line of lines) {
  let observation;
  try {
    observation = JSON.parse(line);
  } catch (error) {
    console.error(`Invalid JSONL line: ${error.message}`);
    process.exit(1);
  }

  if (!observation.url || !observation.id) {
    console.error('Each observation requires id and url.');
    process.exit(1);
  }

  process.stderr.write(`rendering ${observation.id} ${observation.url} ... `);
  const rendered = await fetchChatgptPreview(observation.url);
  if (rendered.error) {
    process.stderr.write(`ERROR: ${rendered.error}\n`);
    output.push({
      ...observation,
      renderer_error: rendered.error,
      renderer_version: '1.0.0',
    });
    continue;
  }

  const measurements = measureChunks(rendered.allChunks, { language: rendered.language });
  process.stderr.write(`ok, ${rendered.totalChunks} chunks\n`);

  output.push({
    ...observation,
    renderer: rendered.renderer,
    chunk_words: rendered.chunkWords,
    visible_chunks_hypothesis: rendered.visibleToModel.length,
    total_chunks: rendered.totalChunks,
    measurements,
  });
}

const serialized = output.map(row => JSON.stringify(row)).join('\n') + '\n';
if (outputPath) {
  await fs.writeFile(outputPath, serialized, 'utf8');
  console.error(`written: ${outputPath}`);
} else {
  process.stdout.write(serialized);
}
