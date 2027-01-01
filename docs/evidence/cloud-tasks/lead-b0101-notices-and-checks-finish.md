# b0101 notices-and-checks-finish: Bulk notices, messaging rights, consent checks and the learner view (J062, J063, J064, J074)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. First merge `origin/feature/cloud-b0101-unavailable-reads` into it (the first part of this work, built on an older base). Keep both sides' entries in every list and count; a migration of yours that now sorts before the newest one is renumbered after it. Do not merge origin/dev unless the base does not contain it.
> Deliver ONE new branch `feature/cloud-b0101-notices-and-checks-finish`. Report `docs/evidence/cloud-reports/b0101-notices-and-checks-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> Read docs/evidence/cloud-reports/b0101-unavailable-reads-report.json first and do not rebuild what it lists as done.

## The task
1. J064 (not built yet): a bulk notice goes through the dispatch that dev has for published messages: the audience from the published audience rules, consent checked again at sending, one effect for one request id, at most 500 recipients per step, continued from a stored cursor. One person drafts, another publishes, both by stored communication grants. External sending stays behind configuration and off.
2. J063: the four tenant-wide questions (user-block.service.ts, message-report.service.ts, comm-preference.service.ts, comm-moderation.service.ts) are asked at the school the person works in, so a stored school grant answers them; the projection asks the same question. Blocking somebody, reporting a message and one's own preferences need no grant beyond being able to message. Add the links or menu entries the release rule G5.5 allows.
3. J062 and J074: the acceptance tests draft and approve the grant through the grant door instead of seeding it; for J062 the class indicator read stores the value first. For J074 a guardian's consent counts only while the guardian link is live and undisputed.
AC1: one HTTP test per item from an empty school to the result. AC2: for each write, tests for a role label only, a grant of another school, a grant ended while waiting for the lock, and the same intent from another person. AC3: a portal test per screen for a person with only the stored grant.
Backend and portal type checks and lint are clean on the joined branch. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished item, so that a stop loses nothing.
