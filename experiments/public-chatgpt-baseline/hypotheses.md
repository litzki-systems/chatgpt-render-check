# Experimental hypotheses

These hypotheses are targets for testing, not established properties of ChatGPT.

## H1: Semantic displacement

Pages whose relevant semantic content appears earlier in the rendered representation will show a higher observed citation rate within otherwise comparable source sets.

Operational variables: `firstRelevantChunk`, `contentDisplacementWords`, `contentDisplacementRatio`, and anchor visibility in the first three chunks.

## H2: Heading structure

Pages with clearer heading structure may be cited more often. Test heading count, heading density, heading position and heading anchor coverage.

## H3: Query alignment before rendering

Page level relevance and rendered content position may explain different parts of citation behavior. Test prompt to title, H1 and first relevant block similarity.

## H4: Retrieval and citation are separate observable outcomes

A URL shown in the same Sources panel without an observed inline citation is a candidate control. A URL absent from the panel is not a negative observation. The dataset must preserve these states separately.

## H5: Structure intervention

If substantive page content remains materially constant while structural ordering changes, renderer measurements should change. A repeated corresponding change in observed citation behavior would provide stronger evidence for a structural relationship.

## H6: Chunk boundary sensitivity

Because the current chunker prefers paragraph boundaries, moving a relevant paragraph across the approximate target chunk size may change its chunk assignment. Establish this as a simulation property before interpreting citation outcomes.

## Useful result

A useful observational result survives prompt repetition, page type stratification and obvious confounders. A stronger result replicates in an independent prompt batch. Causal interpretation requires controlled intervention.
