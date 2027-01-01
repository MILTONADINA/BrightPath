# b0101 conduct-finish: Conduct purpose grants and safety responsibility, the rest (J141, J142)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-conduct` into it (the first part of this work). Keep both sides' entries in every list and count.
> `origin/feature/codex-conduct-wip-20270101` holds unchecked work of another builder on point 1. Carry what fits by hand, do not merge it.
> Deliver ONE new branch `feature/cloud-b0101-conduct-finish`. Report `docs/evidence/cloud-reports/b0101-conduct-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> Read docs/evidence/cloud-reports/b0101-conduct-report.json first and do not rebuild what it lists as done.

## The task
1. J141, decided PROVISIONAL: a purpose grant may name one conduct record (a nullable reference; empty keeps today's meaning for the whole school). A reader with a grant for one record reads that record for that purpose and no other.
2. The conduct policy is drafted by one person and published by another, by stored grants, with a live read on a repeated answer.
3. J142, decided PROVISIONAL: the assigned person opens their own list from the menu. The server answers the id of that page only to a person with a current safety responsibility at their acting school, the way the own-record pages do (OWN_RECORD_BINDINGS and RELATIONSHIP_BINDINGS in grantRouting.ts). No allowlist entry and no role label opens it. The page has tests.
4. A learner can never be the assignee.
AC1: one HTTP journey from an empty school for each item: the approver is named, the policy published, the grant or responsibility drafted, approved, used and ended; after the end the reader gets nothing. AC2: for each new write, tests for a role label only, a grant of another school, a grant ended while waiting for the lock, the author approving their own, and the same intent from another person. AC3: a portal test that the assigned person sees their list and nobody else does.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished item, so that a stop loses nothing.
