import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  const token = process.argv[i];
  if (!token.startsWith('--')) continue;
  const [key, value] = token.slice(2).split('=', 2);
  args.set(key, value ?? process.argv[++i]);
}

const promptsFile = path.resolve(args.get('prompts') ?? 'experiments/public-chatgpt-baseline/prompts.jsonl');
const outputFile = path.resolve(args.get('out') ?? 'experiments/public-chatgpt-baseline/observations.jsonl');
const runs = Number(args.get('runs') ?? 3);
const start = Number(args.get('start') ?? 1);
const limit = Number(args.get('limit') ?? 50);
const delayMs = Number(args.get('delay-ms') ?? 5000);
const timeoutMs = Number(args.get('timeout-ms') ?? 90000);
const authFile = path.resolve(args.get('auth') ?? 'playwright/.auth/chatgpt.json');

if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs must be a positive integer');
if (!Number.isInteger(start) || start < 1) throw new Error('--start must be >= 1');
if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit must be >= 1');

const lines = (await fs.readFile(promptsFile, 'utf8'))
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const prompts = lines.slice(start - 1, start - 1 + limit);
if (!prompts.length) throw new Error('No prompts selected');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const absoluteHttp = (value) => /^https?:\/\//i.test(value ?? '');

async function textOf(locator) {
  try { return (await locator.innerText()).trim(); } catch { return ''; }
}

async function clickSearch(page) {
  const candidates = [
    page.getByRole('button', { name: /^Search$/i }).first(),
    page.getByText('Search', { exact: true }).first(),
  ];
  for (const candidate of candidates) {
    try {
      if (await candidate.isVisible({ timeout: 1500 })) {
        await candidate.click();
        return true;
      }
    } catch {}
  }
  return false;
}

async function collectSources(page) {
  const sourceLinks = await page.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => ({
    href: a.href,
    text: (a.textContent || '').trim(),
    aria: a.getAttribute('aria-label') || '',
  })));
  const unique = [];
  const seen = new Set();
  for (const item of sourceLinks) {
    if (!/^https?:\/\//i.test(item.href)) continue;
    if (/^(https?:\/\/)?(chatgpt\.com|openai\.com)(\/|$)/i.test(item.href)) continue;
    if (seen.has(item.href)) continue;
    seen.add(item.href);
    unique.push(item);
  }
  return unique;
}

async function runObservation(page, prompt, run) {
  const observedAt = new Date().toISOString();
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: timeoutMs });
  await page.waitForTimeout(1500);

  // Prefer explicit Search activation. If the UI exposes Search through the tool picker,
  // click it. If Search is already selected or the UI changed, the prompt is still sent.
  const searchActivated = await clickSearch(page);

  const composer = page.locator('textarea').last();
  await composer.waitFor({ state: 'visible', timeout: timeoutMs });
  await composer.fill(prompt.prompt);
  await composer.press('Enter');

  await page.waitForFunction(() => {
    const body = document.body?.innerText || '';
    return body.length > 200 && !/^(Searching|Thinking)\.\.\.$/m.test(body.trim().split('\n').at(-1) || '');
  }, { timeout: timeoutMs });

  // Allow citations and the Sources panel to settle.
  await page.waitForTimeout(3000);

  let sourcesOpened = false;
  for (const label of ['Sources', 'Source']) {
    try {
      const button = page.getByRole('button', { name: new RegExp(`^${label}$`, 'i') }).last();
      if (await button.isVisible({ timeout: 1200 })) {
        await button.click();
        sourcesOpened = true;
        await page.waitForTimeout(1000);
        break;
      }
    } catch {}
  }

  const sources = await collectSources(page);
  const bodyText = (await textOf(page.locator('body'))).slice(-50000);
  const cited = sources.length > 0;
  const finalUrl = page.url();

  return {
    id: `${prompt.id}-run${String(run).padStart(3, '0')}`,
    prompt_id: prompt.id,
    category: prompt.category,
    prompt: prompt.prompt,
    observation_run: run,
    observed_at: observedAt,
    product: 'chatgpt-web',
    mode: 'search',
    search_activated: searchActivated,
    sources_panel_opened: sourcesOpened,
    cited,
    candidate_basis: cited ? undefined : 'No external source URL was exposed in the visible response or Sources panel.',
    source_count: sources.length,
    sources: sources.map((source, index) => ({
      url: source.href,
      title: source.text || source.aria || null,
      source_position: index + 1,
      citation_visible: true,
    })),
    response_url: finalUrl,
    response_text: bodyText,
  };
}

await fs.mkdir(path.dirname(outputFile), { recursive: true });

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ storageState: authFile });
const page = await context.newPage();
page.setDefaultTimeout(timeoutMs);

const handle = await fs.open(outputFile, 'a');
try {
  for (const prompt of prompts) {
    for (let run = 1; run <= runs; run += 1) {
      const id = `${prompt.id}-run${String(run).padStart(3, '0')}`;
      console.log(`Running ${id}: ${prompt.prompt}`);
      try {
        const observation = await runObservation(page, prompt, run);
        await handle.write(`${JSON.stringify(observation)}\n`);
        console.log(`  captured ${observation.source_count} sources`);
      } catch (error) {
        const observation = {
          id,
          prompt_id: prompt.id,
          category: prompt.category,
          prompt: prompt.prompt,
          observation_run: run,
          observed_at: new Date().toISOString(),
          product: 'chatgpt-web',
          mode: 'search',
          cited: false,
          candidate_basis: `automation_error: ${error?.message || String(error)}`,
          automation_error: true,
        };
        await handle.write(`${JSON.stringify(observation)}\n`);
        console.error(`  ERROR: ${error?.message || error}`);
      }
      await handle.sync();
      if (delayMs > 0) await sleep(delayMs);
    }
  }
} finally {
  await handle.close();
  await context.close();
  await browser.close();
}

console.log(`Finished ${prompts.length * runs} observation runs.`);
