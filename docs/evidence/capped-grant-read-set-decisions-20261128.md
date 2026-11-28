# Capped grant reads must not answer set decisions (INV-VERIFY-013 sweep)

Date: 2026-11-28. Branch: `feature/batch35-callbacks-reports-comms-gate56-20261128`.
Sibling of `ef4c19816d` ("a grant read that hit its row cap names no leaf school").

## Commits

1. `e5e986cacc` fix(auth): a capped grant read lists no grant_schools on GET /auth/roles
2. `dd074e36e2` fix(identity): GET /identity/contexts refuses a capped grant read
3. `2aa2fba4f0` fix(auth): schoolCapabilityGrants answers no grant from a capped read
4. `ebf26a53bf` fix(auth): a capped administrator-grant read still requires MFA
5. the commit carrying this record: fix(auth): a capped grant read never proves "no conflicting duty"

## Defect class

`liveSchoolGrantRows` (`backend/src/auth/role-grants/school-capability-grants.helper.ts`)
and `liveSchoolRoleGrants` / `principalHoldsMfaRequiredRole`
(`backend/src/auth/role-grants/role-grant.resolver.ts`) read at most 200 grant
rows ordered by id and filter revocation facts AFTER the cap. Each returned
row is true, so a per-school yes/no answer is safe (it can only under-answer).
A set decision is not: "exactly one school", "no other / no conflicting
grant", "the principal's full list". 199 or 200 revoked rows followed by live
grants look like "only A" or "none".

Every new test uses that shape with zero-padded ids
(`00000000-0000-4000-8000-000000000001` …) so the by-id order is deterministic.

## Consumers of liveSchoolGrantRows / schoolCapabilityGrants / currentSchoolRoleGrants / currentSchoolGrantRead / grantSchools / grantsAt (non-test)

| Consumer | Deciding line | Decision | Verdict |
|---|---|---|---|
| `auth/leaf-school-resolution.helper.ts` `resolveLeafSchool` | `schoolGrants && schoolGrants.complete ? … : []`, then `named.length !== 1` | exactly one leaf | fixed in `ef4c19816d` |
| `auth/current-user-authority.helper.ts` `currentGrantSchools` | `return grantSchools(await currentSchoolRoleGrants(…))`; portal `grantSchools.length === 1 ? grantSchools[0] : null` | the list / exactly one current school | **fixed** (commit 1) |
| `identity/identity-context-rows.helper.ts` via `IdentityAccountService.listContexts` | `return { items: contextsFromRoleRows(tenantId, rows), complete: true }` | the complete context list (FR-015) | **fixed** (commit 2) |
| same helper via `selectContext` | `contextsFromRoleRows(…).find((c) => c.organization_id === organizationId)` | is THIS context live | safe (per-context); kept |
| `finance-adjustments/finance-adjustments-admission.guard.ts:176` | `return leaves.length === 1 ? leaves[0] : null;` | exactly one leaf | **fixed** at the source (commit 3) |
| `finance/legacy-settlement-delegation.service.ts:153` | `if (leaves.length !== 1) {` | exactly one leaf | **fixed** at the source (commit 3) |
| `finance/payment-edit-disposition.helper.ts:159` | `if (leaves.length !== 1) {` | exactly one leaf | **fixed** at the source (commit 3) |
| `auth/role-grants/school-capability.guard.ts:129` | `req.organizationScope = { tenantWide: false, organizationIds: schools };` → `attendance-organization-scope.helper.ts` `if (roleScope.organizationIds.length === 1)` | request scope list / exactly one school | **fixed** at the source (commit 3) |
| `academic-publication/academic-publication-actor.helper.ts:77`, `academic-publication-policy-actor.helper.ts:39` | `{ tenantWide: false, organizationIds: grantSchools(grants) }` into `resolveAttendanceScope` | exactly one school | **fixed** at the source (commit 3) |
| `enrolment-create/enrolment-grant-scope.helper.ts`, `enrollments/learner-batch/learner-batch-scope.helper.ts`, `enrollments/enrolment-exit-grant.helper.ts` | `return { tenantWide: false, organizationIds }` | scope list (filter) | under-inclusive filter; covered by commit 3 |
| `hod/hod-grade-verify-capability.helper.ts:72`, `learner-onboard.service.ts:63`, `attendance-grant-cohort.helper.ts:42`, `assessment-read-actor.helper.ts`, `report-projection.controller.ts`, `finance-collection-capability.service.ts:69`, `attendance-configured-session-read.helper.ts:100` | `granted.has(organization_id)` / `.includes(organizationId)` / `grantsAt(…)` / `organization_id: { in: grantSchools(grants) }` | per-school yes/no or filter | safe (under-inclusive) |
| `ux-journeys/verified-release-catalogue.adapter.ts:163`, `staging-release-catalogue.adapter.ts:74` | `grants.filter((g) => admittedAt.get(g.organizationId)?.has(g.capability))` | advertised operations (presentation) | safe (under-inclusive) |
| `auth/role-grants/request-school-capability-grants.helper.ts:42` | `schoolCapabilityGrantsFrom(read, …)` returns null unless `read.complete` | reuse | already safe |

The fix for the shared rows (commit 3) is at `schoolCapabilityGrants`, the one
function that drops the completeness flag: `if (!read.complete) return [];`.
Per-school callers of a capped read now also deny; that over-refusal is
fail-closed and only reachable by a principal with ≥200 current-window grant
rows (including revoked rows) for the role set.

## Same shape elsewhere (`take: …MAX` in auth, identity, common/guards)

| Read | Set decision? | Verdict |
|---|---|---|
| `role-grant.resolver.ts:247` `principalHoldsMfaRequiredRole` (cross-school administrator rows, cap 200, revocations after) | "holds NO administrator grant" → MFA not required | **fixed** (commit 4): a capped read requires MFA |
| `role-grant-rules.helper.ts:156` `assertNoDuplicateOrDutyConflict` via `liveSchoolRoleGrants` | "NO conflicting / duplicate grant" (separation of duties) | **fixed** (commit 5): a capped read refuses with ACCESS.GRANT.DUTY_CONFLICT |
| `role-grant-revoke.helper.ts:73` `assertNotLastAdministrator` | "no OTHER administrator" → refuse revoke | safe direction (under-count refuses); listed |
| `role-grant.resolver.ts` `liveOperatorGrants` → `platform-grant-revoke.helper.ts:143` (last operator), `platform-operator-bootstrap.helper.ts:65` (`length > 0` blocks bootstrap) | "no other operator" / "no operator exists" | revoke side safe; **bootstrap likely NOT safe (by reading, not proven by a test here)**: `liveOperatorGrants` reads 200 PLATFORM rows of every principal by id and filters revocations after, so 200 revoked operator rows would make it empty and `if ((await liveOperatorGrants(tx, now)).length > 0)` would not block the bootstrap. Not fixed here (control-plane ceremony; needs its own failing test and owner review); recommended follow-up |
| `role-grant.resolver.ts` `livePlatformRoleGrants` (per principal) | `length > 0` = holds operator | per-principal yes/no; under-answer denies operator authority consistently (guard and MFA use the same read); listed |
| `principal-grant.store.ts:142` `findLiveGrants` (cap 200, no revocation filter) → `principal-exit-fence.helper.ts:71` (fence ALL live grants), `principal-grant-issue.helper.ts:60` (duty conflict over ALL live grants) | yes: "all grants" / "no conflict" | **NOT safe beyond 200 live grants of one principal at one tenant/school scope**; not fixed (different store, needs completeness on the GrantStore port); recommended follow-up |
| `principal-grant.store.ts:192` `dutyConflicts` (cap 200) | conflict rule set | rule table, not grant rows; listed |
| `identity/learner-relationship-*.helper.ts` `take: LIVE_SET_MAX_ROWS + 1` | reads one extra row to detect overflow | safe pattern |
| `identity/learner-relationship-payer-items.helper.ts:456,483`, `learner-relationship-dual-read.helper.ts:100`, `learner-relationship-*.helper.ts` `MAX_TENANT_ORGANIZATIONS`, `MAX_GUARDIAN_PARTIES` | relationship data, not grant rows | outside this class; listed, not audited here |
| `security-key-rotation-apply.helper.ts:64`, `mfa-binding.store.ts:81`, `passkey-authentication.helper.ts:114`, `passkey-credential-inventory.helper.ts:38`, `principal-grant-delivery.helper.ts:119`, `role-context-scope.helper.ts:52`, `common/guards/release-evidence-reader.provider.ts:122,130` | not grant-row authorization sets (`take: 2` reads detect "more than one") | outside this class |

## Root cause: filter revocations in the query?

Not implemented; recommended follow-up.

- The Prisma models have no relation between `access_grants` and
  `access_grant_revocations` (`awk '/^model access_grants \{/,/^\}/' prisma/schema.prisma | grep -c access_grant_revocations` → `0`, and `0` the other way), so a
  `revocations: { none: {} }` filter needs a schema change outside this lane.
- A raw `NOT EXISTS` (`$queryRaw`) would merge the grant and revocation reads
  into one operation (the count would drop, not grow), but it changes
  `SchoolCapabilityClient` (adds `$queryRaw`) for every caller and every
  grant-store fake, and the INV-SCALE-001 measurement asserts the shape it
  measures: `scale-request-query-count.spec.ts` pins
  `SCALE_SIGNED_IN_QUERY_CEILING = 15` with measured
  `SCALE-1 queries=15` / `SCALE-1 grant-only queries=15`, and requires exactly
  one `access_grant_revocations.findMany` per grant-only request.
- Even with in-query filtering the cap still applies to live rows and to the
  leaf-school filter, so the completeness checks above stay necessary.

## Verification (this session)

- `npx tsc --noEmit -p tsconfig.build.json` (with `NODE_OPTIONS=--max-old-space-size=8192`; the default heap aborted with an OOM on this host): exit 0.
- `npx jest src/auth src/identity --maxWorkers=3`: `Test Suites: 384 passed, 384 total`, `Tests: 4262 passed, 4262 total`, exit 0.
  An earlier run at load average ~78 had two load-only failures
  (`identity-FR-026-timing.spec.ts` p95 spread 230 ms; a 60 s timeout in
  `role-grants-candidates.spec.ts`); both passed when re-run alone.
- Consumer directories (`src/finance src/finance-adjustments src/finance-collection src/academic-publication src/enrollments src/enrolment-create src/hod src/ux-journeys src/learner-onboard src/attendance src/reports`): 809 suites, 9000 tests passed;
  (`src/platform src/audit src/ux-journeys src/common src/finance src/finance-adjustments`): 1261 suites, 15354 tests passed.
- Each fix: the test failed before the fix, passes after, and fails again with
  the guard removed (mutation), recorded in the commit messages.
- Prettier `--check` and `eslint --max-warnings=0` on every changed file: clean.
