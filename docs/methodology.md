# Experimental methodology

## Purpose

This repository reconstructs an observed retrieval rendering path and treats the renderer as an experimental instrument. The instrument measures properties of a reconstructed text representation. It does not access ChatGPT internals.

## Research questions

1. Which structural properties occur more often on pages ChatGPT visibly cites?
2. Which properties distinguish cited pages from pages shown in the same Sources panel without an observed inline citation?
3. Does a controlled structural change alter the observed citation outcome?
4. How stable are measurements across prompts, dates and page types?

## Evidence levels

### Level 0. Renderer observation

HTML → structural cleanup → html2text → paragraph based chunks

The parser and chunk assumptions remain hypotheses derived from the observed control behavior.

### Level 1. Public citation observation

Record visible ChatGPT Search sources and positive citation evidence from the answer side. A citation is a public product outcome. It does not expose the internal retrieval or ranking pipeline.

### Level 2. Within response comparison

Compare URLs from the same Sources panel. Cited rows require exact answer side evidence captured before panel opening. Uncited rows require explicit panel presence plus `candidate_basis`. Random absent URLs are excluded.

### Level 3. Renderer comparison

Run the frozen renderer against the exact observed URLs and compare the preregistered renderer metrics. Keep renderer processing independent of citation labels.

### Level 4. Replication

Repeat the observational comparison with an independent prompt batch. A stable effect across batches is required before intervention.

### Level 5. Intervention

For pages under our control, preserve substantive information and change document ordering or structural chrome. Repeat the same observation protocol. Repeated intervention evidence is required for causal interpretation.

## Controls

The primary control is within response. Tranco remains a separate background renderer benchmark. It is never used as a citation negative control, deep URL proxy or visibility score.

## Statistical plan

Primary metrics are fixed before outcome inspection: content displacement words, content displacement ratio, first relevant chunk, visible coverage of the first three chunks and total rendered words.

Use Mann Whitney U for the initial descriptive two cohort comparison. Report rank biserial effect size and bootstrap confidence intervals. Apply Benjamini Hochberg correction across the five primary metrics.

Rows from one response share retrieval context. Report prompt and response clustering and treat row level results as descriptive unless a clustered secondary analysis is performed.

## Data gates

The final observational comparison requires at least 150 response observations, 100 cited URL rows and 100 uncited URL rows with candidate basis, with both cohorts represented across at least 25 prompts and at least three runs per prompt. Renderer measurements must exist for the comparison rows.

If the public interface does not provide enough uncited candidates, stop the comparison and document the limitation.

## Prohibited claims

Do not claim that the renderer reproduces ChatGPT's internal pipeline, that a specific chunk is the only content ChatGPT saw, that a renderer metric causes citation, or that a renderer metric predicts AI visibility.
