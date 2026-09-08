import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chunkMarkdown, detectLanguage, extractMetaTags, renderAsMarkdown } from '../lib/render.mjs';
import { measureChunks } from '../lib/measure.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

// extractMetaTags: name/property/http-equiv/charset priority, document order preserved.
const html = `<html><head>
  <meta charset="utf-8">
  <meta name="description" content="A test page">
  <meta property="og:title" content="OG Title">
  <meta http-equiv="refresh" content="30">
  <meta content="orphan content, no identifying attribute">
</head><body></body></html>`;

const tags = extractMetaTags(html);
assert.deepEqual(tags, [
  { name: 'charset', value: 'utf-8' },
  { name: 'description', value: 'A test page' },
  { name: 'og:title', value: 'OG Title' },
  { name: 'refresh', value: '30' },
]);

// Fingerprint fixture: chatgpt mode must hit all eight features, stock mode must not.
const fixturePath = join(__dirname, '..', 'experiments', 'fixtures', 'fingerprint-conformance.html');
const fixtureHtml = await fs.readFile(fixturePath, 'utf8');

const chatgptMd = await renderAsMarkdown(fixtureHtml, { mode: 'chatgpt' });
assert.match(chatgptMd, /\*fixture italic text\*/, 'chatgpt mode must use asterisk emphasis');
assert.match(chatgptMd, /Image: fixture image alt text/, 'chatgpt mode must collapse images to Image: <alt>');
assert.match(chatgptMd, /【\d+†fixture link text】/, 'chatgpt mode must collapse links to 【n†text】');
assert.match(chatgptMd, /\[Input: fixture input placeholder\]/, 'chatgpt mode must placeholder form inputs');
assert.match(chatgptMd, /\[Button: Fixture Button\]/, 'chatgpt mode must placeholder buttons');
assert.doesNotMatch(chatgptMd, /https:\/\/example\.com\/fixture-page/, 'chatgpt mode must drop link URLs');

// Stock mode must NOT produce the fingerprint markers — it is the
// "unmodified html2text" baseline the chatgpt mode is compared against.
// bin/chatgpt-render-fingerprint-conformance.mjs checks these same four
// markers with the same single (non-mode-conditional) pattern per feature;
// asserting the negative here on both sides keeps that scoring honest.
const stockMd = await renderAsMarkdown(fixtureHtml, { mode: 'stock' });
assert.match(stockMd, /_fixture italic text_/, 'stock mode keeps underscore emphasis (default html2text)');
assert.doesNotMatch(stockMd, /\*fixture italic text\*/, 'stock mode must not use asterisk emphasis');
assert.doesNotMatch(stockMd, /Image: fixture image alt text/, 'stock mode must not collapse images to Image: <alt>');
assert.doesNotMatch(stockMd, /【\d+†fixture link text】/, 'stock mode must not collapse links to 【n†text】');
assert.doesNotMatch(stockMd, /\[Input:/, 'stock mode does not add input placeholders');
assert.doesNotMatch(stockMd, /\[Button:/, 'stock mode does not add button placeholders');

// chunkMarkdown: legacy numeric call keeps old markdown-syntax word counting.
const heavyMarkdown = '# Heading one two three\n\n' + '- item four five\n- item six seven'.repeat(1);
const legacyChunks = chunkMarkdown(heavyMarkdown, 5);
assert.ok(legacyChunks.every(c => typeof c.text === 'string' && c.splitReason === null));

// countMode 'plain' must not count heading/list syntax or link URLs as words.
const syntaxHeavy = '# Heading\n\n- one\n- two\n\n[anchor text](https://example.com/long/url/path)';
const markdownCount = chunkMarkdown(syntaxHeavy, { targetWords: 1000, countMode: 'markdown' });
const plainCount = chunkMarkdown(syntaxHeavy, { targetWords: 1000, countMode: 'plain' });
assert.equal(markdownCount.length, 1);
assert.equal(plainCount.length, 1);
// same content, but plain mode must have fewer countable words (no '#', '-', URL)
const wc = s => s.trim().split(/\s+/).filter(Boolean).length;
assert.ok(wc(plainCount[0].text.replace(/^#{1,6}\s+|^\s*-\s+/gm, '')) <= wc(markdownCount[0].text));

// hardCap must split an oversized paragraph and tag the pieces with a split_reason.
const longSentence = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ') + '.';
const oversizedParagraph = `${longSentence} ${longSentence} ${longSentence}`;
const capped = chunkMarkdown(oversizedParagraph, { targetWords: 170, hardCap: 30, countMode: 'markdown' });
assert.ok(capped.length > 1, 'oversized paragraph must be split under hardCap');
assert.ok(capped.every(c => c.splitReason === 'sentence-boundary' || c.splitReason === 'word-window'));
assert.ok(capped.every(c => c.text.trim().split(/\s+/).length <= 30));

// E: language detection and anchor gating.
assert.equal(detectLanguage('<html lang="de-DE"><body></body></html>', 'irrelevant'), 'de');
assert.equal(detectLanguage('<html><body></body></html>', 'the quick brown fox is running and it is very fast to the store and back and it is on the way and this is for the record as it is with the plan'), 'en');
assert.equal(detectLanguage('<html><body></body></html>', 'Der schnelle Fuchs läuft schnell durch den dunklen Wald über die grüne Wiese am frühen Morgen und springt dabei sehr hoch und weit dorthin'), 'unknown');

const nonEnglishMeasurement = measureChunks(['# Titel', 'Willkommen, dies ist ein evidence proof verified Text'], { language: 'de' });
assert.equal(nonEnglishMeasurement.languageCovered, false);
assert.equal(nonEnglishMeasurement.anchors, null);
assert.equal(nonEnglishMeasurement.anchorCoverage, null);
assert.ok(nonEnglishMeasurement.totalWords > 0, 'word counts must still be reported for non-English pages');

const englishMeasurement = measureChunks(['# Title', 'measured 94% verification coverage'], { language: 'en' });
assert.equal(englishMeasurement.languageCovered, true);
assert.ok(Array.isArray(englishMeasurement.anchors));

console.log('render/meta-tag tests passed');
