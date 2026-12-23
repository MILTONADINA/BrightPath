# b86 cloud delta look: no second enrolment, one commit (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/no-second-enrolment-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `2d2ceb1c28` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-no-second-enrolment-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-no-second-enrolment-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Over `7874bfcab6` (judged by another session): ONE commit, judge `git diff 7874bfcab6..2d2ceb1c28`: a withdrawn learner is told so (new batch code
`ENROLMENT.BATCH.ENROLMENT_WITHDRAWN`; the promotion message says the student has a withdrawn enrolment for that year); FR-022: an unplaced
membership counts as held (PROVISIONAL, BM-145); the seven later cases each shown red by a one-line revert ("1 failed, 11 skipped" each): repeat two.
The messages leak nothing about another school or tenant; the new code is registered in the error contract.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
