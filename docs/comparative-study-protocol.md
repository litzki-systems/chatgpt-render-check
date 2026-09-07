# Comparative Study Protocol

## Objective

Test whether measurable properties of the reconstructed renderer representation differ between URLs that are publicly cited by ChatGPT Search and comparable URLs that are not cited.

This study tests an association. It does not assume that renderer position causes citation.

## Observation unit

One observation is one prompt, one ChatGPT Search response, one timestamp, and one exact source URL shown in the response's Sources or citation UI.

The observation record must preserve:

* prompt
* timestamp
* exact URL
* cited state
* source position when available
* observation run identifier
* product or search mode
* locale when relevant

## Repetition

Run each prompt at least three times under the same documented conditions.

Keep repeated observations separate. Do not collapse them into one result before analysis.

## Citation definition

`cited: true` means the exact URL is visibly presented as a citation or source for the answer.

Absence from an answer does not by itself establish `cited: false`. A negative comparison requires a URL that was independently included in the comparison set or otherwise established as an observed candidate.

## Renderer join

After observation collection, fetch each observed URL through the renderer pipeline and append deterministic measurements using the same renderer version and anchor configuration.

The renderer output must remain independent of the citation label.

## Primary comparisons

The first analysis should compare:

1. content displacement words
2. content displacement ratio
3. first relevant chunk
4. visible coverage of the first three chunks
5. total rendered words

Use medians and distribution plots before fitting predictive models.

## Controls

Where possible, compare pages serving similar purposes or belonging to the same domain family. Domain and page type are potential confounders.

Do not interpret Tranco rank as a quality or AI visibility variable. It is used only as the sampling frame and, where useful, as a descriptive covariate.

## Leakage prevention

Do not tune anchor definitions, chunk size, or renderer preprocessing after observing citation outcomes. Changes to the renderer create a new measurement version and require a new derived dataset.

## Intervention stage

If an association appears stable, select pages under our control for a controlled structural intervention. Preserve substantive content while changing document ordering or structural chrome. Repeat the same observation protocol before and after the intervention.

Only intervention evidence can support a stronger causal interpretation.
