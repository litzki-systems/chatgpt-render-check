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

const promptsFile = path.resolve(args.get('prompts') ?? 'experiments/public-chatgpt-baseline/prompts-study-v3.jsonl');
// Default output filename is derived from the prompt catalog and run date,
// not a fixed "raw-observations.jsonl": a run against a different catalog
// (or a diagnostic run on a different day) then lands in its own file
// instead of silently appending to -- and auto-committing/pushing onto --
// whatever an earlier, unrelated run already wrote there. Pass --out
// explicitly to keep appending to a specific existing file across
// multiple invocations of the same batch.
const catalogTag = path.basename(promptsFile).replace(/^prompts-study-/, '').replace(/\.jsonl$/, '');
const runDateTag = new Date().toISOString().slice(0, 10);
const outputFile = path.resolve(args.get('out') ?? `experiments/public-chatgpt-baseline/raw-observations-${catalogTag}-${runDateTag}.jsonl`);
const screenshotDir = path.resolve(args.get('screenshots') ?? 'playwright/observation-screenshots');
const runs = Number(args.get('runs') ?? 3);
const start = Number(args.get('start') ?? 1);
const limit = Number(args.get('limit') ?? 50);
const delayMs = Number(args.get('delay-ms') ?? 1500);
const timeoutMs = Number(args.get('timeout-ms') ?? 90000);
const responseWaitMs = Number(args.get('response-wait-ms') ?? 30000);
const concurrency = Math.max(1, Number(args.get('concurrency') ?? 4));
const screenshot = args.get('screenshot') !== 'false';
const profileBase = path.resolve(args.get('profile') ?? 'playwright/chrome-profile');
const gitSync = args.get('git-sync') !== 'false';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function textOf(locator) { try { return (await locator.innerText()).trim(); } catch { return ''; } }
async function clickVisible(locator) { try { if (await locator.isVisible({ timeout: 1200 })) { await locator.click(); return true; } } catch {} return false; }

// Returns which UI path successfully clicked a search control, or null if
// none did. Deliberately NOT a boolean: a successful click is evidence
// that a control was found and pressed, not proof that the answer was
// produced with web search on. The control is a toggle, so a click can
// also turn an already-active search OFF and still report success here.
// What actually happened is recorded post hoc in search_evidence.
async function activateSearch(page) {
  const direct = [page.getByRole('button', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(), page.getByRole('menuitem', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first()];
  for (const item of direct) if (await clickVisible(item)) return 'direct-control';
  const addButton = page.getByRole('button', { name: /Dateien und mehr hinzufügen|Add files and more/i }).first();
  if (await clickVisible(addButton)) {
    await page.waitForTimeout(300);
    const menuItems = [page.getByRole('menuitem', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(), page.getByRole('button', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(), page.getByText(/^(Search|Web search|Suchen|Websuche)$/i).first()];
    for (const item of menuItems) if (await clickVisible(item)) return 'add-menu';
  }
  const composer = page.locator('textarea').last();
  if (await composer.isVisible({ timeout: 1000 })) {
    await composer.fill('/'); await page.waitForTimeout(300);
    const slash = [page.getByRole('option', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(), page.getByRole('menuitem', { name: /^(Search|Web search|Suchen|Websuche)$/i }).first(), page.getByText(/^(Search|Web search|Suchen|Websuche)$/i).first()];
    for (const item of slash) if (await clickVisible(item)) return 'slash-command';
    await composer.fill('');
  }
  return null;
}

async function waitStable(page) {
  const started = Date.now(); let previous = ''; let stableSince = 0;
  while (Date.now() - started < responseWaitMs) {
    const current = await textOf(page.locator('body'));
    if (current && current === previous) { if (!stableSince) stableSince = Date.now(); if (Date.now() - stableSince >= 1200) return; }
    else { stableSince = 0; previous = current; }
    await sleep(300);
  }
}

function normalizeSourceUrl(value) {
  if (!value) return null;
  const markdown = value.match(/^\[.*?\]\((https?:\/\/[^)]+)\)$/i);
  const candidate = markdown ? markdown[1] : value;
  try { const parsed = new URL(candidate); if (!/^https?:$/i.test(parsed.protocol)) return null; parsed.hash = ''; return parsed.toString(); } catch { return null; }
}
function cleanSourceTitle(value) { return (value || '').replace(/^[A-Z]{1,3}(?=[A-Z][a-z])/, '').replace(/\s+/g, ' ').trim() || null; }
function isExternalUrl(value) { const url = normalizeSourceUrl(value); return !!url && !/^(https?:\/\/)?(chatgpt\.com|(?:[^./]+\.)*openai\.com|(?:[^./]+\.)*chatgpt\.com)(\/|$)/i.test(url); }

async function collectInlineCitationLinks(page) {
  try {
    const links = await page.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => ({ href: a.href, text: (a.textContent || '').trim(), aria: a.getAttribute('aria-label') || '' })));
    return links.filter((item) => isExternalUrl(item.href)).map((item) => ({ href: normalizeSourceUrl(item.href), text: cleanSourceTitle(item.text), aria: cleanSourceTitle(item.aria) }));
  } catch { return []; }
}

async function collectSources(page, sourcesPanelOpened) {
  if (!sourcesPanelOpened) return [];
  const dialog = page.getByRole('dialog').last();
  try {
    if (!(await dialog.isVisible({ timeout: 1000 }))) return [];
    const links = await dialog.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => ({ href: a.href, text: (a.textContent || '').trim(), aria: a.getAttribute('aria-label') || '' })));
    const seen = new Set(); const unique = [];
    for (const item of links) { const href = normalizeSourceUrl(item.href); if (!href || !isExternalUrl(href) || seen.has(href)) continue; seen.add(href); unique.push({ href, text: cleanSourceTitle(item.text), aria: cleanSourceTitle(item.aria) }); }
    return unique;
  } catch { return []; }
}
function sourceMatchesInline(source, inlineLinks) { return inlineLinks.some((item) => item.href === source.href) ? { cited: true, evidence: 'exact inline href match' } : { cited: false, evidence: null }; }
function git(args) { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
function sync(label) { if (!gitSync) return; const rel = path.relative(process.cwd(), outputFile); git(['add', '--', rel]); try { git(['diff', '--cached', '--quiet', '--', rel]); return; } catch {} git(['commit', '-m', `Record ChatGPT Search observations: ${label}`]); git(['push', 'origin', 'HEAD']); }
async function existingIds() { const ids = new Set(); try { for (const line of (await fs.readFile(outputFile, 'utf8')).split(/\r?\n/).filter(Boolean)) { try { const r = JSON.parse(line); if (r.id) ids.add(r.id); } catch {} } } catch (e) { if (e.code !== 'ENOENT') throw e; } return ids; }
function nextRun(id, ids) { let max = 0; for (const x of ids) if (x.startsWith(`${id}-run`)) max = Math.max(max, Number(x.slice(id.length + 4)) || 0); return max + 1; }

const MAX_ATTEMPTS = 2; // one retry on a crashed/stale target, then record failure

// One attempt at one observation, on a caller-supplied fresh page. Returns
// the record on success; throws on any failure, including a page that
// completed without a Playwright error but never actually held a
// conversation (see the response-text check below).
async function attemptObservation(page, id, prompt, run) {
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: timeoutMs }); await page.waitForTimeout(500);
  const activationMethod = await activateSearch(page);
  if (!activationMethod) throw new Error('Could not explicitly activate ChatGPT Search via the + tool picker');
  const composer = page.locator('textarea').last(); await composer.waitFor({ state: 'visible', timeout: timeoutMs }); await composer.fill(prompt.prompt); await composer.press('Enter'); await waitStable(page);
  const inlineCitationLinks = await collectInlineCitationLinks(page);
  let sourcesOpened = false;
  try { const b = page.getByRole('button', { name: /^(Sources?|Quellen)$/i }).last(); if (await b.isVisible({ timeout: 800 })) { await b.click(); sourcesOpened = true; await page.waitForTimeout(400); } } catch {}
  const sources = await collectSources(page, sourcesOpened);
  const classifiedSources = sources.map((source, n) => { const match = sourceMatchesInline(source, inlineCitationLinks); return { url: source.href, title: source.text || source.aria || null, source_position: n + 1, citation_visible: match.cited, citation_evidence: match.evidence, candidate_basis: match.cited ? null : 'shown in Sources panel, no exact inline source link captured before panel opening' }; });
  let screenshotPath = null; if (screenshot) { screenshotPath = path.join(screenshotDir, `${id}.png`); await page.screenshot({ path: screenshotPath, fullPage: true }); }
  const responseText = await textOf(page.locator('body'));
  // NOTE: a run can complete every step above without Playwright ever
  // throwing and still hold no usable answer -- batch-1-30 has 8 such
  // rows, and they are not one failure mode: 2 were caught mid-stream
  // ("Onlinesuche läuft" / search still running), 1 got only the UI's
  // boilerplate footer with no answer, 1 has a real first answer followed
  // by a second, failed turn ("Verbindung nicht möglich" / connection
  // lost), and the remaining 4 are genuine complete answers that simply
  // surfaced zero sources -- which is a legitimate observation, not a
  // failure. Distinguishing these from response_text alone turned out
  // unreliable: a submitted-prompt-presence check misses all 8 (the
  // prompt is echoed even in the stuck-streaming case), and a
  // length-after-"ChatGPT:" check both under- and over-fires (the fixed
  // "ChatGPT ist KI und kann Fehler machen..." footer pads every case
  // past any length threshold, and a second, failed turn's marker can
  // shadow a real first answer). No such check is implemented here --
  // see docs/prompt-category-study.md's discipline on not shipping an
  // unverified heuristic. This class of failure needs a live, visible run
  // to diagnose (watching whether the UI genuinely gets stuck, times out,
  // or drops the connection), not more pattern-matching against 8 logged
  // examples. The retry loop below does NOT help with this class: none of
  // these 8 rows threw, so none would have been retried by it either.
  // search_evidence replaces the former `search_activated: true`. That
  // field was set unconditionally: reaching this line only proves the
  // activation click succeeded (the throw above guarantees that much),
  // never that the answer was produced with web search on. These four
  // observations are what was actually seen; whether that amounts to a
  // searched answer is decided downstream (chatgpt-search-normalize.mjs),
  // from the evidence rather than from an assumption made here.
  const searchEvidence = { activation_method: activationMethod, sources_panel_present: sourcesOpened, external_source_count: classifiedSources.length, inline_citation_count: inlineCitationLinks.length };
  return { id, prompt_id: prompt.id, category: prompt.category, prompt: prompt.prompt, observation_run: String(run), observed_at: new Date().toISOString(), product: 'chatgpt-web', mode: 'search', search_evidence: searchEvidence, sources_panel_opened: sourcesOpened, response_url: page.url(), screenshot_path: screenshotPath ? path.relative(process.cwd(), screenshotPath) : null, source_count: classifiedSources.length, sources: classifiedSources, inline_citation_links: inlineCitationLinks, response_text: responseText };
}

async function runObservation(prompt, run, ids, worker) {
  const id = `${prompt.id}-run${String(run).padStart(3, '0')}`;
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // A fresh page per attempt, in the same worker context: a crashed
    // target's page object is unusable, and reusing it (even after
    // reload) risks reloading into the same crashed renderer process.
    const page = await worker.context.newPage();
    page.setDefaultTimeout(timeoutMs);
    console.log(`Running ${id}${attempt > 1 ? ` (retry ${attempt}/${MAX_ATTEMPTS})` : ''}: ${prompt.prompt}`);
    try {
      const record = await attemptObservation(page, id, prompt, run);
      worker.records.push(record); ids.add(id);
      console.log(`  captured ${record.source_count} sources (${record.sources.filter((s) => s.citation_visible).length} matched inline)`);
      return;
    } catch (error) {
      lastError = error;
      console.error(`  ERROR (attempt ${attempt}/${MAX_ATTEMPTS}): ${error.message || error}`);
    } finally {
      // The target may already be gone (that is the failure this retries
      // on); a close() on a dead target must not itself throw.
      await page.close().catch(() => {});
    }
  }
  const record = { id, prompt_id: prompt.id, category: prompt.category, prompt: prompt.prompt, observation_run: String(run), observed_at: new Date().toISOString(), product: 'chatgpt-web', mode: 'search', automation_error: true, error: lastError.message || String(lastError), attempts: MAX_ATTEMPTS, sources: [] };
  worker.records.push(record); ids.add(id); console.error(`  FAILED after ${MAX_ATTEMPTS} attempts: ${record.error}`);
}

async function main() {
  const prompts = (await fs.readFile(promptsFile, 'utf8')).split(/\r?\n/).filter(Boolean).map(JSON.parse).slice(start - 1, start - 1 + limit); await fs.mkdir(path.dirname(outputFile), { recursive: true }); if (screenshot) await fs.mkdir(screenshotDir, { recursive: true });
  const ids = await existingIds(); const jobs = []; for (const prompt of prompts) { let run = nextRun(prompt.id, ids); for (let i = 0; i < runs; i++, run++) jobs.push({ prompt, run }); }
  const records = []; let cursor = 0;
  async function worker(workerId) { const context = await chromium.launchPersistentContext(path.resolve(`${profileBase}-worker-${workerId}`), { channel: 'chrome', headless: false }); const workerState = { context, records }; try { while (cursor < jobs.length) { const job = jobs[cursor++]; await runObservation(job.prompt, job.run, ids, workerState); if (delayMs) await sleep(delayMs); } } finally { await context.close(); } }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, (_, i) => worker(i + 1))); records.sort((a, b) => a.observed_at.localeCompare(b.observed_at));
  const existing = await fs.readFile(outputFile, 'utf8').catch(() => ''); const handle = await fs.open(outputFile, 'a'); try { const existingSet = new Set(existing.split(/\r?\n/).filter(Boolean).map((line) => { try { return JSON.parse(line).id; } catch { return null; } }).filter(Boolean)); for (const record of records) if (!existingSet.has(record.id)) await handle.write(`${JSON.stringify(record)}\n`); } finally { await handle.close(); }
  if (gitSync && records.length) { sync(`${path.basename(outputFile)} batch ${start}-${start + prompts.length - 1}`); console.log(`synced ${records.length} raw observations to Git`); } console.log(`Finished ${jobs.length} observation runs with concurrency ${Math.min(concurrency, jobs.length)}.`);
}
main();
