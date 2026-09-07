# Experimental hypotheses

These hypotheses are derived from public observations and studies. They are targets for testing, not established properties of ChatGPT.

## H1: Semantic displacement

Pages whose relevant semantic content appears earlier in the rendered representation will have a higher observed citation rate within otherwise comparable source sets.

Operational variables:

* `firstRelevantChunk`
* `contentDisplacementWords`
* `contentDisplacementRatio`
* anchor visibility in the first three chunks

## H2: Heading structure

Pages with clearer heading structure may be more frequently cited. A public 2026 study reports heading count as a positive signal across its eight query types. Our experiment tests whether the same relationship appears when the page is measured through the reconstructed renderer.

Operational variables:

* H1 count
* H2 and H3 count
* heading density
* heading position
* heading anchor coverage

## H3: Query alignment before rendering

A page can be semantically relevant at the document level while placing the relevant answer late in the rendered representation. We test whether page level relevance and rendered content position explain different parts of citation behavior.

Operational variables:

* prompt to title similarity
* prompt to H1 similarity
* prompt to first relevant block similarity
* position of matching block

## H4: Retrieval and citation are separate outcomes

A URL that appears in a visible source set but is not cited represents a different state from a URL that never appears. The dataset therefore records discovery, visible source, and citation as separate fields whenever the interface exposes enough information.

## H5: Structure intervention

If substantive page content remains materially constant while structural ordering changes, renderer measurements should change. If repeated ChatGPT observations also change in the same direction, the experiment has evidence for a relationship between page structure and observed citation behavior. This is still an observational intervention unless competing explanations are controlled.

## H6: Chunk boundary sensitivity

Because the current chunker prefers paragraph boundaries, moving a relevant paragraph across the approximate 170-word target may change its chunk assignment. This is first a property of the simulation and must be established independently before interpreting any citation relationship.

## What would count as a useful result

A useful result is a repeatable association that survives prompt repetition, page-type stratification, and obvious confounders.

A stronger result requires a controlled page intervention.

A causal claim requires a controlled intervention with stable prompts, stable page substance, sufficient repeated observations, and documented timing.

## External context

OpenAI documents that ChatGPT Search can rewrite a user prompt into one or more targeted searches and can return citations and a Sources view. Public research also reports large retrieval-to-citation gaps and stresses that retrieval and citation are separate decisions.

Those facts motivate this experiment. They do not validate the renderer or any of these hypotheses.
