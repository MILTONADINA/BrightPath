# b1229 QUICK verifier: tenant owner school and transfer rows (FR-017a, feature 36)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/build-owner-rows-20261230`; `git rev-parse HEAD` must print a sha starting `36fe8f0f0c`, else stop and report. Deliver ONE new branch
> `feature/cloud-verify-b1229-q-owner-rows-36fe8f` cut from that head, holding ONLY `docs/evidence/cloud-reports/b1229-q-owner-rows-36fe8f-report.json`;
> push only that branch; open no pull request. Call no MCP tool.

READ-ONLY. Judge only the branch's own delta (`git diff origin/dev...HEAD`). Run the branch's own test files. Judge, each with file:line, through the real guard chain:
1. A tenant owner holding the stored grant reaches the school and staff-transfer routes from the menu; a caller without it, another tenant, another school and a support session are refused.
2. The transfer candidates read returns only the caller's tenant, is paged (max 100) and gives no field the screen does not need.
3. A transfer cannot move a person into or out of another tenant; a race or a retry applies it once.
4. No new catalogue row is on a release list; a test loosened or removed to make this pass is HIGH.
Report: one verdict line ACCEPT, FIX or REJECT, then findings with severity HIGH, MEDIUM or LOW.
