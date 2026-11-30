# Pre-principal reconcile with current dev (2026-11-29)

Branch feature/preprincipal-admission-20261129. ADR-007 text and digest are
unchanged; status stays Proposed. Nothing was signed.

## Root cause shared by items 1, 2, 3 and 4

Dev's fixtures serve a TENANT/SCHOOL profile as a cohort-free ENABLED
manifest. This branch narrowed selection to ADR-007 section 6, step 2
(ADR-007 lines 661-663): "otherwise select the one compatible cohort-free
`ENABLED` manifest, which may only be the `PUBLICATION` baseline: no
cohort-free `ENABLED` manifest may serve a `TENANT` or `SCHOOL` operation
(D10-3)". The predicate is `m.scope_kind === 'PUBLICATION'` in
`selectProfile` (backend/src/release-authority/profile-selector.helper.ts),
fed by `scope_kind` set only from verified bytes in `trustedSelectable`
(commits a9e9ee7769 F6(i), 4e0499b6fd F1). Production code is correct and was
not changed: a non-pre-principal operation under a verified profile is still
admitted when the profile is the STAGED manifest of the cohort the tenant is
assigned to (ADR step 1).

Dev's tests therefore contradict the ADR text, not the branch. Their fixtures
changed; no assertion was deleted or weakened and no refusal was loosened.

## Per item

1. verified-release-catalogue.adapter.spec.ts (5 cases) and
2. INV-AUTHZ-044 operator-projection cases (2 cases): same file, 30 tests.
   Cause: fixture `profile()` was `ENABLED`, `cohort: null`, SCHOOL scope.
   Side changed: branch (selector). Fix: fixture is now the STAGED manifest of
   cohort `cohort-a` rev 1, and the store double answers a matching tenant-wide
   cohort assignment. All expectations are unchanged. ADR lines 661-663.
3. sync/offline-signed-profile-refusal.row-proof-57.spec.ts (2 cases). Same
   cause and fix (TENANT scope, cohort `cohort-57`). Untrusted-signature,
   widened-column and other-artifact refusals still assert the one 503.
4. cohort-profiles/INV-TENANCY-001.FR-009.cohort-change.spec.ts: expected
   OWNER_SIGNATURE_REQUIRED, received ROOT_SIGNATURE_REQUIRED. The code names
   were not renamed. The branch's `commitCohortChange` still returns
   OWNER_SIGNATURE_REQUIRED for a non-widening change and
   ROOT_SIGNATURE_REQUIRED for widening or a cohort removal
   (release-authority-cohort-change.helper.ts); ADR-007 names neither code
   (it names the signer classes: root for widening, D-CP-4/D-CP-8). The test's
   baseline was a non-PUBLICATION manifest, so under the branch the baseline
   was not a baseline, the pilot looked like a widening, and root was
   required. Fix: the baseline is `testBaselineBody` (PUBLICATION, the three)
   and the pilot is `withPrePrincipalOps` with no extra operation (not a
   widening), exactly as adr007-cohort-change.spec.ts builds it. The
   assertion still expects OWNER_SIGNATURE_REQUIRED.
5. common/surface-repo-conformance.repo-contract.test.ts (1 case; run with
   jest.repo-contract.config.js). Cause: the branch regenerated
   packages/dart-sdk (new BffPreprincipalAnswerDto etc.), so the reviewed Dart
   tree digest in surface-repo-conformance.baseline.json no longer matched.
   Fix: re-pinned to the observed digest, the same reviewed re-pin dev does
   (e.g. 4e4ace6632). Not a lowering; the projection is otherwise fresh (the
   other 17 cases pass).
6. scripts/pre-principal-response-proof.test.mjs was an orphan. Registered
   with `node_test_floor ... 8` in scripts/ci-local-gates.sh next to the
   release-artifact build gate [6]; the clause named is INV-AUTHZ-047 (the
   proof is produced only from the built artifact) with ADR-007 AC-006 (the
   registered 503). INV-AUTHZ-047 does not cite the new test; adding that to
   the spec is outside this task's writable paths (open question).
7. scripts/stdin-read-encoding.test.mjs: scripts/pre-principal-response-proof.mjs:54
   read stdin with `readFileSync(0, 'utf8')`; now `readFileSync(0).toString('utf8')`
   (INV-VERIFY-050).
8. scripts/test-verification-workflow-guards.py: passes after 6 and 7 (the
   orphan and the encoded stdin read were what its suites reported).
9. Portal: the full vitest run on the merged tree had one real failure,
   src/tests/security/no-api-service-worker-cache.test.ts (INV-SEC-047): seven
   test files outside src/tests/ (src/lib/web-session/*, the MFA sign-in
   challenge test) imported `@/tests/helpers/bff-preprincipal-wire`, and the
   guard bans application source importing the test tree. Side changed: branch
   (helper added by 85e1f19542). Fix: the helper moved to
   src/lib/web-session/bff-preprincipal-wire.fixture.ts and all 20 importers
   point at it; the guard is untouched. Earlier docs/evidence note
   p2-gap1-a-response-subject-reference-20261128.md still names the old path
   (historical evidence, left as is). The other full-run failure,
   AssessmentsManagement.test.tsx (BP-BLUEPRINT-0643-AC-001), passed alone
   (2 tests) and is a load flake under a busy host, not touched.
10. Suppressions: `git diff origin/dev...HEAD -- backend/src apps/portal/src`
    adds 0 lines matching eslint-disable / ts-expect-error / ts-ignore, and the
    tree count is 308 on both origin/dev and HEAD. The bar's count of 4 could
    not be reproduced with the stated command; nothing to remove.
