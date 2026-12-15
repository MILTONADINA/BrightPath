# Batch 79: SEC-117 and SEC-118 role grant boundaries

Scope baseline: `f73af7f0df6651a018dd200f43a01e5bb63e75eb` (HEAD when this worker started). All own-diff checks use this baseline, not the integration merge base.

## Findings and attack evidence

Both findings reproduced before production edits through HTTP, the actual controllers, RolesGuard and RecentReauthGuard. Authentication and persistence are synthetic; persistence evaluates the actual predicates. This is unit-level security evidence, not canonical backend verification or release approval.

- SEC-117: FIXED-NOW. The named test at `backend/src/auth/role-grant-boundaries.SEC-117.SEC-118.http.spec.ts:144` submits a foreign organization as a tenant-wide administrator through context creation, single-role assignment, role replacement and account replacement. Previously the first three returned 201/201/200. With the complete account fixture, the mutation also returned 200 on account replacement. The fix resolves every named school under the principal tenant before applying scope, rather than resolving only names not already covered by a role grant. Foreign and absent organizations now return 404 before profile or role writes; local destinations and intentionally tenant-wide grants remain supported.
- SEC-118: FIXED-NOW. The named test at `backend/src/auth/role-grant-boundaries.SEC-117.SEC-118.http.spec.ts:156` submits sibling-school, unplaced, foreign and absent profiles with omitted and explicit grant organization. Before the fix, context creation returned 201 for the sibling target; the single-role assignment comparison already refused it. Context creation now uses the existing canonical profile predicate over only route-authorizing role rows. The mixed-role regression at line 177 prevents an unrelated tenant-wide teacher row donating target scope.

Initial measurement: `npx jest --runTestsByPath src/auth/role-grant-boundaries.SEC-117.SEC-118.http.spec.ts --maxWorkers=2` returned `Tests:       6 failed, 3 passed, 9 total` and `rc=1`. One initial failure was an incomplete account profile-write double; that double was supplied before mutation proof, so the account mutation demonstrably exercises the real insecure write path rather than a fixture exception.

## Mutation proof

- SEC-117: restore the old filter that excludes already-covered names from tenant resolution. Run `npx jest --runTestsByPath src/auth/role-grant-boundaries.SEC-117.SEC-118.http.spec.ts --testNamePattern='SEC-117 .*tenant-wide admin' --maxWorkers=2`. Result: `Tests:       4 failed, 5 skipped, 9 total`; `SEC-117 mutation rc=1`. All four insecure writes returned success instead of the required 404. Restore the guard.
- SEC-118: make the target-profile scope predicate tenant-wide regardless of actor school. Run `npx jest --runTestsByPath src/auth/role-grant-boundaries.SEC-117.SEC-118.http.spec.ts --testNamePattern='SEC-118' --maxWorkers=2`. Result: `Tests:       2 failed, 7 passed, 9 total`; `SEC-118 mutation rc=1`. Sibling adoption and mixed-role scope donation returned 201 instead of 404. Restore the predicate. The describe name includes SEC-118, so this pattern runs all nine cases.
- Restored final targeted battery: 11 suites, 161 tests passed, `final_focused rc=0`. The final attack suite includes no-profile-write and no-role-write assertions. No test was deleted or disabled. The filtered snapshot battery deliberately excludes the existing database-backed cases under this job's no-database-runner restriction: 13 passed, 11 not selected, `snapshot_rc=0`.

## Same-shape sweep and decisions taken

- SEC-117 sibling routes: POST `/user-roles`, PUT `/user-roles/:id` and PUT `/user-roles/:id/account` share the affected RolesGuard path with POST `/auth/roles/contexts`; all four are covered by the HTTP matrix and the single generalized fix. Other named organization aliases use the same tenant resolver. No endpoint-specific exception was added.
- SEC-118 sibling paths: `backend/src/users/user-role-grant.helper.ts:73` and `backend/src/users/user-role-set-replacement.helper.ts:65` already apply the canonical target-profile predicate. Context update/revoke operate on an existing role row and resolve authority in that row's school via `backend/src/auth/role-mutation-policy.ts:90`; they do not create a new profile-to-role association. No additional production sibling edit is required.
- Extend INV-TENANCY-002 additively and register the new HTTP suite in the existing named-school authorization battery in `scripts/ci-local-gates.sh`. Floors, baselines and thresholds are unchanged.
- Preserve tenant-wide profile scope for a tenant-wide authorizing row; an unplaced profile is not a tenant-wide grant and remains inaccessible to a school-scoped authorizer. This follows INV-TENANCY-002 and the existing canonical profile predicate.

## Existing assertion changes

The assertions below encoded the insecure optimization that already-covered organization ids need no tenant read. Replace that optimization with explicit ownership proof; retain every successful-admission and role-pairing assertion.

- `backend/src/auth/authorization-snapshot.helper.spec.ts:263`: no organization read -> exact named-id plus tenant predicate; supply a legitimate same-tenant organization fixture.
- `backend/src/auth/roles-guard-organization-scope.spec.ts:182`: own school causes no organization read -> exact own-school plus tenant predicate.
- `backend/src/auth/roles-guard-organization-scope.spec.ts:202`: tenant-wide caller causes no organization read -> exact named-school plus tenant predicate.
- `backend/src/auth/roles-guard-organization-scope.spec.ts:315`: multi-role route causes no organization reads -> two organization reads, retaining both independent admission assertions.
- Other scope fixtures now supply the legitimate organization that their positive admission case names. The scope file was rerun alone after its initial fixture failures: 17 passed, `scope_rerun rc=0`.

## Verification and self-check

Executed in this session:

- Prettier on changed TypeScript files only, followed by ESLint with zero warnings: `final_lint rc=0`. No formatter touched the invariant specification.
- Focused HTTP/auth/users battery: 11 suites / 161 tests, `final_focused rc=0`; Jest parallelism capped at two workers throughout.
- Production typecheck: `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`, `typecheck rc=0`.
- `nice -n 10 node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`, `openapi_freshness rc=0`. No controller or DTO changed; no generated contract update is required.
- Spec traceability, tenancy invariants, behavioural proofs, ratchet-maintenance policy, gate floors, OpenAPI breaking and response-schema checks all exited zero.
- `node --test scripts/r122-verification-wiring.test.mjs`: 58 passed, 0 failed, exit zero.
- Shell syntax and staged whitespace checks: `gate_shell_syntax rc=0`, `staged_diff_check rc=0`.
- Own-diff self-check ran against the starting commit: no forbidden additions; invariant specification has 14 added lines and no removed lines; only allowed paths changed; no service/controller cap applies to the changed helpers/specs.

Full backend suite: NOT RUN (orchestrator). Full gate and database runners: NOT RUN (job scope). No deployment or production approval is claimed.

## Open questions for the CTO

None within the bounded role-grant boundary fixes.
