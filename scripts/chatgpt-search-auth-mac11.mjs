import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const sourceDir = path.join(os.homedir(), 'Library/Application Support/Google/Chrome');
const automationDir = path.resolve('playwright/chrome-profile');
const authFile = path.resolve('playwright/.auth/chatgpt.json');

try {
  execFileSync('pgrep', ['-x', 'Google Chrome'], { stdio: 'ignore' });
  throw new Error('Google Chrome is still running. Quit Chrome completely, then run this command again.');
} catch (error) {
  if (error?.message?.startsWith('Google Chrome is still running')) throw error;
}

await fs.access(sourceDir);
await fs.mkdir(path.dirname(automationDir), { recursive: true });
await fs.mkdir(path.dirname(authFile), { recursive: true });

console.log('Copying the existing Chrome profile into the local automation profile.');
console.log('The source profile is left unchanged.');

execFileSync('rsync', [
  '-a',
  '--delete',
  '--exclude=Cache/',
  '--exclude=Code Cache/',
  '--exclude=GPUCache/',
  '--exclude=ShaderCache/',
  '--exclude=GrShaderCache/',
  '--exclude=Service Worker/CacheStorage/',
  `${sourceDir}/`,
  `${automationDir}/`,
], { stdio: 'inherit' });

const context = await chromium.launchPersistentContext(automationDir, {
  channel: 'chrome',
  headless: false,
});
const page = await context.newPage();
await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 90000 });
console.log('Automation Chrome is open with the copied profile.');
console.log('Verify that ChatGPT is already logged in.');
console.log('If the account is logged out, use your normal login method.');
console.log('When the normal ChatGPT interface is visible, press Enter here.');
await new Promise((resolve) => {
  process.stdin.resume();
  process.stdin.once('data', resolve);
});
await context.storageState({ path: authFile });
await context.close();
console.log(`Saved authenticated state to ${authFile}`);
