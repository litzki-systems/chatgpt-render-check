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

function normalizeSourceUrl(value) {
  if (!value) return null;
  const markdown = value.match(/^\[.*?\]\((https?:\/\/[^)]+)\)$/i);
  const candidate = markdown ? markdown[1] : value;
  try {
    const parsed = new URL(candidate);
    if (!/^https?:$/i.test(parsed.protocol)) return null;
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Whether a run carries observable evidence that its answer was produced
 * with web search, rather than an assumption that it was.
 *
 * The runner can only prove that its activation click landed, not that the
 * resulting answer used search — the control is a toggle, so a click can
 * even turn an active search off. So the decision is made here, from what
 * was observed after the answer arrived: a Sources panel, external sources
 * in it, or external links in the answer body. A run that produced none of
 * these is not evidence of an unsearched answer either; it is simply not
 * usable for a cited-vs-uncited comparison, and is skipped and counted.
 *
 * Records without `search_evidence` (e.g. from the superseded
 * scripts/chatgpt-search-runner.mjs, which reported only whether its click
 * succeeded) do not satisfy this and are counted as skipped rather than
 * silently admitted on the weaker signal. */
function hasSearchEvidence(run) {
  const evidence = run.search_evidence;
  if (!evidence) return false;
  return evidence.sources_panel_present === true || evidence.external_source_count > 0 || evidence.inline_citation_count > 0;
}

const skipped = { automation_error: 0, no_search_evidence: 0, sources_panel_not_opened: 0 };

for (const run of lines) {
  if (run.automation_error) { skipped.automation_error += 1; continue; }
  if (!hasSearchEvidence(run)) { skipped.no_search_evidence += 1; continue; }
  if (run.sources_panel_opened !== true) { skipped.sources_panel_not_opened += 1; continue; }
  for (const [index, source] of (run.sources ?? []).entries()) {
    const url = normalizeSourceUrl(source.url ?? source.href);
    if (!url) continue;
    const cited = source.citation_visible === true;
    rows.push({
      id: `${run.id}-source${String(index + 1).padStart(3, '0')}`,
      prompt_id: run.prompt_id,
      category: run.category,
      prompt: run.prompt,
      observed_at: run.observed_at,
      product: run.product,
      mode: run.mode,
      url,
      cited,
      source_position: Number.isInteger(source.source_position) ? source.source_position : index + 1,
      observation_run: String(run.observation_run),
      source_title: source.title || source.text || source.aria || null,
      candidate_basis: cited ? null : (source.candidate_basis || 'shown in Sources panel, not matched to an inline source link'),
      sources_panel_opened: run.sources_panel_opened,
      search_evidence: run.search_evidence,
    });
  }
}

await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''), 'utf8');
console.log(`normalized=${rows.length}`);
console.log(`cited=${rows.filter((row) => row.cited).length}`);
console.log(`uncited=${rows.filter((row) => !row.cited).length}`);
console.log(`runs=${lines.length}`);
console.log(`skipped_automation_error=${skipped.automation_error}`);
console.log(`skipped_no_search_evidence=${skipped.no_search_evidence}`);
console.log(`skipped_sources_panel_not_opened=${skipped.sources_panel_not_opened}`);
console.log(`output=${output}`);
