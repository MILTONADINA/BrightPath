# b86 cloud build: route tests J147 and J148, now that the families are on dev

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-wave-f-route-tests-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-route-tests-j147-j148-20261222`; push only that branch; open no pull request; merge nothing into dev.
> Commit `docs/evidence/cloud-route-tests-j147-j148-report.json` on it. Nothing is admitted or enabled. Call no MCP tool.

First run `git merge --no-edit origin/dev`: the approver families `tertiary_attendance_capability_grant` and `tertiary_attendance_rule`, which
refused everyone on your base, are on dev. If the merge conflicts, stop and report the files.

One route test each for J147 (attendance capability grants) and J148 (attendance policy rules) with a SUCCESSFUL write through the
real wiring; the caller admitted by a stored record, never an injected source. If the wiring still refuses everyone, report the
binding you lack as `missing_bindings` and stop. Change no product code. Run those tests, the type check and the two checks.
