#!/usr/bin/env node
// A0: fingerprint-conformance test.
//
// Renders the synthetic fixture (experiments/fixtures/fingerprint-conformance.html)
// under both renderer modes and checks how many of the eight fingerprint
// features from the Peec AI infographic (Metehan Yesilyurt, 2026-09-07) are
// present: bullet, rule, table separator, heading, italic, image, link, and
// form input/button. This is a conformance check against that secondary
// source's claimed markers, not a live comparison against ChatGPT's actual
// output — see docs/fidelity-protocol.md.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderAsMarkdown } from '../lib/render.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(__dirname, '..', 'experiments', 'fixtures', 'fingerprint-conformance.html');

// Every test below checks for the ONE fingerprint-specific representation
// claimed by the secondary source — the same pattern regardless of which
// mode produced the markdown. A mode either produces that representation
// or it doesn't; there is no separate "passing" pattern for stock mode.
// (An earlier version of this file swapped in a looser, stock-specific
// pattern for italic/image/link/form, which let stock "pass" on its own
// unrelated default representation and undercounted the real gap between
// modes — four features, not one, actually differ.)
const FEATURES = [
  { key: 'bullet', label: 'Bullet', test: md => /^\s*[*-]\s+Fixture bullet item/m.test(md) },
  { key: 'rule', label: 'Rule', test: md => /^\* \* \*\s*$/m.test(md) || /^-{3,}\s*$/m.test(md) },
  { key: 'table_separator', label: 'Table separator', test: md => /^-+\|-+/m.test(md) },
  { key: 'heading', label: 'Heading', test: md => /^#+\s+Fixture Heading/m.test(md) },
  { key: 'italic', label: 'Italic', test: md => /\*fixture italic text\*/.test(md) },
  { key: 'image', label: 'Image', test: md => /Image: fixture image alt text/.test(md) },
  { key: 'link', label: 'Link', test: md => /【\d+†fixture link text】/.test(md) },
  {
    key: 'form_input_and_button',
    label: 'Form input and Button',
    test: md => /\[Input: fixture input placeholder\]/.test(md) && /\[Button: Fixture Button\]/.test(md),
  },
];

async function run() {
  const html = await fs.readFile(FIXTURE, 'utf8');
  const report = { fixture: FIXTURE, modes: {} };

  for (const mode of ['chatgpt', 'stock']) {
    const md = await renderAsMarkdown(html, { mode });
    const results = FEATURES.map(f => ({ key: f.key, label: f.label, matched: f.test(md) }));
    const matched = results.filter(r => r.matched).length;
    report.modes[mode] = { matched, total: FEATURES.length, rate: matched / FEATURES.length, results, markdown: md };
  }

  console.log(`# Fingerprint conformance (fixture: ${FIXTURE})\n`);
  console.log('This checks whether the renderer output matches OUR OWN transcription of the');
  console.log('eight-feature list attributed to a secondary source (Peec AI infographic,');
  console.log('Metehan Yesilyurt, 2026-09-07). It measures agreement with that transcription,');
  console.log('not agreement with ChatGPT\'s actual output — no real ChatGPT rendering was');
  console.log('compared here. See docs/fidelity-protocol.md for the rig that compares against');
  console.log('a real observed sample.\n');

  for (const [mode, data] of Object.entries(report.modes)) {
    console.log(`## mode: ${mode} — ${data.matched}/${data.total} (${(data.rate * 100).toFixed(0)}%)\n`);
    console.log('| Feature | Matched |\n|---|---:|');
    for (const r of data.results) console.log(`| ${r.label} | ${r.matched ? 'yes' : 'no'} |`);
    console.log('');
  }

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  }
}

run();
