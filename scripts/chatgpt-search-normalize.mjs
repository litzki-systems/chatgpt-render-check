import fs from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  const token = process.argv[i];
  if (!token.startsWith('--')) continue;
  const [key, value] = token.slice(2).split('=', 2);
  args.set(key, value ?? process.argv[++i]);
}

const input = path.resolve(args.get('in') ?? 'experiments/public-chatgpt-baseline/raw-observations.jsonl');
const output = path.resolve(args.get('out') ?? 'experiments/public-chatgpt-baseline/observations.jsonl');
const lines = (await fs.readFile(input, 'utf8')).split(/\r?\n/).filter(Boolean).map(JSON.parse);
const rows = [];

for (const run of lines) {
  if (run.automation_error) continue;
  if (run.search_activated !== true) continue;
  for (const [index, source] of (run.sources ?? []).entries()) {
    const url = source.url ?? source.href;
    if (!/^https?:\/\//i.test(url)) continue;
    rows.push({
      id: `${run.id}-source${String(index + 1).padStart(3, '0')}`,
      prompt_id: run.prompt_id,
      category: run.category,
      prompt: run.prompt,
      observed_at: run.observed_at,
      product: run.product,
      mode: run.mode,
      url,
      cited: true,
      source_position: index + 1,
      observation_run: String(run.observation_run),
      source_title: source.title || source.text || source.aria || null,
      sources_panel_opened: run.sources_panel_opened === true,
      search_activated: true,
    });
  }
}

await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''), 'utf8');
console.log(`normalized=${rows.length}`);
console.log(`runs=${lines.length}`);
console.log(`output=${output}`);
