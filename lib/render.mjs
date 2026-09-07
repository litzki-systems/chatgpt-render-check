import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(__dirname, '..', 'scripts', 'html2text_render.py');

const DEFAULT_CHUNK_WORDS = 170; // matches the chunk size observed in the Peec AI control test
const DEFAULT_VISIBLE_CHUNKS = 3; // hypothesis from that same control test, not a confirmed spec
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_USER_AGENT = 'ChatGPTRenderCheck/1.0';

/**
 * HTML -> Markdown via the Python html2text renderer (scripts/html2text_render.py).
 */
export function renderAsMarkdown(html, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const proc = execFile(
      'python3',
      [SCRIPT],
      { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr?.trim() || err.message));
        resolve(stdout);
      }
    );
    proc.stdin.write(html);
    proc.stdin.end();
  });
}

/**
 * Split markdown into ~chunkWords-word blocks, preferring paragraph breaks
 * (double newline) over single line breaks. The word count is a target,
 * not a hard boundary, because paragraphs remain intact.
 */
export function chunkMarkdown(md, chunkWords = DEFAULT_CHUNK_WORDS) {
  if (!md || !md.trim()) return [];
  const paragraphs = md.split(/\n{2,}/);
  const chunks = [];
  let current = [];
  let wordCount = 0;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount + words > chunkWords && current.length > 0) {
      chunks.push(current.join('\n\n'));
      current = [para];
      wordCount = words;
    } else {
      current.push(para);
      wordCount += words;
    }
  }
  if (current.length > 0) chunks.push(current.join('\n\n'));
  return chunks;
}

/**
 * Fetch a URL, render it to markdown, split into chunks. Never throws.
 * Failures come back as { error }, so a batch run over many URLs never
 * aborts on one bad domain.
 */
export async function fetchChatgptPreview(url, opts = {}) {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    userAgent = DEFAULT_USER_AGENT,
    chunkWords = DEFAULT_CHUNK_WORDS,
    visibleChunks = DEFAULT_VISIBLE_CHUNKS,
  } = opts;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': userAgent } });
    clearTimeout(timer);
    if (!res.ok) return { url, error: `HTTP ${res.status}` };
    const html = await res.text();
    const md = await renderAsMarkdown(html, { timeoutMs });
    const chunks = chunkMarkdown(md, chunkWords);
    return {
      url,
      renderer: 'html2text (ChatGPT-compatible)',
      chunkWords,
      totalChunks: chunks.length,
      visibleToModel: chunks.slice(0, visibleChunks),
      allChunks: chunks,
    };
  } catch (error) {
    clearTimeout(timer);
    return { url, error: error.message };
  }
}
