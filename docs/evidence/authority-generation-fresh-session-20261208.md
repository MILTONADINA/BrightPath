# Fresh BFF session authority generation — bounded repair

## Cause and scope

CAUSE b at `backend/src/tenancy-lifecycle/authority-generation.guard.ts:147`
(pre-fix conditional at HEAD `388f37fcea`, line 140).

The original guard compares committed authority with the last tenant/principal
stamp observed by this process, not with authority at session creation.
`authority-generation.helper.ts:254-268` keys the fence by tenant and principal,
not session. A prior request records generation 0; a role/grant change commits
generation 1; a new password sign-in does not reset that instance map. Its first
factor request is denied as `advanced`. The fence records generation 1 before
returning that refusal, so a subsequent old-session request can pass. This is
cached-versus-stored disagreement, not evidence of a replica delay or a login
writer bump. Both principal-only and tenant-wide changes reproduce it.

This is a deterministic component reproduction of the reported failure, not
inspection of the staging process's private generation values. The external
journey record and read-only commit `14051e79b8` were inspected. Their captured
status/code alone does not exclude an independent concurrent staging change. No
staging request, deployment, migration application or credential access was
performed by this worker.

## Compared values, readers and writers

Paths in this table are under `backend/src/tenancy-lifecycle/` unless absolute
from the repository root.

| Value or comparison                                 | Source                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Committed tenant/principal pair, read without cache | `authority-generation.service.ts:77-89`; `authority-generation.helper.ts:148-163` scopes by tenant and the two exact subject identities.                                                                                                                                                     |
| Committed generation writer                         | `authority-generation.helper.ts:171-194`, especially the atomic upsert at `:178-187`. `authority-generation-bump.helper.ts:54-70,103-117` routes principal and tenant changes to that writer, inside the caller's transaction. `authority-generation.service.ts:47-73` is the service entry. |
| Original instance stamp writer                      | `authority-generation.helper.ts:266` invokes `remember`; `:280-285` replaces the map entry. `:258-264` separately remembers the tenant generation for cache invalidation.                                                                                                                    |
| Original instance comparison                        | `authority-generation.helper.ts:254-268`; the original guard refused every `advanced` result, including new BFF sessions. The repaired conditional is `authority-generation.guard.ts:147-153`.                                                                                               |
| Server-attached hint comparison, unchanged          | `authority-generation.guard.ts:163-167`; marked/effect boundaries additionally use `authority-generation.service.ts:135-142`. Stale hints still refuse.                                                                                                                                      |
| New immutable session-pair writer                   | `supabase/migrations/20261209042939_bff_session_authority_snapshot.sql:14-44`, with the single statement capture at `:34-41` and INSERT/UPDATE trigger at `:49-51`. Updates cannot change the subject, tenant or either component.                                                           |
| Session creation call paths                         | Password login: `backend/src/auth/bff-session-lifecycle.helper.ts:164-185`; recovery/setup/provider session issuance: `backend/src/auth/web-ceremonies/ceremony-session.helper.ts:60-87`; all use `backend/src/auth/bff-session.store.ts:151-176` and `bff_create_session`.                  |
| New BFF comparison                                  | `bff-session-authority.helper.ts:23-31,39-57`, invoked by `authority-generation.guard.ts:143-145`. The session id comes only from the authenticator's WeakMap (`backend/src/auth/bff-session-authenticator.ts:12-15,55`), not a header/body claim.                                           |

The new query predicates session id, tenant id, user id and ACTIVE state.
Missing legacy stamps refuse; failed reads return
`AUTHORITY.GENERATION.UNAVAILABLE`. No session is backfilled or rebased. The old
instance fence still drops tenant caches and retains its existing bearer
behavior, but is no longer BFF session authority. This repair makes no claim to
redesign native/bearer session custody.

## Tests first, mutation and restored execution

The inherited partial implementation was read and retained. To reproduce the
original behavior, only the guard's comparison block was temporarily restored to
its original instance-only condition; the new behavioral tests were retained.
The command (from `backend/`) was:

    NODE_OPTIONS=--max-old-space-size=4096 NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules pnpm exec jest --runTestsByPath src/auth/bff-web-session.http.spec.ts --testNamePattern='session-bound authority freshness' --maxWorkers=2

It produced `original_comparator_regression_expected_failure_rc=1`: both fresh
factor-discovery cases got 403 instead of 200; both old-session retry cases got
200 instead of 403. The single failing file was exercised alone. The original
comparison was then replaced with the repair before further validation.

For the required security mutation, the new helper's stale-session refusal was
temporarily replaced with return, without changing any assertion. Running the
entire HTTP file with the same environment, `--runTestsByPath` and
`--maxWorkers=2` returned:

    Tests:       4 failed, 46 passed, 50 total
    stale_refusal_mutation_expected_failure_rc=1

Both old-session tests failed with `expected 403 "Forbidden", got 200 "OK"`;
cold-instance and missing/legacy-stamp refusal tests also failed. The helper was
restored. The separate restored full-file command returned:

    Tests:       50 passed, 50 total
    stale_refusal_restored_http_rc=0

The HTTP harness uses real Nest/Express/Passport, password login, BFF intake,
MFA policy, the authority service/guard and the factor-discovery controller.
Provider, Prisma and durable session storage are doubles; the separate PGlite
leg executes the actual migration and BFF SQL routines. This is not whole
AppModule, real provider, PostgreSQL concurrency or browser-journey evidence.
Existing assertions were retained, not replaced or loosened. The added cases
prove both generation components, repeated old-session refusals after a fresh
sign-in, cold-instance refusal, refresh without rebasing, missing legacy stamps
and unavailable storage.

## Same-shape route sweep

All paths are relative to `/auth/web-session`. A no-network inline probe loaded
the actual controller metadata, BFF authenticator and authority guard, warmed
the instance, advanced committed authority, then asserted fresh acceptance and
old-session refusal with in-memory stores. It returned
`route_sweep_checked=15 rc=0 (actual controller metadata and authority guard; in-memory stores)`
and `route_sweep_rc=0`. It does not execute the handlers or other independent
policy guards. The first probe used an incorrect MFA controller export name;
that diagnostic failed and the corrected probe was rerun successfully.

| Method and route          | Source                                                                   | Comparator verdict                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| POST `/login`             | `backend/src/auth/bff-web-session.controller.ts:76-79`                   | Public/pre-principal; comparison not entered. New creation is captured by the trigger.                                  |
| GET `/status`             | same file `:99-106`                                                      | Principal; fresh ALLOW, old STALE.                                                                                      |
| POST `/refresh`           | same file `:110-117`                                                     | Public handle ceremony; comparison not entered. Rotation preserves the original pair; protected reuse is still refused. |
| POST `/logout`            | same file `:126-133`                                                     | Public handle ceremony; comparison not entered, so stale sessions can still sign out.                                   |
| GET `/mfa/factors`        | `backend/src/auth/web-ceremonies/bff-mfa-challenge.controller.ts:61-77`  | Principal; fresh ALLOW, old STALE.                                                                                      |
| POST `/mfa/challenge`     | same file `:79-99`                                                       | Principal; fresh ALLOW, old STALE. MFA exemption is not generation exemption.                                           |
| POST `/mfa/enroll`        | `backend/src/auth/web-ceremonies/mfa-ceremony.controller.ts:77-93`       | Principal; fresh ALLOW, old STALE.                                                                                      |
| POST `/mfa/replace`       | same file `:95-115`                                                      | Principal; fresh ALLOW, old STALE.                                                                                      |
| POST `/mfa/verify`        | same file `:117-136`                                                     | Principal; fresh ALLOW, old STALE.                                                                                      |
| POST `/elevate`           | `backend/src/auth/web-ceremonies/elevation-ceremony.controller.ts:61-63` | Principal; fresh ALLOW, old STALE. No snapshot update.                                                                  |
| POST `/recovery/start`    | `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:70-72`  | Public/pre-principal; comparison not entered.                                                                           |
| POST `/recovery/complete` | same file `:88-90`                                                       | Public/pre-principal; comparison not entered. New sessions use the creation trigger.                                    |
| POST `/setup/complete`    | same file `:103-105`                                                     | Public/pre-principal; comparison not entered. New sessions use the creation trigger.                                    |
| POST `/provider/start`    | `backend/src/auth/web-ceremonies/provider-ceremony.controller.ts:64-66`  | Public/pre-principal; comparison not entered.                                                                           |
| POST `/provider/callback` | same file `:88-90`                                                       | Public/pre-principal; comparison not entered. New sessions use the creation trigger.                                    |

## Decisions taken

- Keep the strict old-session refusal rather than retry tolerance or rebasing.
- Add `INV-SEC-166`:
  `git show origin/dev:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
  parsed in this session reported
  `origin_dev_highest_sec=145 new_clause_id=165`. Add the fresh-session half to
  `BP-AUTHORITY-AC-001` and feature 36 FR-003 under the task's standing
  specification authorization. No release profile is enabled.
- Extend the existing HTTP and migration test files. No new test file requires
  suite-registry admission. Register an explicit eight-case migration floor in
  existing gate [17] under the standing registration authorization, because the
  traceability checker did not follow its shell-wrapper reference. All existing
  floors, guards and assertions remain intact.
- Use only the CTO-authorized canonical declaration generation for the existing
  migration's restore note:
  `node scripts/check-restore-note-dependencies.mjs --write --check`, then
  `node scripts/add-migration-review-declarations.mjs`. No existing SQL
  statement was edited. The noncomment comparison against HEAD emitted:

      existing_migration_noncomment_diff=EMPTY path=supabase/migrations/20261110124517_36_tenancy_lifecycle_controls.sql
      existing_migration_comment_only_proof_rc=0

  The comparison used
  `git diff --name-only --diff-filter=M -- supabase/migrations/*.sql`,
  `git show HEAD:<each path>` and file-tool reads, removing only whole lines
  starting with `--` from both texts, then asserting byte-equal remaining text.
  The canonical scripts were rerun and emitted `wrote 0 of 291 files`,
  `restore_regeneration_repeat_rc=0` and
  `restore_regeneration_idempotence=UNCHANGED rc=0`.

## Verification and explicit remaining blocker

The self-check ran. No capped service/controller was changed and no DTO,
controller or wire contract changed. The invariant spec received no formatter run:
`git diff --numstat HEAD -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
returned 33 additions and zero deletions. This checkout is 57 commits behind
`origin/dev`; the requested two-dot diff against that newer ref also contains
pre-existing upstream differences. Those unrelated clauses were not copied,
reformatted or removed by this task. The final task diff is addition-only for
this spec.

| Check                                            | Executed command / scope                                                                                                                                                                      | Verbatim result line                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Touched-module suites                            | Jest `--runTestsByPath` with 66 explicitly discovered BFF, web-ceremony, Supabase/MFA and authority suite paths, `--maxWorkers=2`, `nice -n 10`                                               | `touched_module_suites_rc=0` (66 suites, 1023 tests passed)                         |
| Background backend typecheck                     | `NODE_OPTIONS=--max-old-space-size=8192 nice -n 10 pnpm exec tsc -p tsconfig.build.json --noEmit`, 1800-second background tool limit, log `backend/.cache/authority-generation-typecheck.log` | `authority_generation_typecheck_rc=0`                                               |
| Actual SQL replay and snapshot/rotation behavior | `node --test --test-concurrency=2 supabase/migrations/tests/bff_session_stale_handle.test.mjs`                                                                                                | `final_bff_authority_migration_replay_rc=0` (8 passed)                              |
| Backend changed-code Prettier then ESLint        | Three changed TypeScript files, `pnpm exec eslint ... --max-warnings=0`                                                                                                                       | `changed_backend_prettier_eslint_rc=0`                                              |
| Migration-test Prettier then ESLint              | Changed MJS file, installed ESLint Node recommended rules, zero warnings/errors                                                                                                               | `changed_migration_test_prettier_eslint_rc=0`                                       |
| Spec traceability after registration             | `node scripts/check-spec-traceability.mjs`                                                                                                                                                    | `spec_traceability_registered_rc=0`                                                 |
| Tenant isolation ratchet                         | `node scripts/check-tenancy-invariants.mjs`                                                                                                                                                   | `tenancy_invariants_rc=0`                                                           |
| Behavioral proof ratchet                         | `node scripts/check-behavioural-proofs.mjs`                                                                                                                                                   | `behavioural_proofs_rc=0`                                                           |
| Ratchet maintenance                              | `node scripts/check-ratchet-maintenance-policy.mjs`                                                                                                                                           | `ratchet_maintenance_rc=0`                                                          |
| Gate floors                                      | `node scripts/check-gate-floors.mjs`                                                                                                                                                          | `gate_floors_rc=0`                                                                  |
| Wiring plus section [55] regression tests        | `node --test --test-concurrency=2 scripts/r122-verification-wiring.test.mjs scripts/check-migration-only-ddl.test.mjs`                                                                        | `wiring_and_section55_tests_rc=0` (60 passed)                                       |
| Gate shell syntax                                | `bash -n scripts/ci-local-gates.sh`                                                                                                                                                           | `ci_gate_syntax_rc=0`                                                               |
| Migration RLS                                    | `node scripts/check-migration-rls.mjs`                                                                                                                                                        | `migration_rls_rc=0`                                                                |
| Restore dependencies                             | `node scripts/check-restore-note-dependencies.mjs --check`                                                                                                                                    | `restore_note_gate_rc=0`                                                            |
| Migration review                                 | `node scripts/check-migration-review.mjs`                                                                                                                                                     | `migration_review_rc=0`                                                             |
| OpenAPI isolated export freshness                | `nice -n 10 node scripts/check-openapi-freshness.mjs`, background                                                                                                                             | `openapi_freshness_rc=0`                                                            |
| OpenAPI compatibility                            | `node scripts/check-openapi-breaking.mjs`                                                                                                                                                     | `openapi_breaking_rc=0`                                                             |
| OpenAPI response schemas                         | `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                             | `openapi_response_schemas_rc=0`                                                     |
| Pending diff whitespace                          | `git diff --no-ext-diff --check`                                                                                                                                                              | `diff_whitespace_rc=0`                                                              |
| Self-check                                       | File-tool reads plus Git-diff inspection                                                                                                                                                      | `self_check_ran_rc=0; section55 remains a separately reported pre-existing failure` |

The 66-suite Jest run returned zero but also emitted the existing open-handle
warning:
`A worker process has failed to exit gracefully and has been force exited.` No
assertion failure was hidden and this is not claimed as canonical full-suite
coverage evidence.

Section [55]'s live detector is NOT PASS. The exact error is:

    FAIL: executable SQL bypasses the tracked migration chain:
      scripts/lib/postgres-migration-replay.mjs:106: direct DDL through .query()
    migration_only_section55_rc=1

The detector's own self-test and 12 regression tests passed. A separate baseline
probe piped `git show HEAD:scripts/lib/postgres-migration-replay.mjs` into the
actual exported `directExecutionFindingsIn` detector and asserted its exact
finding. It emitted:

    baseline_section55_failure=HEAD:scripts/lib/postgres-migration-replay.mjs:106 direct DDL through .query(); reproduced without task edits
    section55_baseline_proof_rc=0 source_unchanged_rc=0

This pre-existing replay-ledger DDL finding is outside the bounded authority
repair. It was not suppressed, weakened or repaired opportunistically. It blocks
an all-required-gates completion claim. Local implementation is retained for
integration; overall status is PARTIAL, not graph convergence, release readiness
or live success.

Full backend, portal and Flutter suites: NOT RUN (orchestrator). Whole migration
chain/real PostgreSQL runner: NOT RUN; the required bounded SQL replay above is
PGlite. Live staging seed/journeys: NOT RUN. Deployment/migration application
requires the owner; old legacy sessions deliberately need fresh sign-in after
that application. No commit or push to a remote system is authorized here.
