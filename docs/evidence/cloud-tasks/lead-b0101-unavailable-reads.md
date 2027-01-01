# b0101 unavailable-reads: Screens that say "not available": risk, messaging capability, bulk notice, consent check (J062 J063 J064 J074)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-unavailable-reads`. Report `docs/evidence/cloud-reports/b0101-unavailable-reads-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
1. Each of these screens refuses on purpose (see apps/portal/src/lib/api/analytics/risk-and-advanced.ts:71 to 187 and lib/api/communication/integrations-and-workflows.ts:183). Build the operation behind it and bind it.
2. J062: one learner's risk view. Decided (PROVISIONAL): no score and no prediction: the published indicators with their values, sources and dates, for the learner's own teachers and the holder of the welfare grant; every opening is audited.
3. J063: what this person may do in messaging, read from their stored communication grants at the chosen school (the empty source is replaced).
4. J064: a bulk notice goes through the dispatch that dev has for published messages: audience from the published audience rules, consent checked at sending, one effect for one request id; 500 recipients per step.
5. J074: batch check of consents for a list of learners of one class: answers yes or no per learner and purpose, never the reason; never asked = no.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
