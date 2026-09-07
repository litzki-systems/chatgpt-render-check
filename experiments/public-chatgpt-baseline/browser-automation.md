# Automated ChatGPT Search observation

The observation runner uses Playwright against the public ChatGPT web interface. It records what is exposed in the visible UI and keeps the raw browser observation separate from the normalized source dataset.

OpenAI documents that ChatGPT Search can be started from the tools menu, may rewrite a prompt into targeted search queries, and can expose citations and a Sources panel. urlOpenAI Search documentationhttps://help.openai.com/en/articles/9237897

## One time setup

```bash
npm install
npx playwright install chromium
npm run auth:chatgpt
```

`auth:chatgpt` opens a visible Chromium window. Sign in manually. Press Enter in the terminal after the normal ChatGPT interface is visible. The authentication state is written to `playwright/.auth/chatgpt.json` and is ignored by git. Playwright documents this persistent storage-state pattern for authenticated browser sessions.

## Run the pilot

Run 10 prompts, three repetitions each:

```bash
npm run observe:chatgpt -- --start=1 --limit=10 --runs=3 --delay-ms=8000
```

The runner creates:

`experiments/public-chatgpt-baseline/raw-observations.jsonl`

Each line represents one browser run. The raw record includes the prompt, timestamp, Search activation result, Sources panel state, response URL, visible response text and externally linked URLs.

## Normalize source observations

```bash
npm run normalize:observations
```

This creates:

`experiments/public-chatgpt-baseline/observations.jsonl`

Each normalized row represents one externally exposed source URL with its observed source position. Runs with no exposed source produce no source row. This preserves the distinction between a run and a cited source.

## Validate

```bash
npm run validate:observations
```

## Full benchmark

After the pilot is checked, run all 50 prompts:

```bash
npm run observe:chatgpt -- --start=1 --limit=50 --runs=3 --delay-ms=8000
```

This produces 150 browser runs. The runner is sequential by design. That keeps one authenticated session stable and avoids parallel interactions with the same ChatGPT account.

## Security

Never commit `playwright/.auth/chatgpt.json`. The file contains authenticated browser state and can provide access to the account. Playwright explicitly warns against committing authentication state to a repository.

## Methodological boundary

This automation observes the public ChatGPT web UI. It does not inspect private backend traffic or claim access to internal ChatGPT ranking or rendering logic. The raw observation is empirical product evidence. Renderer measurements remain a separate reconstruction of the observed rendering hypothesis.
