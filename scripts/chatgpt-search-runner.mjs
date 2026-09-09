// SUPERSEDED by scripts/chatgpt-search-runner-v2.mjs, which is what
// `npm run observe:chatgpt` runs. Kept for reference only.
//
// Output from this version is NOT usable: it writes `search_activated`,
// which records only whether its activation click succeeded, and
// chatgpt-search-normalize.mjs now requires the `search_evidence` object
// v2 produces instead. Runs recorded here are counted as
// skipped_no_search_evidence and contribute nothing.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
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
const outputFile = path.resolve(args.get('out') ?? 'experiments/public-chatgpt-baseline/raw-observations.jsonl');
const screenshotDir = path.resolve(args.get('screenshots') ?? 'playwright/observation-screenshots');
const runs = Number(args.get('runs') ?? 3);
const start = Number(args.get('start') ?? 1);
const limit = Number(args.get('limit') ?? 50);
const delayMs = Number(args.get('delay-ms') ?? 5000);
const timeoutMs = Number(args.get('timeout-ms') ?? 90000);
const responseWaitMs = Number(args.get('response-wait-ms') ?? 30000);
const profileDir = path.resolve(args.get('profile') ?? 'playwright/chrome-profile');
const gitSync = args.get('git-sync') !== 'false';

if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs must be a positive integer');
if (!Number.isInteger(start) || start < 1) throw new Error('--start must be >= 1');
if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit must be >= 1');

const prompts = (await fs.readFile(promptsFile, 'utf8')).split(/\r?\n/).filter(Boolean).map(JSON.parse).slice(start - 1, start - 1 + limit);
if (!prompts.length) throw new Error('No prompts selected');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function textOf(locator) {
  try { return (await locator.innerText()).trim(); } catch { return ''; }
}

async function clickVisible(locator) {
  try {
    if (await locator.isVisible({ timeout: 1500 })) {
      await locator.click();
      return true;
    }
  } catch {}
  return false;
}

async function clickSearch(page) {
  const directSearch = [
    page.getByRole('button', { name: /^Search$/i }).first(),
    page.getByRole('menuitem', { name: /^Search$/i }).first(),
    page.getByText('Search', { exact: true }).first(),
  ];
  for (const candidate of directSearch) {
    if (await clickVisible(candidate)) return true;
  }

  const tools = [
    page.getByRole('button', { name: /view all tools|open tools|tools/i }).first(),
    page.locator('button').filter({ hasText: /Tools/i }).first(),
  ];
  for (const candidate of tools) {
    if (await clickVisible(candidate)) {
      await page.waitForTimeout(400);
      const searchAfterMenu = [
        page.getByRole('menuitem', { name: /^(Search|Web search)$/i }).first(),
        page.getByRole('button', { name: /^(Search|Web search)$/i }).first(),
        page.getByText(/^(Search|Web search)$/i).first(),
      ];
      for (const searchCandidate of searchAfterMenu) {
        if (await clickVisible(searchCandidate)) return true;
      }
    }
  }

  // Current ChatGPT also exposes Search through the slash command menu.
  const composer = page.locator('textarea').last();
  try {
    if (await composer.isVisible({ timeout: 1000 })) {
      await composer.fill('/');
      await page.waitForTimeout(500);
      const slashSearch = [
        page.getByRole('option', { name: /^(Search|Web search)$/i }).first(),
        page.getByRole('menuitem', { name: /^(Search|Web search)$/i }).first(),
        page.getByText(/^(Search|Web search)$/i).first(),
      ];
      for (const candidate of slashSearch) {
        if (await clickVisible(candidate)) return true;
      }
      await composer.fill('');
    }
  } catch {}

  return false;
}

async function collectSources(page) {
  const containers = [
    page.getByRole('dialog').last(),
    page.locator('[data-testid*="source" i]').last(),
    page.locator('aside').last(),
  ];

  for (const container of containers) {
    try {
      if (!(await container.isVisible({ timeout: 500 }))) continue;
      const links = await container.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => ({
        href: a.href,
        text: (a.textContent || '').trim(),
        aria: a.getAttribute('aria-label') || '',
      })));
      const unique = [];
      const seen = new Set();
      for (const item of links) {
        if (!/^https?:\/\//i.test(item.href)) continue;
        if (/^(https?:\/\/)?(chatgpt\.com|openai\.com)(\/|$)/i.test(item.href)) continue;
        if (seen.has(item.href)) continue;
        seen.add(item.href);
        unique.push(item);
      }
      if (unique.length) return unique;
    } catch {}
  }

  return [];
}

async function waitForStableResponse(page) {
  const started = Date.now();
  let previous = '';
  let stableSince = 0;
  while (Date.now() - started < responseWaitMs) {
    const current = await textOf(page.locator('body'));
    if (current && current === previous) {
      if (!stableSince) stableSince = Date.now();
      if (Date.now() - stableSince >= 2000) return;
    } else {
      stableSince = 0;
      previous = current;
    }
    await sleep(500);
  }
}

function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function syncRawData(label) {
  if (!gitSync) return;
  const relativeOutput = path.relative(process.cwd(), outputFile);
  if (!relativeOutput || relativeOutput.startsWith('..') || path.isAbsolute(relativeOutput)) {
    throw new Error(`Observation output must be inside the Git repository: ${outputFile}`);
  }
  try {
    runGit(['add', '--', relativeOutput]);
    try {
      runGit(['diff', '--cached', '--quiet', '--', relativeOutput]);
      return;
    } catch {}
    runGit(['commit', '-m', `Record ChatGPT Search observations: ${label}`]);
    runGit(['push', 'origin', 'HEAD']);
    console.log(`  synced raw observations to Git: ${label}`);
  } catch (error) {
    const detail = error?.stderr?.toString().trim() || error?.message || String(error);
    throw new Error(`Git sync failed after raw data was written: ${detail}`);
  }
}

async function loadExistingIds() {
  const ids = new Set();
  try {
    const text = await fs.readFile(outputFile, 'utf8');
    for (const line of text.split(/\r?\n/).filter(Boolean)) {
      try {
        const record = JSON.parse(line);
        if (record.id) ids.add(record.id);
      } catch {}
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  return ids;
}

function nextRunNumber(promptId, existingIds) {
  const prefix = `${promptId}-run`;
  let max = 0;
  for (const id of existingIds) {
    if (!id.startsWith(prefix)) continue;
    const value = Number(id.slice(prefix.length));
    if (Number.isInteger(value) && value > max) max = value;
  }
  return max + 1;
}

async function runObservation(page, prompt, run) {
  const observedAt = new Date().toISOString();
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: timeoutMs });
  await page.waitForTimeout(1500);
  const searchActivated = await clickSearch(page);
  if (!searchActivated) {
    const diagnostic = await page.locator('button').evaluateAll((buttons) => buttons
      .filter((button) => {
        const rect = button.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((button) => ({
        text: (button.innerText || '').trim(),
        aria: button.getAttribute('aria-label') || '',
        title: button.getAttribute('title') || '',
      }))
      .slice(-30));
    throw new Error(`Could not explicitly activate ChatGPT Search via the tools menu. Visible buttons: ${JSON.stringify(diagnostic)}`);
  }
  const composer = page.locator('textarea').last();
  await composer.waitFor({ state: 'visible', timeout: timeoutMs });
  await composer.fill(prompt.prompt);
  await composer.press('Enter');
  await waitForStableResponse(page);

  let sourcesOpened = false;
  try {
    const button = page.getByRole('button', { name: /^Sources?$/i }).last();
    if (await button.isVisible({ timeout: 1200 })) {
      await button.click();
      sourcesOpened = true;
      await page.waitForTimeout(1000);
    }
  } catch {}

  const sources = await collectSources(page);
  const screenshotPath = path.join(screenshotDir, `${prompt.id}-run${String(run).padStart(3, '0')}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: true });
  return {
    id: `${prompt.id}-run${String(run).padStart(3, '0')}`,
    prompt_id: prompt.id,
    category: prompt.category,
    prompt: prompt.prompt,
    observation_run: String(run),
    observed_at: observedAt,
    product: 'chatgpt-web',
    mode: 'search',
    search_activated: searchActivated,
    sources_panel_opened: sourcesOpened,
    response_url: page.url(),
    screenshot_path: path.relative(process.cwd(), screenshotPath),
    source_count: sources.length,
    sources: sources.map((source, index) => ({
      url: source.href,
      title: source.text || source.aria || null,
      source_position: index + 1,
      citation_visible: true,
    })),
    response_text: (await textOf(page.locator('body'))).slice(-50000),
  };
}

await fs.mkdir(path.dirname(outputFile), { recursive: true });
await fs.mkdir(screenshotDir, { recursive: true });
const handle = await fs.open(outputFile, 'a');
const existingIds = await loadExistingIds();
if (gitSync) syncRawData('bootstrap');
const context = await chromium.launchPersistentContext(profileDir, {
  channel: 'chrome',
  headless: false,
});
const page = await context.newPage();
page.setDefaultTimeout(timeoutMs);

try {
  for (const prompt of prompts) {
    let run = nextRunNumber(prompt.id, existingIds);
    for (let count = 0; count < runs; count += 1, run += 1) {
      const id = `${prompt.id}-run${String(run).padStart(3, '0')}`;
      console.log(`Running ${id}: ${prompt.prompt}`);
      try {
        const observation = await runObservation(page, prompt, run);
        await handle.write(`${JSON.stringify(observation)}\n`);
        await handle.sync();
        existingIds.add(observation.id);
        console.log(`  captured ${observation.source_count} external URLs`);
        console.log(`  screenshot: ${observation.screenshot_path}`);
        syncRawData(observation.id);
      } catch (error) {
        const record = {
          id,
          prompt_id: prompt.id,
          category: prompt.category,
          prompt: prompt.prompt,
          observation_run: String(run),
          observed_at: new Date().toISOString(),
          product: 'chatgpt-web',
          mode: 'search',
          automation_error: true,
          error: error?.message || String(error),
          sources: [],
        };
        await handle.write(`${JSON.stringify(record)}\n`);
        await handle.sync();
        existingIds.add(id);
        console.error(`  ERROR: ${error?.message || error}`);
        syncRawData(id);
      }
      if (delayMs > 0) await sleep(delayMs);
    }
  }
} finally {
  await handle.close();
  await context.close();
  console.log(`Finished ${prompts.length * runs} observation runs.`);
}
