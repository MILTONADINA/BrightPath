# Release-control onto the combined train — 2026-12-09

Scope: merge the already verified release-control continuation with the incoming
train at `fff12b61641181d7dd98f430e0e8fa1b631b2436`. This is local merge/conformance
evidence, not release approval or a claim about a live deployment.

## Decisions taken

- Resolve the 17 original conflicts by retaining the later release-control
  behavior and the incoming security/toolchain changes. The hosted HTTP fixture
  keeps the injected cron-authentication health provider and per-run random
  scheduler credential, alongside the owner-receipt refusal case.
- Preserve both the final Amendment 4 and its superseded draft byte-for-byte.
  Session output: `FROZEN_AMENDMENT_UNCHANGED=True` for each path.
- Retain executable SQL from the incoming existing principal-capabilities
  migration. Only the tool-generated restore-note union changes.
  Session output: `EXISTING_MIGRATION_EXECUTABLE_SQL_IDENTICAL_TO_TRAIN=True`.
- Move the four unapplied release-control migrations after the incoming latest
  migration, `20261209100300_comm_dispatch_reference_queue_privacy.sql`:
  `20261209110000`, `20261209110100`, `20261209110200`, `20261209110300`.
  Update source, modelled-database, test and restore-note references. Regenerate
  restore notes with the repository tools, not executable migration rewrites.
- Retain the incoming migration-runner assertions. Tighten the merged file
  floor to 196 and portable/total test floors to 1188/1239: the incoming
  195/1178/1229 plus the release-control storage file's measured 10 passing tests.
- Update only test fixtures for incoming protections: use the actual immutable
  BFF authority-snapshot migration over the modelled identity schema, give the
  production-mode authenticated-subject stand-in UUID provider sessions whose
  exact user/session predicates are checked, and produce real synthetic-artifact
  response evidence for the PostgreSQL cohort baseline before enabling it.
  Existing assertions and production refusal checks remain in place.
- Compare the shipped acceptance path with the bundle's real path so the same
  exact-location assertion works when a temporary-directory ancestor is a symlink.

## Earlier merge-run verification (historical)

| Command / scope | Observed result | Exit |
| --- | --- | --- |
| Sequential `pnpm install --frozen-lockfile`, backend `npm ci --workspaces=false --include-workspace-root=false` with an isolated npm cache, then `npx prisma generate` | `Generated Prisma Client (v7.10.1)` | 0 |
| Backend `NODE_OPTIONS=--max-old-space-size=12288 npx tsc --noEmit -p tsconfig.build.json` | `build-typecheck exit_code=0` | 0 |
| Backend `NODE_OPTIONS=--max-old-space-size=12288 npx nest build` | `nest-build exit_code=0` | 0 |
| Backend `npm run lint:ci` | process exited with status 0 | 0 |
| ESLint on resolved/adjusted TypeScript files, no fixes or suppressions | `resolved-files-eslint exit_code=0` | 0 |
| Prettier check on resolved/adjusted authored files, excluding the invariants specification | `resolved-files-final-prettier exit_code=0` | 0 |
| Auth, release-authority and bootstrap CLI unit suites, explicit paths, capped workers | `Tests:       5388 passed, 5388 total` / `Test Suites: 400 passed, 400 total` | 0 |
| All auth/release-authority repository-contract suites, capped workers | `Tests:       237 passed, 237 total` / `Test Suites: 16 passed, 16 total` | 0 |
| Auth HTTP integration suites, explicit paths, capped workers | `auth-http-integration exit_code=0` | 0 |
| Owner-revocation/bound-step-up PostgreSQL suite on owned container | `Tests:       3 passed, 3 total` | 0 |
| Release-authority control-plane PostgreSQL race suite on owned container | `Tests:       12 passed, 12 total` | 0 |
| Container cleanup read-back | `PG owned-container-cleanup removed=True absent=True name=bp-job-release-control-52ae10cb6406` | 0 |
| Production admission and acceptance hostile combinations | `Tests:       27 passed, 27 total` / `hostile-production-refusals exit_code=0` | 0 |
| `node scripts/hosted-release-shipping.test.mjs` | `HOSTED_ACCEPTANCE_SHIPPING included=true missing_refused=true invalid_refused=true` / `hosted-shipping-restored exit_code=0` | 0 |
| Hosted bootstrap, signing-script refusal tests, Dart surface/formatter tests | `merged-node-regressions exit_code=0` / 31 tests passed | 0 |
| Renamed release-control storage migration suite | `renamed-migration-storage exit_code=0` / 10 tests passed | 0 |
| Canonical export using the documented placeholder environment | `canonical-export exit_code=0` | 0 |
| `node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export` | 0 |
| Operation catalogue and shared TypeScript projection regeneration/freshness | `catalogue-and-shared-projection exit_code=0` | 0 |
| Shared TypeScript generated-contract consumers | `shared-generated-consumers-restored exit_code=0` / 25 tests passed | 0 |
| Portal elevation-purpose parity and biometric non-elevation tests | `portal-elevation-parity exit_code=0` / 10 tests passed | 0 |
| Repository surface conformance after regeneration | `surface-conformance-final exit_code=0` / 18 tests passed | 0 |
| Mobile Dart regeneration and two freshness checks | `mobile-regenerate-and-two-checks exit_code=0` | 0 |
| Legacy Dart regeneration and two freshness checks, installed JDK 17 / pinned Dart and generator | `legacy-java17-regenerate-and-two-checks exit_code=0` | 0 |
| `node scripts/check-wire-contract-roundtrip.mjs` | `wire-final exit_code=0` | 0 |
| `node scripts/check-openapi-breaking.mjs` | `breaking-final exit_code=0` | 0 |
| `bash -n scripts/ci-local-gates.sh` and spec traceability | `ci-shell-syntax exit_code=0` / `traceability-final exit_code=0` | 0 |
| Tenancy, behavioral proofs, ratchet maintenance, gate floors | `tenancy-final exit_code=0`, `behavioural-final exit_code=0`, `ratchet-final exit_code=0`, `floors-final exit_code=0` | 0 |
| Migration restore-note dependency check | `PASS: restore-note dependencies - 291 notes, 0 problems` | 0 |
| R122 wiring tests | `r122-final exit_code=0` / 48 tests passed | 0 |
| God-file and unbounded-query scanners | `god-files-final exit_code=0` / `unbounded-final exit_code=0` | 0 |
| Whitespace and added-suppression self-check | `whitespace-clean exit_code=0` / `branch_delta_added_suppression_lines=0` | 0 |
| Merge-integrity self-check | `ORIGINAL_CONFLICTS_RESOLVED=17`, `REMAINING_CONFLICTS=0`, `RENAMED_MIGRATION_PAYLOADS_UNCHANGED=True` | 0 |
| Pre-commit history secret scan | `pre-commit-gitleaks exit_code=0` | 0 |

Initial parallel dependency installs failed at Prisma module loading and an npm
cache ENOENT. The sequential isolated-cache run above passed. The default
`tsc --noEmit` also reported test-helper diagnostics; the explicitly requested
production-build typecheck passed. Initial repository-contract/PostgreSQL fixture
failures and the symlink-sensitive shipping assertion were reproduced and then
passed after the fixture/path corrections described above.

The legacy generator's first attempt used JDK 27 and was stopped by terminating
its recorded, job-owned Java PID. The retry uses the installed JDK 17 with the
same pinned generator and Dart versions. It reached
`Normalized 1346 nested BuiltValue assignments across 5183 generated model types and 12 invalid JsonObject scalar defaults`.
The entire write/check/check command subsequently exited 0; the progress line
alone was not treated as a freshness or analyzer pass. The initial shared
package test command was rejected by pnpm option parsing; the corrected
`pnpm --filter @brightpath/shared run test --maxWorkers=2` passed.

The complete generated Dart diff against the train was reviewed: only the two
web-ceremony models change, adding the release-control purpose and its operation
binding fields/serializers. The measured FILES-based reviewed digest remains
`sha256:9d0695544d73d0b9d0f4eec0dd36ee7e9d4cf75ef916ea18814631f94a484599`;
`reviewed_dart_digest_matches_existing_pin=true`. No baseline re-pin or new debt
entry was needed. This FILES-based identity is not a substitute for the complete
generated-source freshness guard or the separate mobile check.

## Earlier validation gaps (superseded by the continuation report)

Do not fix or baseline these incoming findings in this task:

- `node scripts/check-endpoint-dto-binding.mjs`, exit 1:
  `FAIL: unvalidated endpoint bindings 1 > baseline 0`.
  The `PHANTOM_BODY` site is
  `backend/src/attendance/tertiary-feature-phone.controller.ts:30`.
- `node scripts/check-domain-persistence-contract.mjs`, exit 1:
  `NEW   FR-014 NULLABLE_LEAF_ORGANIZATION batch_operations - organization_id is nullable; a NULL leaf is never a wildcard (ADR-006)`
  and the corresponding `exam_timetable_slots` finding. These are the two known
  NULLABLE findings named in the task; debt was not increased to hide them.
- Additional auth PostgreSQL suites (BFF-session store and passkey inventory)
  were not executed against a database. The tool rejected that request before
  execution: `BLOCKED: execute_code script timed out without user response.`
  No fallback attempt was made to bypass that denial.

The full backend/portal/Flutter suites and the merge battery are NOT RUN here;
they belong to the orchestrator. No production deployment, live migration,
owner signature, receipt, or push is created by this work.

## Earlier working-tree note (superseded)

Format-only differences in the two portal elevation files and
`scripts/sign-adr007-amendment-4.test.mjs` reappeared after their indexed bytes
were restored. Their writer was not established. They are left unstaged rather
than included as unrelated formatting changes in this bounded merge. The final
report records the exact remaining paths; this is not a clean-worktree claim.

The final CTO continuation explicitly authorizes formatting those three files.
Its repairs are therefore included in the final merge, not left as unrelated
unstaged changes. The final commit/worktree audit supersedes this earlier note.

## Final CTO continuation

Current-session evidence is recorded separately in
`docs/evidence/release-control-onto-train-20261209-completion.json`.
The tables above and the superseded Hermes continuation JSON retain their
original session provenance; their broad suite totals are not claimed as fresh
executions in this final continuation.

The previously started write-mode Dart generator exited after waiting, without
another writer or a kill. Current checks returned `BUILD_TYPECHECK_EXIT=0`,
`BACKEND_LINT_CI_EXIT=0`, `OPENAPI_FRESHNESS_EXIT=0`,
`HOSTED_RELEASE_SHIPPING_EXIT=0`, and `HOSTILE_PRODUCTION_REFUSALS_EXIT=0`
(59 tests). The three named formatting repairs passed the authored-source
Prettier check. Canonical generated OpenAPI bytes are checked by the freshness
gate rather than reformatted. Both mobile Dart freshness checks returned zero.
Both independent legacy Dart freshness checks returned zero:
`LEGACY_DART_CHECK_1_EXIT=0` and `LEGACY_DART_CHECK_2_EXIT=0`.
The reviewed digest remains equal to the existing pin
(`REVIEWED_DART_PIN_MATCH=true`), so no baseline edit was necessary.
The three selected FR-011 conformance cases also passed.

The requested self-check ran: traceability, tenancy, behavioural proofs,
ratchet maintenance, gate floors, R122 wiring, wire contracts and source/query
caps passed. Both amendment files remain byte-identical to the pre-merge HEAD;
existing principal-capabilities executable SQL remains identical to the train.
The four release-control migrations still sort after its latest migration.

The endpoint-binding PHANTOM_BODY finding and both NULLABLE_LEAF findings were
reproduced and left unchanged. They are non-blocking under the final CTO
instruction, with their fixes assigned elsewhere on the combined branch.
No full suite or merge battery was run in this continuation; those remain
orchestrator-owned. No owner signature, deployment, live migration or push was
performed.
