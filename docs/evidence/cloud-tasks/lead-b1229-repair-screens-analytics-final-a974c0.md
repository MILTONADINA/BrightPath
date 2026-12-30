# b1229 cloud repair: screens analytics, the LAST round

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-screens-analytics-risk-20261222` (`git rev-parse --short=10 HEAD` must print `a974c0d12d`; otherwise stop and report). Push only that branch; no
> amend, rebase or force; open no pull request. Do not merge `origin/dev`. Call no MCP tool.

The verdict: `git show origin/feature/cloud-verify-b1229-screens-analytics-3-a974c0:docs/evidence/cloud-verify-b1229-screens-analytics-3-a974c0-report.json`.
This is the third FIX on who reaches the support cue queue. Repair the ROOT CAUSE, not the instance: the queue takes its teachers from ONE function
that answers "who teaches this learner now": a timetable lesson that is active today, or an assignment that is live today (not ended, not
future-dated, not superseded). The unfiltered assignment helper must not be reachable from the queue at all.

Tests first, over the real route, one per exclusion (inactive lesson, ended assignment, future-dated assignment, superseded version) and one
inclusion each. Then SWEEP: list in the report every other caller of the unfiltered helper on this branch and say for each whether it needs the same
currency rule; fix only those inside this piece's own files. Run the whole test folders you touch, the repo-contract tests that read them and the
type check; list every red with whose it is.

Append to `docs/evidence/cloud-screens-analytics-risk-report.json`. The repository is public: ids and files only. Your final message is one line
starting with DONE or PARTIAL.
