import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const authFile = path.resolve('playwright/.auth/chatgpt.json');
await fs.mkdir(path.dirname(authFile), { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: false });
const context = await browser.newContext();
const page = await context.newPage();
await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 90000 });
console.log('Log in to ChatGPT in the opened Chrome window.');
console.log('When the normal ChatGPT interface is visible, press Enter here.');
await new Promise((resolve) => { process.stdin.resume(); process.stdin.once('data', resolve); });
await context.storageState({ path: authFile });
await context.close();
await browser.close();
console.log(`Saved ChatGPT session to ${authFile}`);
