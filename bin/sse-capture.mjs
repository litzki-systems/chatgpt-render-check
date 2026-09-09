#!/usr/bin/env node
// Private, unpublished tool. See docs/fidelity-protocol.md ("Debug-header
// capture") for what this does, why it exists, and its source attribution.
//
// Records the raw SSE debug stream from a search-grounded ChatGPT answer by
// setting x-web-mobile-stream-debug-recording: 1 on /backend-api/conversation
// requests, via a window.fetch wrapper installed with page.addInitScript().
// page.route() is deliberately not used — it breaks the live stream.
//
// One prompt per invocation. First run opens a visible browser against a
// persistent profile under .auth/ (gitignored) for manual login; later runs
// reuse that profile. No credentials are stored or entered by this script.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const prompt = process.argv[2];
if (!prompt || process.argv.length > 3) {
  console.error('Usage: node bin/sse-capture.mjs "<prompt>"');
  console.error('One prompt per invocation. See docs/fidelity-protocol.md.');
  process.exit(1);
}

const authDir = path.resolve('.auth');
const capturesDir = path.resolve('captures');
await fs.mkdir(capturesDir, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const captureFile = path.join(capturesDir, `${timestamp}.sse`);
const fh = await fs.open(captureFile, 'a');

console.log(`chatgpt-render-check / sse-capture: writing raw stream to ${captureFile}`);
console.log('If this is the first run, sign in by hand in the browser window that opens.');

const context = await chromium.launchPersistentContext(authDir, { headless: false, channel: 'chrome' });
const page = context.pages()[0] ?? (await context.newPage());

let chunkCount = 0;
let upstreamSeen = false;

await page.exposeBinding('__sseCaptureChunk', async (_source, text) => {
  chunkCount += 1;
  await fh.write(text, null, 'utf8');
});

await page.exposeBinding('__sseCaptureUpstream', async (_source, value) => {
  if (upstreamSeen) return;
  upstreamSeen = true;
  console.log('data-web-mobile-stream-debug-upstream observed:', value);
  await fh.write(`\n[[sse-capture: data-web-mobile-stream-debug-upstream]] ${value}\n`, null, 'utf8');
});

await page.addInitScript(() => {
  const originalFetch = window.fetch;

  window.fetch = async function patchedFetch(input, init) {
    const url = typeof input === 'string' ? input : input?.url;
    const isConversation = typeof url === 'string' && url.includes('/backend-api/conversation');

    let finalInit = init;
    if (isConversation) {
      const headers = new Headers(init?.headers ?? (typeof input !== 'string' ? input.headers : undefined));
      headers.set('x-web-mobile-stream-debug-recording', '1');
      finalInit = { ...init, headers };
    }

    const response = await originalFetch(input, finalInit);

    if (!isConversation || !response.body) {
      return response;
    }

    const [pageBranch, captureBranch] = response.body.tee();

    (async () => {
      const reader = captureBranch.getReader();
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          if (text && window.__sseCaptureChunk) {
            window.__sseCaptureChunk(text);
          }
        }
      } catch (err) {
        console.error('sse-capture: capture branch read error', err);
      }
    })();

    if (!window.__sseUpstreamObserverInstalled) {
      window.__sseUpstreamObserverInstalled = true;
      const observer = new MutationObserver(() => {
        const el = document.querySelector('[data-web-mobile-stream-debug-upstream]');
        if (el) {
          const value = el.getAttribute('data-web-mobile-stream-debug-upstream');
          if (value && window.__sseCaptureUpstream) {
            window.__sseCaptureUpstream(value);
          }
        }
      });
      observer.observe(document.documentElement, {
        attributes: true,
        subtree: true,
        attributeFilter: ['data-web-mobile-stream-debug-upstream'],
      });
    }

    return new Response(pageBranch, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };
});

await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });

const composerSelector = '#prompt-textarea';
await page.waitForSelector(composerSelector, { timeout: 120000 });
await page.click(composerSelector);
await page.keyboard.type(prompt, { delay: 10 });
await page.keyboard.press('Enter');

console.log('Prompt submitted. Waiting for the response stream to finish...');

try {
  const stopButton = 'button[aria-label="Stop generating"], button[aria-label="Stop streaming"]';
  await page.waitForSelector(stopButton, { timeout: 20000 });
  await page.waitForSelector(stopButton, { state: 'detached', timeout: 240000 });
} catch {
  console.log('Stop-button signal not observed; falling back to a fixed grace period.');
  await page.waitForTimeout(25000);
}

await page.waitForTimeout(2000);
await fh.close();
await context.close();

console.log(`Done. ${chunkCount} chunk(s) written. Raw capture: ${captureFile}`);
if (!upstreamSeen) {
  console.log('data-web-mobile-stream-debug-upstream did not fire on this run (as expected per source report).');
}
