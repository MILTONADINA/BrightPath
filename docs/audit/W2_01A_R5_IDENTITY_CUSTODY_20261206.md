# W2-01a R5 — transactional identity attachment and delayed custody

## Scope and authority

Bounded remediation of the independent verifier's HIGH transactional race,
CRITICAL delayed cleanup, closed-class specification conflict and JavaScript
lint findings. Authority: the R5 worker assignment; existing clauses
INV-TENANCY-001 and INV-TENANCY-027. This is local implementation evidence, not
code convergence, canonical coverage, release approval or live-provider proof.

The separate `POST /imports/staff/profile` bypass reported by the verifier is an
out-of-scope follow-up. Its production helper was not changed:
`git diff --quiet -- backend/src/misc/misc-staff-profile-provisioning.helper.ts`
emitted `R5_SCOPE_IMPORT_HELPER_UNCHANGED=1` in the session wrapper.

## Boundary changes

- `staff-identity-attachment.helper.ts` performs unique profile/public-user
  INSERTs inside the staff transaction. It never updates an existing identity's
  tenant, school, organization, activation or personal fields. An identity-row
  P2002 becomes an opaque identity conflict, distinct from a duplicate staff
  number. The transaction rolls back before staff/seat/audit effects commit.
- `StaffCoreService` records a terminal custody conflict without Auth rollback
  on that collision. If recording the conflict fails, the attempt remains
  pending; the delayed worker independently checks occupancy before cleanup.
- Backend attempts durably start with `identity_custody: unknown`; only a
  successful collision check permits the `verified` transition. Lookup failure
  does not become ownership through elapsed time or a provider marker.
- Cleanup delegation rechecks both identity tables, including inactive rows,
  before transferring custody. Its compare-and-set includes the owner token and
  stage. The final cleanup worker also verifies saga custody and occupancy
  before ban/delete. Foreground compensation rechecks the same boundary.
- Occupied/unverifiable saga cleanup records remain unresolved for independent
  investigation; they are not authorization to delete. Older version-1 saga
  cleanup records without verified custody fail closed. This deliberately does
  not turn an unknown record into an automatic destructive repair.
- INV-TENANCY-001 now explicitly includes the fourth, deny-only provisioning
  flow. Its response exception permits only generic refusal/pending versus
  creation, never existing-identity scope/status/payload disclosure. The other
  three lifecycle flows retain byte-uniform responses and their grant checks.
- The identity-lifecycle catalogue is reconciled and re-pinned. The two obsolete
  staff-upsert triage allowances are removed and that catalogue is re-pinned; no
  scanner floor, debt baseline or OpenAPI exception was relaxed.
- Removed the unused `walkTypeScript` options parameter and unused `collapse`
  function, without disabling any JavaScript lint rule.

## Test-first reproduction and mutations

The tests use in-memory Prisma/Auth doubles, actual staff saga/service and both
worker services. Unique insertion and transaction rollback are modelled in the
fixture; these are not PostgreSQL or live Auth results.

All runs below used, from `backend/`:
`npx jest --runTestsByPath src/staff/staff-identity-custody.r5.spec.ts --maxWorkers=3`
(the final restored run also supplied `--verbose`).

| State                                                         | Exact observed result line                   | Wrapper result                             |
| ------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------ |
| First tests, before production edits                          | `Tests:       4 failed, 4 total`             | `R5_RED_EXIT=1`                            |
| Initial race/delayed fix                                      | `Tests:       4 passed, 4 total`             | `R5_GREEN_EXIT=0`                          |
| Added direct-final-worker regression, before its guard        | `Tests:       2 failed, 5 passed, 7 total`   | `R5_CLEANUP_RED_EXIT=1`                    |
| Added generic-error compensation regression, before its guard | `Tests:       1 failed, 10 passed, 11 total` | `R5_COMPENSATION_RED_EXIT=1`               |
| Mutation: restore scope-changing profile upsert               | `Tests:       3 failed, 8 passed, 11 total`  | `R5_RACE_MUTATION_FINAL_EXIT=1`            |
| Mutation: remove delegation and final-worker custody checks   | `Tests:       6 failed, 5 passed, 11 total`  | `R5_DELAYED_CUSTODY_MUTATION_FINAL_EXIT=1` |
| Mutation: remove foreground compensation verification         | `Tests:       1 failed, 10 passed, 11 total` | `R5_COMPENSATION_MUTATION_FINAL_EXIT=1`    |
| All guards restored                                           | `Tests:       11 passed, 11 total`           | `R5_RESTORED_FINAL_EXIT=0`                 |

The restored cases include late profile and public-user collisions, same-tenant
same-school and other-school opaque refusals, delayed workers after foreground
lookup failures, direct cleanup with unknown or stale verified custody, failed
quarantine persistence and successful recovery after absence is verified.

The script lint command was:
`backend/node_modules/.bin/eslint --no-config-lookup --rule 'no-unused-vars:error' scripts/check-tenancy-invariants.mjs`.
Before the fix and when the two unused declarations were reintroduced as a
mutation it emitted `✖ 2 problems (2 errors, 0 warnings)` with exit 1. With the
fix it emitted `R5_SCRIPT_LINT_GREEN_EXIT=0` in the session wrapper.

After restoration, SHA-256 values matched those measured before mutations:

- attachment helper:
  `48d3e9d5b1db26c7d48ff1f06cda48a9a28a6b3e38151dd80f8f56537a4aab8d`
- attempt cleanup helper:
  `f3e37cd3ffc4e3082453c07ec7db4e4c675dfd020135fcdfe9fd4077af3111a6`
- cleanup service:
  `f45b9956532aa08f3535b7da4ce9c4bc1ec46a4ac3df28ff3f7bf68554a1a8a5`
- provisioning saga:
  `b35e8d423d10242602c9d0c8cc6febc12bca016177df85876997ea847699db91`

## Existing assertion reconciliation (before -> after)

No assertion was deleted or skipped. Fixture delegates now provide legitimate
INSERT operations and creator reads are distinct from new-identity reads. The
assertions that encoded upsert behavior were changed as follows:

- `backend/src/staff/staff-core.service.spec.ts:163`: expected profile upsert
  create plus scope-changing update -> expected INSERT data with the same
  tenant/school/organization and an explicit negative scope-update assertion at
  line 172.
- `backend/src/staff/staff-core.service.spec.ts:181`: expected public-user
  upsert create plus tenant/activation rewrite -> expected INSERT data with the
  same identity/tenant/personal fields, and an explicit negative
  update/reactivation assertion at line 191.
- `backend/src/staff/staff.service.spec.ts:312`: expected null phone in both
  upsert branches -> expected null phone in INSERT data and an explicit negative
  update assertion at line 317; the staff non-null empty-phone assertion
  remains.
- `backend/src/staff/staff-hire-no-roles.fr-013.spec.ts:181`: exact write set
  `audit_logs.create, profiles.upsert, public_users.upsert, staff.create` ->
  `audit_logs.create, profiles.create, public_users.create, staff.create`; the
  no-authority-write assertion and audit content assertions remain.

The duplicate `audit_logs` property in the existing US-17.2 fixture was removed;
its identical earlier delegate and all test assertions remain.

## Local verification receipts

Focused compatibility command (from `backend/`):

```sh
npx jest --runTestsByPath \
  src/staff/staff-identity-custody.r5.spec.ts \
  src/staff/staff-core-create.attack.W2-01a.spec.ts \
  src/staff/staff-core-create.helper.spec.ts \
  src/staff/staff-core.service.spec.ts \
  src/staff/staff.service.spec.ts \
  src/staff/staff-hire-no-roles.fr-013.spec.ts \
  src/staff/us-17-2-hire-no-grant.spec.ts \
  src/staff/fr-004-staff-audit-atomic.spec.ts \
  src/common/provisioning-saga.helper.spec.ts \
  src/queues/provisioning-attempt-reconciliation.service.spec.ts \
  src/queues/provisioning-cleanup.service.spec.ts \
  src/queues/provisioning-attempt-reconciliation.helper.spec.ts \
  src/staff/staff-seat-reservation.helper.spec.ts \
  src/guardians/guardian-import.service.spec.ts \
  src/import/bulk-import-processor.service.spec.ts --maxWorkers=3
```

Observed `Test Suites: 15 passed, 15 total`,
`Tests:       196 passed, 196 total`, `R5_FOCUSED_TESTS_EXIT=0`. Expected
failure-path logger output in these tests is not a passing provider interaction
and is not suppressed.

Other observed receipts:

| Command                                                                                                    | Output line                                                                                           | Exit |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---- |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (background, backend cwd) | `R5_TYPECHECK_EXIT=0`                                                                                 | 0    |
| `npx eslint` on all changed backend TypeScript files, `--max-warnings=0` after `npx prettier --write`      | `R5_CHANGED_ESLINT_EXIT=0`                                                                            | 0    |
| `node scripts/check-spec-traceability.mjs`                                                                 | `PASS`                                                                                                | 0    |
| `node scripts/check-tenancy-invariants.mjs --selftest`                                                     | `selftest OK: 38 probe and ratchet cases hold`                                                        | 0    |
| `node scripts/check-tenancy-invariants.mjs`                                                                | `R5_TENANCY_FINAL_EXIT=0`                                                                             | 0    |
| `node scripts/check-openapi-breaking.mjs`                                                                  | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))` | 0    |
| `node scripts/check-openapi-response-schemas.mjs`                                                          | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`       | 0    |
| `TMPDIR="$PWD/backend/dist" node scripts/check-openapi-freshness.mjs`                                      | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                             | 0    |
| `git diff --check && python3 scripts/code-quality-subgates.py god-files`                                   | `PASS: 8161 source files scanned with four per-tree floors`                                           | 0    |

Freshness builds/exported only in its owned temporary directory under ignored
`backend/dist`; the tracked OpenAPI was not regenerated because it matches. The
existing debt baseline and OpenAPI exception file were unchanged:
`R5_BASELINES_AND_OPENAPI_EXCEPTIONS_UNCHANGED=1`.

The whole backend suite/canonical coverage runner, live-provider and PostgreSQL
probes were not run in this bounded worker task. No deployment or migration
application is part of this evidence. Pending occupied/unverifiable identities
remain an operator investigation boundary, not production-cleanup approval.
