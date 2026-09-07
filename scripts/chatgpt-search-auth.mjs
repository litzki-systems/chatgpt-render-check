import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const authDir = path.resolve('playwright/.auth');
const authFile = path.join(authDir, 'chatgpt.json');

await fs.mkdir(authDir, { recursive: true });

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
const page = await context.newPage();

console.log('Opening ChatGPT. Sign in manually in the browser window.');
console.log('When the normal ChatGPT conversation interface is visible, press Enter here.');
await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });

await new Promise((resolve) => {
  process.stdin.resume();
  process.stdin.once('data', resolve);
});

await context.storageState({ path: authFile });
console.log(`Saved authenticated browser state to ${authFile}`);
console.log('The file is local and ignored by git. Do not upload it.');

await browser.close();
