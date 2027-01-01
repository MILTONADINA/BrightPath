# b0101 unavailable-grades: Transcript request, department means, custom reports (J065 J066 J067 J068)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-unavailable-grades`. Report `docs/evidence/cloud-reports/b0101-unavailable-grades-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
1. J065: the state of a transcript request is moved by the holder of the transcript grant along the closed steps; the requester sees it; a finished one is not reopened.
2. J066: mean per subject and class of a department from PUBLISHED grades only, for the live head of that department; a group below five learners is not shown.
3. J067 and J068: a custom report is chosen from a closed catalogue of fields with fixed joins and filters, never SQL and never a free expression; each field carries the grant that may read it and the report runs with the reader's grants at the time of running; rows are paged, a run is audited, the saved report belongs to its author and school.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
