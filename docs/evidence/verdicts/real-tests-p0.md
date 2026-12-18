VERDICT: FIX — the direction is sound and 22 of 25 mutations were killed, but three ai "falsy tenant" tests prove nothing, one titled behaviour was deleted without the coverage its commit message claims, 25 new `as any` lines break the brief, and the required report file is missing.

Branch origin/feature/b80-cloud6-real-tests-p0-20261218 @ 9e80859d5, BASE 3cb2ce2e9d (merge-base confirmed), 45 commits, 95 files.
Scope: every changed file is a backend/src *.spec.ts inside partition-0 dirs (academic ai assets classes communication departments finance guardians institution maintenance onboarding security students university). No product code changed, no file outside the partition, and no spec-helper changed.

## Findings
1. src/ai/ai.controller.spec.ts:186,205,224 — should-fix (vacuous rewrite). The three "falsy tenant/sub — refused with ForbiddenException" tests never reach requireTenantId. The request has no organizationScope, so assertTenantWideOrganizationScope throws first, and serviceMockBags() at :235 returns {}, so "before any service call" is never checked. Mutation: ai.controller.ts:80 `requireTenantId(...)` changed to `String(req.user?.tenant_id)`. Result: `npx jest src/ai/ai.controller.spec.ts -t .` gives `Tests: 20 passed, 20 total`; the whole spec misses it. Fix: give these fixtures `organizationScope:{tenantWide:true,organizationIds:[]}`.
2. src/university/university.service.spec.ts (base :2021-2083, removed in 53f854bb3) — should-fix (deletion not justified). The blocks "updateDepartment — description and is_active branches" were deleted, not rewritten. The commit says "should handle description?.trim() falling back to null" covers them, but that test (:1614) exercises updateFaculty and only asserts toHaveBeenCalled. Mutation: university-departments-mutations.service.ts:157-161 with the description and is_active spreads removed from the update data. Result: `npx jest src/university` gives `Tests: 2406 passed, 2406 total`. Fix: write a real updateDepartment test that asserts `data.description === null` for '' and `is_active:false`.
3. Brief "no `as any`" — should-fix. 25 added lines contain `as any`: pre-primary.service.spec.ts 17, students.service.spec.ts 3, billing.controller.spec.ts 2, plus one each in messages.service.spec.ts, communication.service.spec.ts and payment-cleanup.service.spec.ts. The count goes down in every file (moved-in idiom), but the new blocks still add them. Evidence: `git diff -U0 BASE HEAD | grep '^+' | grep -c 'as any'` gives 25. No skip/only/todo/xit/eslint-disable/ts-ignore/ts-expect-error/`|| true` was added (grep: 0).
4. docs/evidence/cloud-reports/b80-cloud6-real-tests-p0-20261218.md is absent — should-fix. RULES.md:22 requires it, and no report or first-line census exists on the branch. Evidence: `git diff --name-only BASE HEAD | grep -v spec` gives nothing.
5. src/institution/institution.controller.spec.ts (for example :1490, :2582) — note. The new "falsy tenant/sub — forwards exactly … with the request's own values" fixtures use sub == tenant_id == '' (53 such fixtures) or user:{}. They cannot tell actor id from tenant id: swapping `req.user.sub` to `req.user.tenant_id` (institution-pre-primary.controller.ts:109, institution-primary.controller.ts:49) leaves the new block passing (`Tests: 310 skipped, 1 passed`). Older tests in the same file still catch both swaps (4 failures each).
6. Characterisation instead of defect reporting — note. 53 institution blocks titled "with no user — crashes with TypeError … (guards own the refusal)" pin a TypeError (a 500 if a guard is missing) as the expected result. payments.service.spec.ts:1276 pins `profiles.findUnique({where:{id: undefined}})` for a call with no arguments. Neither is marked NOT_PROVEN or reported as a defect.
7. Reflect.apply is used 360 times across the changed specs to call controllers with ill-typed arguments. It is not a listed suppression, but it switches off argument type-checking the same way `as any` does — note.
8. Test count: base 3042 tests, head 2821 (−221), with the same 95 suites. Sampled deletions were justified: "should be defined"/"is defined", no-argument "branch edge cases", and try/catch duplicates of stronger tests (for example payments termly at :1168, security custom limit at :1125, pre-primary observed_date at :1221). Finding 2 is the one exception found. sendBulkSms is now a disabled stub, so its deleted blocks were obsolete.
9. Coverage — note. `jest src/security --coverage` (security/**) gives branches 1080/1331 (81.14%) at base and 1079/1331 (81.06%) at head; lines, statements and functions are unchanged. The global canonical gate (branches ≥81) was not run, so the deleted blocks could lower it.
10. Product defects the branch exposes (NOT_PROVEN titles), both checked:
    (a) security.service.ts:146-157 — checkAndLockAccount returns `{locked:false}` when the lockout store fails, so it fails open. Confirmed by reading the code. grep finds no caller in backend/src other than the wrapper, so impact is low.
    (b) reconciliation: a 50 KES payment against a 100 KES invoice reports matched, not partial (spec :1959). The NOT_PROVEN title is honest; the base test asserted only toBeDefined.
11. tsc (temporary tsconfig limited to the 95 changed specs, run at head and base): 393 errors at head, 500 at base, because specs are not type-clean even at base. 58 head errors fall on added lines, all in pre-existing categories (mocks typed `never`, calls with no arguments). classes.controller.spec.ts is the only file whose count rose: 26 to 28, at :203 and :221 (untyped mock members).

## Commands (last lines)
- `npx jest <95 files> --coverage=false --maxWorkers=2`, run twice at head: `Tests: 2821 passed, 2821 total` both times (95/95 suites). At base: `Tests: 3042 passed, 3042 total`.
- `./node_modules/.bin/eslint <95 files>`: exit 0, no findings.
- `tsc -p /tmp/claude-0/p0/tsconfig.json` (head): exit 2, 393 errors. Base: exit 2, 500 errors (see finding 11).
- Every mutation was restored by `cp` from /tmp/claude-0/p0/save, and `git status --porcelain` was clean (tracked files) after each one.

## Mutations (each run with -t on the named test; K = test failed, S = survived)
| # | test (spec:line) | mutation (product file) | result |
|1|payments.service.spec:1289 null-amount create|manual-payment-create.helper: drop tenant_id from payments.create data|K 1 failed|
|2|messages.service.spec:942 sender tenant|messages.service.ts:43 drop tenant_id in create|K|
|3|messages.service.spec:983 findAll p2|messages-list.helper.ts:55 drop recipient tenant_id|K|
|4|students.service.spec:2217 getStudentIdByProfile|students-profile.service.ts:184 drop tenant_id|K|
|5|students.service.spec:2253 guardian reuse|students-guardian-link.helper.ts:58 `collision && false`|K|
|6|guardians.controller.spec create falsy tenant|guardians.controller.ts:50 requireTenantId changed to String()|K|
|7|ai.controller.spec:224 updateSettings falsy|ai.controller.ts:80 requireTenantId changed to String()|S (finding 1)|
|8|departments.controller.spec findOne falsy|department-scope.helper.ts:29 no throw|K|
|9|billing.controller.spec:435 getUsageStats|billing-tenant-wide.guard.ts:9 condition weakened|K|
|10|security.controller.spec:741 terminateSession|security.controller.ts:39 requireActorId removed|K|
|11|security.service.spec:1338 recordLoginAttempt|security-lockout.service.ts:46 drop tenant_id|K|
|12|security.service.spec:1376 adminUnlock fail-closed|security.service.ts:175 success:true|K|
|13|security.service.spec:1395 fetchAuditLogs no tenant|security-audit-log-page.helper.ts:38 `&& false`|K|
|14|pre-primary.service.spec:1071 getMilestones|pre-primary-milestones.service.ts:25 drop tenant_id|K|
|15|pre-primary.service.spec:1087 getDailyReports|organization-scope.helper.ts:67 `\|\|` changed to `&&`|K|
|16|payment-cleanup.service.spec:1118 retries=1|payment-cleanup-resolution.helper.ts:~289 retryCount+2|K|
|17|payment-cleanup.service.spec:1244 Mpesa undefined|mpesa-result-code.ts:49 `?? '0'`|K|
|18|payment-cleanup.service.spec:1265 MTN unknown|payment-provider-query-http.helper.ts:96 drop amount/currency check|K|
|19|reconciliation.service.spec:2200 no currency|currency-default.ts:44 `?? 'USD'`|K|
|20|reconciliation.service.spec:2233 autoMatchAll policy|reconciliation.service.ts:152 assert commented out|K|
|21|sms-messages.service.spec it.each sent|sms-messages.service.ts:73 drop deliveredNotPositive|K|
|22|institution.controller.spec:1490 milestones falsy|institution-pre-primary.controller.ts:109 sub changed to tenant_id|S (caught by older tests)|
|23|institution.controller.spec:2582 KCPE no sub|institution-primary.controller.ts:49 sub changed to tenant_id|S (caught by older tests)|
|24|university.controller.spec:1238 getFacultyById falsy|university-authorization-context.helper.ts:27 drop tenant/sub check|K|
|25|communication.service.spec:582 updateMessage|communication.service.ts:79 drop sender_id|K|
Extra: deletion check (finding 2). The whole university dir still passes with the mutation.

## Not run
- Canonical Docker battery and global coverage gate (99/99/99/81); coverage was compared for the security dir only.
- Full-project tsc; ci-local-gates.sh; semgrep ratchet.
- I did not review every one of the ~600 rewritten blocks by hand; findings 1, 2 and 5 come from targeted sampling.
