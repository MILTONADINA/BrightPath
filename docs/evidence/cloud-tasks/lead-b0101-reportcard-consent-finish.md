# b0101 reportcard-consent-finish: Report card delivery: the consent and the journey (J169, J140)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-evidence-reportcards` into it (the first part of this work, built on an older base). Keep both sides' entries in every list and count; a migration of yours that now sorts before the newest one is renumbered after it. Do not merge origin/dev unless the base does not contain it.
> Deliver ONE new branch `feature/cloud-b0101-reportcard-consent-finish`. Report `docs/evidence/cloud-reports/b0101-reportcard-consent-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> Read docs/evidence/cloud-reports/b0101-evidence-reportcards-report.json first and do not rebuild what it lists as done.

## The task
1. J169, decided PROVISIONAL: the parental consent page (apps/portal/src/pages/parent/ParentalConsentPage.tsx) offers the consent type report_card_delivery with one plain sentence of what is sent and to whom. It is never pre-selected, never answered means no, and it can be withdrawn on the same page; withdrawal takes effect before the next release.
2. J169: the journey over HTTP: a guardian gives the consent, one person drafts the delivery, another releases it, the guardian's outcome is recorded as held because sending is off; a second guardian without consent, one with a disputed link and one of another school receive nothing and the screen says why.
3. J140: join only. Keep the table operation_evidence_operator_records as it is; its declaration in the tenancy review file is settled at landing, not by you. Name the failing check and the exact entry it asks for in the report.
AC1: the journey of point 2. AC2: a portal test that gives and withdraws the consent. AC3: consent withdrawn between draft and release sends nothing.
Backend and portal type checks and lint are clean on the joined branch. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished item, so that a stop loses nothing.
