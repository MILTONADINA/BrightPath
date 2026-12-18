VERDICT: FIX — the grant-based policy writes and the twelve catalogue listings are sound and admit nothing, but the branch leaves two gate-run tests red that pass at BASE.

Branch `feature/b80-cloud8-draft-872-20261218` at 5140b27e1, BASE 3cb2ce2e9d (ancestor: yes). 3 commits, 26 files, +2221/-133. Verifier: independent cloud worker, 2026-12-18.

## Findings

1. **blocker** `docs/security/inventories/portal-release-calls.{json,md}` were not regenerated. Listing `attendance.policy.current` and the other new bindings changes the static census: rows go from `catalogue_id: null, enabled_in_profile: false` to `attendance.policy.current, true`.
   Gate `node_test_floor 'portal release-call census'` (scripts/ci-local-gates.sh:479) now fails.
   `node scripts/check-portal-release-calls.mjs --check` -> branch: `portal_release_calls_inventory STALE` (exit 1); BASE: `CURRENT`.
   `node --test scripts/check-portal-release-calls.test.mjs` -> `# fail 1` (test at :213, real-tree deepEqual).
   Repair: run the script's `--write`, review the verdict flips, and record that "enabled in proposed list A" is static scope, not signed admission.
2. **blocker** `deploy/selfhost/tests/first-school-smoke.test.mjs:285-310` still asserts that `GET /api/v1/attendance/policies/current` and `GET /api/v1/attendance/configured-sessions/:id/roster` are uncatalogued gaps. The branch catalogues both, so the test fails: `AssertionError: GET /api/v1/attendance/policies/current true !== false`.
   This file is run by the selfhost gate (ci-local-gates.sh:2438 loop). Branch: `# fail 1`; BASE: `# pass 7 # fail 0`.
   RULES requires a server contract change to update deploy/selfhost in the same commit. Move the two bindings to the mapped list, and check that the smoke flow itself does not rely on the gap.
3. **should-fix** `backend/src/enrolment-create/enrolment-grant-scope.helper.spec.ts` adds `controller.prototype as unknown as Record<string, unknown>`, which RULES forbids (`as unknown as`). Use `Reflect.get(controller.prototype, method)` or a typed index instead.
4. **note (sound)** Authorization: `EnrolmentPolicyController` moves from `RolesGuard` + `@Roles(ADMIN, PRINCIPAL)` to `SchoolCapabilityGuard` + `@SchoolCapability('BP-ENROLMENT-CREATE-001')`. The service now calls `enrolmentGrantScope()`, which reads current school grants (`schoolCapabilityGrants`, tenant+principal+capability) and refuses an empty set with 403.
   No role label decides anything. In `first-school-role.catalogue.ts` only `school_administrator` holds BP-ENROLMENT-CREATE-001, so first-school authority is not widened. The scope is `{tenantWide:false, organizationIds}` and is re-asserted by `assertScopeCoversOrganization`.
   The unchanged queries predicate `tenant_id` + `organization_id` (enrolment-policy-helper.ts:60-75). Intent replays are keyed by tenant and then compared on `organization_id` (service.ts:60-65, 133-138).
5. **note (sound)** Nothing is enabled. No release-profile, manifest, receipt or `docs/product/release-profiles/*` file changes. Every new entry carries `gates: [..., 'manifest-admission']`, and `release-catalogue-rows-grade-writes.spec.ts:213-240` proves each write is served only when the manifest admits its own id (`NOT_ADMITTED` otherwise).
   The production-mode census "ADMITTED" rows are under the census's test manifest. Bearer is still refused (`EXECUTION_IDENTITY_UNRESOLVED`).
6. **note (tightening, not weakening)** `backend/release-catalogue-unmapped.baseline` loses 12 lines. `scripts/check-release-catalogue.mjs:17-21` makes this baseline shrink-only and fails a stale line, and the 12 routes are now mapped.
   The same holds for the removals from `UNCATALOGUED_LIST_A_CAPABILITY_ROUTES` (v1-effect-fence.G2-6), the `role-grant-rebinding.spec.ts` label-gated allowlist (the controller is no longer label-gated) and the G3.6 NOT_PROVEN list (`BP-ATTENDANCE-PROJECTION-001` is now bound). In each case the removed line is now positively asserted elsewhere: v1 effect routes, the grant-scope guard test, and `resolved` bindings.
7. **note** The measured constants match reality because their suites pass: G5.5 `TYPED_CATALOGUE_BINDINGS 162`, G3.3 `SchoolCapabilityGuard: 42` / `CATALOGUED_TENANT_ROUTES 118`, first-half `GUARD_IDS 69`. No `node_test_floor` was changed, and ci-local-gates.sh and PLATFORM_INVARIANTS_SPEC.md are untouched.
8. **note for CTO** The guard change and listings rest on `docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md`, which is "delegated decision, not owner-signed". Keep it OWNER-visible; the branch changes no OWNER-ONLY cell.

## Commands (last lines)
- `jest --maxWorkers=2` over 102 suites (the 14 changed specs and every backend spec naming a changed file) -> `Tests: 2630 passed, 2630 total`
- `node scripts/check-release-catalogue.mjs` -> `release-catalogue: entries=169 failures=0 ... unmapped_new=0` (exit 0)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0
- `node scripts/check-openapi-freshness.mjs` -> `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `node scripts/check-openapi-breaking.mjs` -> `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`
- `node --test` over the 13 script/selfhost tests naming changed files -> branch `# fail 7`, BASE (same files) `# fail 5`
   The two extra failures are findings 1 and 2.
   The failures common to both are pre-existing or environmental: practice-school, backend-build-catalogue G2.2, edge-control-plane-rows (`git merge-base origin/dev` with no origin/dev ref), release-artifact-http-census and -revocation.
- Scan of added lines for suppressions: one `as unknown as` (finding 3); no eslint-disable, ts-ignore, skip, only, todo or `|| true`.

## Mutation proofs (each saved file was copied back; `git status` was clean afterwards)
- M1 `enrolment-policy.service.ts`: replaced `enrolmentGrantScope(...)` in `draft` with a tenant-wide scope -> BP-ENROLMENT-CREATE-001.policy.spec `Tests: 3 failed, 14 passed`; restored -> `17 passed`.
- M2 `release-catalogue.entries.ts`: dropped `'manifest-admission'` from `publication.grade.publish` -> rows-grade-writes.spec `1 failed, 16 passed` (row 33); restored -> `17 passed`.
- M3 `enrolment-policy.controller.ts`: `@SchoolCapability('BP-ATTENDANCE-POLICY-001')` -> grant-scope.helper.spec `1 failed, 16 passed` ("controller uses the capability guard, never RolesGuard"); restored -> `17 passed`.

## Collisions
The branch adds no spec clause id, no gate number and no floor, so there are no collisions to report.

## Could not run here
- Backend typecheck (coordinator re-run, serial, alone on the host): `NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` -> branch `exit=0`, BASE `exit=0` (0 `error TS`). The RULES heap of 6656 MB is OOM-killed on BASE too (exit 137/134), so that RULES line needs a CTO decision.
- Canonical docker backend verification: no Docker here.

## LESSONS
- npm ci fails at BASE | used root `CI=true pnpm install --frozen-lockfile` instead | `backend/package-lock.json` is out of sync with `backend/package.json` (`npm ci --workspaces=false`: "Missing: chokidar@4.0.3 from lock file"), so the RULES install line is broken | proposed class check: run `npm ci --dry-run` in backend in ci-local-gates | not proven here (verifier makes no gate change).
- Generated inventories go stale when the release catalogue changes | regenerate (finding 1) | catalogue editors don't know `check-portal-release-calls.mjs --check` depends on `release-catalogue.entries.ts` | proposed: check-release-catalogue should also run the portal-release-calls `--check` | not proven here.
