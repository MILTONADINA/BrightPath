# b0101 attendance-rules: Programme attendance rules and engagement definitions (J148, J149)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/codex-attendance-tertiary-part1-20270101` into it (small first parts of this work). Keep both sides' entries in every list and count.
> Look also at `origin/feature/q-lane-5-finish-20261231` (docs/evidence/cloud-reports/b1231-lane-5-finish-report.json): it holds two lifecycle migrations and routes for these items. Carry what fits by hand, do not merge that branch.
> Deliver ONE new branch `feature/cloud-b0101-attendance-rules`. Report `docs/evidence/cloud-reports/b0101-attendance-rules-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> J147 (who may take attendance for a section) is built by another session at the same time: do not touch it, name in the report what waits for it.

## The task
1. J148: attendance rules of a programme (minimum share, counted statuses, excused): one person drafts, another publishes, by stored school grants. The version that applied stays on every evaluated record; a later version never changes an old evaluation.
2. J149: engagement indicators: the definition is drafted and published by two people. The reader shows numbers of the school only, "not measured" where nothing is stored, and never a ranking of learners.
3. Screens for both, opened from the tertiary menu where the release rule G5.5 allows an entry, else from a page that has one.

Before you build, look for the table, route and screen on your base: what is there and right stays.
AC1: for each item an HTTP test from an empty school: a person with only the stored grant drafts, another publishes, and the place that uses the record obeys it. AC2: for each write, tests for a role label only, a grant of another school, a grant ended while waiting for the lock, the author publishing their own draft, and the same intent from another person. AC3: a portal test per screen for a person with only the grant.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished item, so that a stop loses nothing.
