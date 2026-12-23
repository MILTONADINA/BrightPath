# b86 cloud re-check: integration A, only what the merge added (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-integration-a-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `be1664ba3a` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-integration-a-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-integration-a-recheck-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission and tenant code. The members (teacher grant reads; finance governance
`cf80b175a0`; security findings P6-51 `b0b1f4fd20`) each already have ACCEPT. Judge ONLY what the merge on `897a851405` added. Each
with its own line in `criteria`:

1. `release-catalogue-unmapped.baseline`: it may only SHRINK. Say line by line what left it and that nothing entered it.
2. The hand edits in `release-catalogue-fr-007.spec.ts`, `release-auth-envelope-e2e.spec.ts`, `separation-of-duty.census.spec.ts`,
   `release-operation-disabled.census.G5.5.spec.ts`, `G3.3.first-half-operations.spec.ts`: no expectation loosened.
3. NEW `common/tenancy/G3.3.teacher-grant-rows.spec-helper.ts` (a tenancy row through the real `TeacherGrantReadGuard`): does it assert
   a refusal, or does it pass by construction?
4. Combined by git from both sides (`release-catalogue.entries.ts`, `schema.prisma`, `migration-review-declarations.json`,
   `PLATFORM_INVARIANTS_SPEC.md`, features 01 and 09): no clause or entry lost.
5. `assessments.assessment.read` is given scope TENANT, because a labelled tenant-wide role reads `{id, tenant_id}` while only the grant
   path adds the school and the live assignment. Judge: is TENANT right, or does it under-scope the grant path?
6. The pins moved to measured values only (compiled 3244 to 3250, typed 173 to 179).

Known red, not this piece's: catalogue-scope census 2 of 10 (fixed by pull request 974). Run the tests of the files above, one per
command. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `scope_ruling`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
