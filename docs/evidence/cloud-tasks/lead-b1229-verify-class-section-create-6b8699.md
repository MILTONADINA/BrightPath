# b1229 cloud verdict: class-section-create

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-class-section-create`, NOT the base the rules file names. `git rev-parse HEAD` must print `6b86994737`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-class-section-create-6b8699` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-class-section-create-6b8699-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. The builder's brief is
`docs/evidence/cloud-tasks/lead-b1229-class-section-create.md` on the briefs branch; its report is `docs/evidence/cloud-reports/b1229-class-section-create-report.json` on the
base branch. Judge the diff `origin/dev...HEAD` against the spec, one line each in `criteria` with file and line: every claim of the report; that
no tenant or school boundary can be crossed and no permission or sign-in check is weaker than on dev; money exact and never charged or recorded
twice; admitting cases go over the real route with `access_grants` only; per roadmap item, which of the six points hold. Run the spec tests, the type
check of each changed package and `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary, a
sign-in or permission bypass, or a route that refuses every legitimate caller), `follow_ups`, `not_done`. A HIGH finding: commit and push the report
at once, then go on. Your final message is one line starting with the verdict.

## ADDED 12-29 (CTO)
The builder's own `RolesGuard` hook will not land as a second mechanism: a follow-up, after staff admission delta 2 is on dev, redoes the admission
as one declaration in `staff-grant-routes.census.ts` (`checkedBy: 'membership'`, `pathSchool`) and deletes this copy. So judge the admission RULE
and the tests, and list the overlap under `join_steps`, not under `findings`.
