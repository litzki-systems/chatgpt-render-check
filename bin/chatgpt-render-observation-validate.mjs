#!/usr/bin/env node
import fs from 'node:fs/promises';

function usage() {
  console.error('Usage: chatgpt-render-observation-validate --file observations.jsonl');
  process.exit(1);
}

const argv = process.argv.slice(2);
const fileIndex = argv.indexOf('--file');
if (fileIndex === -1 || !argv[fileIndex + 1]) usage();

const inputPath = argv[fileIndex + 1];
const raw = await fs.readFile(inputPath, 'utf8');
const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const errors = [];
const ids = new Set();

const isUrl = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

const isIsoDate = value => typeof value === 'string' && !Number.isNaN(Date.parse(value));

lines.forEach((line, index) => {
  const lineNo = index + 1;
  let row;
  try {
    row = JSON.parse(line);
  } catch (error) {
    errors.push(`line ${lineNo}: invalid JSON (${error.message})`);
    return;
  }

  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    errors.push(`line ${lineNo}: observation must be an object`);
    return;
  }
  if (!row.id || typeof row.id !== 'string') errors.push(`line ${lineNo}: id is required`);
  if (row.id && ids.has(row.id)) errors.push(`line ${lineNo}: duplicate id ${row.id}`);
  if (row.id) ids.add(row.id);
  if (!row.prompt || typeof row.prompt !== 'string') errors.push(`line ${lineNo}: prompt is required`);
  if (!isIsoDate(row.observed_at)) errors.push(`line ${lineNo}: observed_at must be an ISO-compatible timestamp`);
  if (!isUrl(row.url)) errors.push(`line ${lineNo}: url must be an absolute HTTP(S) URL`);
  if (typeof row.cited !== 'boolean') errors.push(`line ${lineNo}: cited must be boolean`);

  if (row.cited === false && (!row.candidate_basis || typeof row.candidate_basis !== 'string')) {
    errors.push(`line ${lineNo}: cited=false requires candidate_basis to document how the URL became a comparison candidate`);
  }
  if (row.source_position != null && (!Number.isInteger(row.source_position) || row.source_position < 1)) {
    errors.push(`line ${lineNo}: source_position must be a positive integer when present`);
  }
  if (row.observation_run != null && typeof row.observation_run !== 'string') {
    errors.push(`line ${lineNo}: observation_run must be a string when present`);
  }
});

if (errors.length) {
  console.error(`invalid=${lines.length}`);
  for (const error of errors) console.error(error);
  process.exit(1);
}

console.log(`valid=${lines.length}`);
