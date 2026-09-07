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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function textOf(locator) { try { return (await locator.innerText()).trim(); } catch { return ''; } }
async function clickVisible(locator) { try { if (await locator.isVisible({ timeout: 1500 })) { await locator.click(); return true; } } catch {} return false; }

async function activateSearch(page) {
  const direct = [
    page.getByRole('button', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(),
    page.getByRole('menuitem', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(),
  ];
  for (const item of direct) if (await clickVisible(item)) return true;

  const addButton = page.getByRole('button', { name: /Dateien und mehr hinzufügen|Add files and more/i }).first();
  if (await clickVisible(addButton)) {
    await page.waitForTimeout(500);
    const menuItems = [
      page.getByRole('menuitem', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(),
      page.getByRole('button', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(),
      page.getByText(/^(Search|Web search|Suchen|Websuche)$/i).first(),
    ];
    for (const item of menuItems) if (await clickVisible(item)) return true;
  }

  const composer = page.locator('textarea').last();
  if (await composer.isVisible({ timeout: 1000 })) {
    await composer.fill('/');
    await page.waitForTimeout(500);
    const slash = [
      page.getByRole('option', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(),
      page.getByRole('menuitem', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(),
      page.getByText(/^(Search|Web search|Suchen|Websuche)$/i).first(),
    ];
    for (const item of slash) if (await clickVisible(item)) return true;
    await composer.fill('');
  }
  return false;
}

async function waitStable(page) {
  const started = Date.now(); let previous = ''; let stableSince = 0;
  while (Date.now() - started < responseWaitMs) {
    const current = await textOf(page.locator('body'));
    if (current && current === previous) { if (!stableSince) stableSince = Date.now(); if (Date.now() - stableSince >= 2000) return; }
    else { stableSince = 0; previous = current; }
    await sleep(500);
  }
}

async function collectSources(page) {
  const containers = [page.getByRole('dialog').last(), page.locator('[data-testid*="source" i]').last(), page.locator('aside').last()];
  for (const container of containers) {
    try {
      if (!(await container.isVisible({ timeout: 500 }))) continue;
      const links = await container.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => ({ href: a.href, text: (a.textContent || '').trim(), aria: a.getAttribute('aria-label') || '' })));
      const seen = new Set(); const unique = [];
      for (const item of links) {
        if (!/^https?:\/\//i.test(item.href) || /^(https?:\/\/)?(chatgpt\.com|openai\.com)(\/|$)/i.test(item.href) || seen.has(item.href)) continue;
        seen.add(item.href); unique.push(item);
      }
      if (unique.length) return unique;
    } catch {}
  }
  return [];
}

function git(args) { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
function sync(label) {
  if (!gitSync) return;
  const rel = path.relative(process.cwd(), outputFile);
  git(['add', '--', rel]);
  try { git(['diff', '--cached', '--quiet', '--', rel]); return; } catch {}
  git(['commit', '-m', `Record ChatGPT Search observations: ${label}`]);
  git(['push', 'origin', 'HEAD']);
  console.log(`  synced raw observations to Git: ${label}`);
}

async function existingIds() {
  const ids = new Set();
  try { for (const line of (await fs.readFile(outputFile, 'utf8')).split(/\r?\n/).filter(Boolean)) { try { const r = JSON.parse(line); if (r.id) ids.add(r.id); } catch {} } }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  return ids;
}
function nextRun(id, ids) { let max = 0; for (const x of ids) if (x.startsWith(`${id}-run`)) max = Math.max(max, Number(x.slice(id.length + 4)) || 0); return max + 1; }

async function main() {
  const prompts = (await fs.readFile(promptsFile, 'utf8')).split(/\r?\n/).filter(Boolean).map(JSON.parse).slice(start - 1, start - 1 + limit);
  await fs.mkdir(path.dirname(outputFile), { recursive: true }); await fs.mkdir(screenshotDir, { recursive: true });
  const ids = await existingIds(); sync('bootstrap');
  const handle = await fs.open(outputFile, 'a');
  const context = await chromium.launchPersistentContext(profileDir, { channel: 'chrome', headless: false });
  const page = await context.newPage(); page.setDefaultTimeout(timeoutMs);
  try {
    for (const prompt of prompts) {
      let run = nextRun(prompt.id, ids);
      for (let i = 0; i < runs; i++, run++) {
        const id = `${prompt.id}-run${String(run).padStart(3, '0')}`; console.log(`Running ${id}: ${prompt.prompt}`);
        try {
          await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: timeoutMs }); await page.waitForTimeout(1200);
          if (!(await activateSearch(page))) throw new Error('Could not explicitly activate ChatGPT Search via the + tool picker');
          const composer = page.locator('textarea').last(); await composer.waitFor({ state: 'visible', timeout: timeoutMs });
          await composer.fill(prompt.prompt); await composer.press('Enter'); await waitStable(page);
          let sourcesOpened = false;
          try { const b = page.getByRole('button', { name: /^Sources?$/i }).last(); if (await b.isVisible({ timeout: 1200 })) { await b.click(); sourcesOpened = true; await page.waitForTimeout(800); } } catch {}
          const sources = await collectSources(page);
          const screenshotPath = path.join(screenshotDir, `${id}.png`); await page.screenshot({ path: screenshotPath, fullPage: true });
          const record = { id, prompt_id: prompt.id, category: prompt.category, prompt: prompt.prompt, observation_run: String(run), observed_at: new Date().toISOString(), product: 'chatgpt-web', mode: 'search', search_activated: true, sources_panel_opened: sourcesOpened, response_url: page.url(), screenshot_path: path.relative(process.cwd(), screenshotPath), source_count: sources.length, sources: sources.map((s, n) => ({ url: s.href, title: s.text || s.aria || null, source_position: n + 1, citation_visible: true })), response_text: (await textOf(page.locator('body'))).slice(-50000) };
          await handle.write(`${JSON.stringify(record)}\n`); await handle.sync(); ids.add(id); console.log(`  captured ${record.source_count} external URLs`); console.log(`  screenshot: ${record.screenshot_path}`); sync(id);
        } catch (error) {
          const record = { id, prompt_id: prompt.id, category: prompt.category, prompt: prompt.prompt, observation_run: String(run), observed_at: new Date().toISOString(), product: 'chatgpt-web', mode: 'search', automation_error: true, error: error.message || String(error), sources: [] };
          await handle.write(`${JSON.stringify(record)}\n`); await handle.sync(); ids.add(id); console.error(`  ERROR: ${record.error}`); sync(id);
        }
        if (delayMs > 0) await sleep(delayMs);
      }
    }
  } finally { await handle.close(); await context.close(); console.log(`Finished ${prompts.length * runs} observation runs.`); }
}
main();
