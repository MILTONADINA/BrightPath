# b0101 alumni-screens: Alumni chapters, metrics, cohorts, journeys and contributions (J179 P5-41)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. Merge the newest origin/dev once, first, only if it does not already contain it.
> Deliver ONE new branch `feature/cloud-b0101-alumni-screens`. Report `docs/evidence/cloud-reports/b0101-alumni-screens-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> The base already holds the first part. Read docs/evidence/cloud-reports/b0101-alumni-outcomes-report.json first and do not rebuild what it lists as done.

## The task
1. Screens for chapters, metric definitions, cohorts and journeys, opened from the alumni outcomes page (every alumni route is ABSENT in release-profile-routes, so none gets an operation binding or a menu entry: G5.5). Add the paged list reads that the metric and cohort screens need, so that no id is typed.
2. Chapter approval, metric withdrawal and the kill switch carry an intent id; then their catalogue rows (deny_only, on no release list).
3. P5-41: the contribution map as named school capabilities, bound to stored offers and acceptances; the unconfigured ports in backend/src/alumni/alumni-contribution-engagement.helper.ts get their stored source.
4. J179: a stored record of consent, privacy and recovery evidence per journey, entered by one person and verified by another, in a new migration; the journey publication then reads it. Publication stays refused when one of them is missing, ended or withdrawn.
5. A page test for VerifyReceiptPage, and one that drives the second factor through the entry form.
AC1: each screen does its whole act for a person with the stored grant and refuses one without. AC2: a journey is published only with all three verified records.
