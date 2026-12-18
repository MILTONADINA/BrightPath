VERDICT: FIX — the rewrite is real (452 assertion-free + 75 defined-only blocks down to 3 helper-asserted ones, 26/27 behaviour-breaking mutations killed, no product change), but the branch adds new `as any` casts the brief forbids and has no census/report.
Branch origin/feature/b80-cloud6-real-tests-p4-20261218 @5a2e9bed9, BASE 3cb2ce2e9d, 29 commits, 60 files (+3697/-3450).
## Findings
1. backend/src/staff/staff.service.spec.ts:1170,1173,1180,1182,1206 — should-fix — the new `hireWorld`/`hireDto` helpers (commit 352b669e6) add 5 `as any` casts; brief G64 says "no `as any`… build properly typed fixtures". The file's total did drop (53->37) because older casts went away, but these 5 lines are new.
   evidence: `git show 3cb2ce2e9d:backend/src/staff/staff.service.spec.ts | grep -c "hireDto\|hireWorld"` -> 0; `git diff BASE HEAD | grep '^+' | grep -c 'as any'` -> 14 (the other 9 are in notification.service.spec.ts)
2. backend/src/notifications/notification.service.spec.ts:2650-2662,3668-3672,3696,3765,3791 — should-fix — the rewritten blocks call private methods through `(service as any)`. The pattern was already in the file, but the count of those calls went 8->12. A typed accessor (or calling the delivery/push service the spec already holds) would avoid the cast. `as any` in the file overall went 30->28.
3. backend/src/auth/refusal-proof.spec-helper.ts:28-31 — note — `fixture<T>(value: NoInfer<DeepPartial<T>>): T` is an unchecked widening cast written as a function. It is better than `as any` (keys must exist on T), but it is still a cast; reviewers should accept it knowingly. It is used in about 400 places.
4. No report or census on the branch — should-fix (deliverable) — brief steps 1 and "First line of your report" want the census script, counts, the duplicate-deletion justifications and the defect list. `git diff --name-only BASE HEAD | grep -v spec` -> empty. I could not check its claims, so I made my own census (below).
5. Test-block deletions are not only exact duplicates — note. Base 2102 tests -> head 1967 (-135). About 60 are `should be defined`. The rest are try/catch-swallowed or argument-less calls (e.g. `service.String()`, `service.eraseData?.()`, `updatePolicyTemplate`), several of them on methods that do not exist. I spot-checked 6 groups (gdpr 'Not provided' -> gdpr.service.spec.ts:835-856; app-roles Infinity -> covered by the remaining :180 test; teacher createEvent date -> :2568-2607; auth.controller string-error -> :1629-1684; platform string errors -> :1725ff; staff dateOfBirth -> :1208-1231). In every one a stronger asserted block covers the case. Not exhaustively verified for all ~75.
6. backend/src/feature-flags/feature-flags.service.spec.ts:463 — note — the fixture has `is_enabled: true`, so the mutation `?? f.is_enabled` -> `?? true` survives (M13). `?? false` is killed (M13b). It tests one polarity only.
7. backend/src/auth/roles.guard.spec.ts:703 — note — the NOT_PROVEN block asserts `resolves.toBe(true)` for a tenantless principal handed a tenant-scoped admin row. This pins "admit" as the expected result. Adding a defence-in-depth refusal later would wrongly fail this test; asserting only `req.tenantId` undefined would be enough.
8. backend/src/feature-flags/feature-flag.guard.spec.ts:133 — note — "fails closed" is proved by a TypeError crash on an empty ExecutionContext. That is honest, but it is a crash, not a designed refusal.
9. backend/src/platform/platform.service.spec.ts:1465 — note — an empty `describe('instance', () => {})` is left behind. backend/src/notifications/notification.service.spec.ts:3743 still has a swallowed `catch (_) {}`, which was already in base.
10. backend/src/tvet/tvet.controller.spec.ts — note — in BASE and HEAD alike, `controller` has type `never` (316 TS errors), so the new fixture()/expectRefusal code there is not actually type-checked. This is not a regression.
## Scope / hygiene
- Every changed file is a *.spec.ts or *.spec-helper.ts under a partition-4 dir (admin app-version auth cache feature-flags gdpr notifications platform staff teacher tvet). No product, gate or baseline file changed. `git diff --name-only BASE HEAD | grep -v 'spec\.ts$\|spec-helper\.ts$'` -> empty
- No .skip/.only/.todo/xit/xdescribe/eslint-disable/ts-ignore/ts-expect-error/`|| true` added. `as any` added: see 1-2. Suppression count fell in all 22 files that changed it, none rose.
- Removed `expect(` lines (22, not counting toBeDefined) were all inside swallowed try/catch or re-homed. Stale `resolves {success:false}` expectations were replaced by the real rejection (auth.controller.spec.ts:1629-1684).
- Census (TS-AST script, 20 partition dirs, helper-aware): BASE total=8943 assertionFree=452 onlyToBeDefined=75 swallowedCatch=311 -> HEAD total=8808 assertionFree=3 onlyToBeDefined=0 swallowedCatch=1. The 3 are in auth/public-surface-*.G25.spec.ts (untouched; their assertions sit in cross-file helpers).
## Commands (last lines)
- jest, 59 changed specs, --maxWorkers=2, run 1: `Tests: 1967 passed, 1967 total`; run 2: `Tests: 1967 passed, 1967 total`
- the same files at BASE (main checkout): `Tests: 2102 passed, 2102 total`
- tsc with a temporary tsconfig (extends backend/tsconfig.json, includes only the 60 changed files) -> HEAD 493 errors vs BASE 561 on the same set. `comm -13` of the line-stripped error messages for spec files gives empty output: no new type error.
- `./node_modules/.bin/eslint <60 files>` -> exit 0 (only a synckit warning)
- After each mutation the file was restored with cp from /tmp/claude-0/p4/save. `git status --porcelain` showed only untracked node_modules symlinks.
## Mutations (27 behaviour-breaking runs + 1 equivalent; each run with -t on the named block)
| # | test (file:line) | mutation | result |
|M1|gdpr.service.spec:789 null version/granted=false|gdpr-consents.service.ts:128 drop findFirst tenant_id|1 failed|
|M2|gdpr.controller.spec:218 updateConsent falsy tenant|gdpr.controller.ts:85 drop requireTenantId|1 failed|
|M3|gdpr.service.spec:789|gdpr-consents.service.ts:154 drop updateMany tenant_id|1 failed|
|M4|gdpr.service.spec:632 granted=true|consents version +2|1 failed|
|M5|roles.guard.spec:685 single role tenant_id|request-authorization-snapshot.helper.ts:251 drop tenant_id predicate|1 failed|
|M6|auth.module.spec:88 VITE fallback|auth.module.ts:218 drop VITE_SUPABASE_URL|1 failed|
|M7|auth.module.spec:76 internal URL|auth.module.ts:217 ignore SUPABASE_INTERNAL_URL|1 failed|
|M8|tvet.controller.spec:1794 createCompetencyUnit falsy|tvet.controller.ts:59 drop requireTenantId|1 failed|
|M9|staff.service.spec:1208 dateOfBirth->Date|staff-core-create.helper.ts:134 pass raw string|1 failed|
|M10|staff.service.spec:1220|staff-core-create.helper.ts:125 tenant_id undefined|1 failed|
|M11|staff.service.spec:1231 non-Error 202|provisioning-saga.helper.ts:61 change code|1 failed|
|M12|feature-flags.service.spec:496 chain|admin.service.ts:56 `?? true`|1 failed|
|M13|feature-flags.service.spec:463|core.service.ts:102 `?? true` (same result for this fixture)|SURVIVED (finding 6)|
|M13b|same|core.service.ts:102 `?? false`|1 failed|
|M14|feature-flag.guard.spec:142 'unknown'|guard.ts:69 'none'|1 failed|
|M15|feature-flags.service.spec:463|core.service.ts:95 tenant predicate -> IS NOT NULL|1 failed|
|M16|notification.service.spec:2646 overnight|quiet-hours.helper.ts:42 `||`->`&&`|1 failed|
|M17|notification.service.spec:3748 0 tokens|push.service.ts:140 `===0`->`<0`|1 failed|
|M18|notification.service.spec:2345 FCM off|push.service.ts:81 return instead of throw|1 failed|
|M19|notification.service.spec:3748|push.service.ts:133 skip removeDeviceTokens|1 failed|
|M20|teacher.service.spec:2503 perf calc|teacher-parent-analytics.helper.ts:24 drop tenant_id|1 failed|
|M21|teacher.service.spec:2503|helper.ts:60 pass_rate denominator +1|1 failed|
|M22|staff.controller.spec:343 getStats null tenant|staff.controller.ts:76 drop requireTenantId|1 failed|
|M23|platform.controller.spec:335 createPolicy falsy|platform-policies.controller.ts:59 drop requireTenantId|1 failed|
|M24|platform.service.spec:1725 string throw|platform-billing.service.ts:65 change logged value|1 failed|
|M25|admin.controller.spec:165 DTO limit|import-history-query.dto.ts:30 Max 1000|1 failed|
|M26|admin.controller.spec:147 custom limit|import-history.helper.ts:39 skip page*limit|1 failed|
|M27|supabase.strategy.spec:588 null lockTime|supabase.strategy.ts:182 0->Infinity|1 failed|
## Product defects
The branch claims none (no report). The NOT_PROVEN titles (roles.guard.spec:703,717; notification.service.spec:3604,3815) record behaviour that was deliberately removed, not defects. M5 confirms the tenant-NULL role-read predicate is enforced and tested.
## Not run
Docker canonical backend battery / coverage gate 99/99/99/81 (the ~135 deleted blocks may affect branch coverage), full-project tsc, ci-local-gates.sh, semgrep ratchet.
